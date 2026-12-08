import type { Chunk, ParsedBlock, ParsedDoc } from '../types';

import { cleanText } from './cleaner';

export interface ChunkerOptions {
  /** 子块预算上限，按 Unicode 字符估算。 */
  maxTokens: number;
  /** 相邻子块保留的尾部字符数。 */
  overlap: number;
  /** 父块的最大字符数上限。 */
  parentSize: number;
}

/** 默认切分参数。切分策略变更时应同步递增 CHUNKER_VERSION。 */
export const DEFAULT_CHUNKER: ChunkerOptions = {
  maxTokens: 320,
  overlap: 48,
  parentSize: 1200,
};

export const CHUNKER_VERSION = 1;

/**
 * 粗略估算文本预算。
 * 中文按一个 Unicode 字符一个 token 近似；英文、数字不做分词级精确计费。
 */
export function estimateTokens(text: string): number {
  return Array.from(text).length;
}

function normalizeOptions(opts?: Partial<ChunkerOptions>): ChunkerOptions {
  const merged = { ...DEFAULT_CHUNKER, ...opts };
  if (!Number.isInteger(merged.maxTokens) || merged.maxTokens <= 0) {
    throw new RangeError('maxTokens must be a positive integer');
  }
  if (!Number.isInteger(merged.overlap) || merged.overlap < 0) {
    throw new RangeError('overlap must be a non-negative integer');
  }
  if (merged.overlap >= merged.maxTokens) {
    throw new RangeError('overlap must be smaller than maxTokens');
  }
  if (!Number.isInteger(merged.parentSize) || merged.parentSize < merged.maxTokens) {
    throw new RangeError('parentSize must be an integer >= maxTokens');
  }
  return merged;
}

/** 按中文/英文标点优先断句，并保留整段未含标点的文本。 */
function splitSentences(text: string): string[] {
  const parts = text
    .split(/(?<=[。！？!?.;；])\s*/u)
    .map((part) => part.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts : [text];
}

/** 在预算内优先拼接完整句子，超长句子再按字符硬切。 */
function packText(text: string, maxTokens: number): string[] {
  if (estimateTokens(text) <= maxTokens) return [text];

  const sentences = splitSentences(text);
  const pieces: string[] = [];
  let current = '';

  for (const sentence of sentences) {
    const candidate = current ? `${current}${sentence}` : sentence;
    if (estimateTokens(candidate) <= maxTokens) {
      current = candidate;
      continue;
    }

    if (current) pieces.push(current.trim());
    if (estimateTokens(sentence) <= maxTokens) {
      current = sentence;
      continue;
    }

    const chars = Array.from(sentence);
    for (let start = 0; start < chars.length; start += maxTokens) {
      pieces.push(
        chars
          .slice(start, start + maxTokens)
          .join('')
          .trim(),
      );
    }
    current = '';
  }

  if (current) pieces.push(current.trim());
  return pieces.filter(Boolean);
}

/** 为相邻子块增加尾部重叠，并确保重叠后仍不超过预算。 */
function addOverlap(pieces: string[], overlap: number, maxTokens: number): string[] {
  if (overlap === 0 || pieces.length < 2) return pieces;

  return pieces.map((piece, index) => {
    if (index === 0) return piece;
    const previous = Array.from(pieces[index - 1]);
    const tail = previous.slice(Math.max(0, previous.length - overlap)).join('');
    const combined = `${tail}${piece}`;
    const combinedChars = Array.from(combined.trim());
    return combinedChars.length <= maxTokens
      ? combinedChars.join('')
      : `${tail}${Array.from(piece)
          .slice(0, Math.max(0, maxTokens - Array.from(tail).length))
          .join('')}`;
  });
}

function blockMetadata(block: ParsedBlock): Pick<Chunk, 'page' | 'headingPath'> {
  return {
    page: block.page,
    headingPath: block.headingPath,
  };
}

/**
 * 将解析文档切成父块和子块。
 * 父块用于上下文展开，设置 isParent=true且不参与检索；子块设置 parentId并参与检索。
 * 相同输入与选项必须生成相同的文本、序号和 ID；当前以 doc.name作为临时docId。
 * @throws {RangeError} 当 maxTokens、overlap或parentSize不满足约束时抛出。
 */
export function chunkDocument(doc: ParsedDoc, opts?: Partial<ChunkerOptions>): Chunk[] {
  const options = normalizeOptions(opts);
  const chunks: Chunk[] = [];
  let seq = 0;

  for (const block of doc.blocks) {
    const text = cleanText(block.text);
    if (!text) continue;

    const parentPieces = packText(text, options.parentSize);

    for (const parentText of parentPieces) {
      const parentSeq = seq++;
      const parentId = `${doc.name}:${parentSeq}`;
      chunks.push({
        id: parentId,
        docId: doc.name,
        seq: parentSeq,
        text: parentText,
        isParent: true,
        tokens: estimateTokens(parentText),
        ...blockMetadata(block),
      });

      const childPieces = addOverlap(
        packText(parentText, options.maxTokens),
        options.overlap,
        options.maxTokens,
      );
      for (const childText of childPieces) {
        const childSeq = seq++;
        chunks.push({
          id: `${doc.name}:${childSeq}`,
          docId: doc.name,
          seq: childSeq,
          text: childText,
          parentId,
          isParent: false,
          tokens: estimateTokens(childText),
          ...blockMetadata(block),
        });
      }
    }
  }

  return chunks;
}
