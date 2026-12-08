import { describe, expect, it } from 'vitest';

import type { ParsedDoc } from '../types';
import { CHUNKER_VERSION, DEFAULT_CHUNKER, chunkDocument, estimateTokens } from './chunker';
import { cleanText } from './cleaner';

describe('chunkDocument', () => {
  it('matches a fixed parent/child snapshot', () => {
    const doc: ParsedDoc = {
      name: 'guide.md',
      mime: 'text/markdown',
      pages: 1,
      blocks: [
        {
          text: '# 安装\n先安装依赖。再运行项目。',
          headingPath: ['安装'],
          page: 1,
        },
      ],
    };

    expect(chunkDocument(doc, { maxTokens: 12, overlap: 3, parentSize: 30 })).toEqual([
      {
        id: 'guide.md:0',
        docId: 'guide.md',
        seq: 0,
        text: '# 安装\n先安装依赖。再运行项目。',
        isParent: true,
        tokens: 17,
        page: 1,
        headingPath: ['安装'],
      },
      {
        id: 'guide.md:1',
        docId: 'guide.md',
        seq: 1,
        text: '# 安装\n先安装依赖。',
        parentId: 'guide.md:0',
        isParent: false,
        tokens: 11,
        page: 1,
        headingPath: ['安装'],
      },
      {
        id: 'guide.md:2',
        docId: 'guide.md',
        seq: 2,
        text: '依赖。再运行项目。',
        parentId: 'guide.md:0',
        isParent: false,
        tokens: 9,
        page: 1,
        headingPath: ['安装'],
      },
    ]);
  });

  it('keeps child chunks within maxTokens and links parent blocks', () => {
    const doc: ParsedDoc = {
      name: 'long.txt',
      mime: 'text/plain',
      blocks: [
        {
          text: `${'甲乙丙丁'.repeat(30)}。结尾。`,
          page: 2,
        },
      ],
    };

    const chunks = chunkDocument(doc);
    const parents = chunks.filter((chunk) => chunk.isParent);
    const children = chunks.filter((chunk) => !chunk.isParent);

    expect(parents).not.toHaveLength(0);
    expect(children.every((chunk) => chunk.tokens <= DEFAULT_CHUNKER.maxTokens)).toBe(true);
    for (const child of children) {
      expect(parents.some((parent) => parent.id === child.parentId)).toBe(true);
    }
  });

  it('provides stable constants and deterministic token estimates', () => {
    expect(CHUNKER_VERSION).toBe(1);
    expect(DEFAULT_CHUNKER).toEqual({ maxTokens: 320, overlap: 48, parentSize: 1200 });
    expect(estimateTokens('中文ABC')).toBe(5);
    expect(cleanText('第一段  \n\n\n第二段')).toBe('第一段\n第二段');
  });

  it('rejects invalid options', () => {
    const doc: ParsedDoc = { name: 'bad.txt', mime: 'text/plain', blocks: [] };
    expect(() => chunkDocument(doc, { maxTokens: 0 })).toThrow(RangeError);
    expect(() => chunkDocument(doc, { overlap: 320 })).toThrow(RangeError);
  });
});
