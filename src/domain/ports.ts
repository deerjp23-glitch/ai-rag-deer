/**
 * 端口定义（L3 只声明能力，实现在 infra/）。
 *
 * 唯一依据：`02-任务拆分与目录结构.md` §2.1 + `01` §4.3 / §8.1 / §8.6。
 * 端口不绑定任何具体 provider —— 这是「加模型不改代码」的前提。
 * 本文件零 React / 零 DOM / 零 indexedDB（由 layering.test.ts 守卫）。
 */

import type {
  ChatRequest,
  Chunk,
  ChunkEmbedding,
  LLMEvent,
  LLMProfile,
  ParsedDoc,
  RetrieveOptions,
  RetrieveResult,
  ScoredChunk,
} from './types';

export interface EmbeddingPort {
  embed(texts: string[], onProgress?: (done: number) => void): Promise<Float32Array[]>;
  readonly dim: number;
  readonly modelId: string;
}

export interface VectorStorePort {
  upsert(chunks: ChunkEmbedding[]): Promise<void>;
  search(query: Float32Array, topK: number): Promise<ScoredChunk[]>;
  deleteByDoc(docId: string): Promise<void>;
  stats(): Promise<{ count: number; bytes: number }>;
}

/** BM25。`add` 必须可增量调用（T03）。 */
export interface LexicalIndexPort {
  add(chunks: Chunk[]): void;
  search(query: string, topK: number): ScoredChunk[];
}

export interface LLMPort {
  chatStream(req: ChatRequest, signal?: AbortSignal): AsyncIterable<LLMEvent>;
}

export interface ParserPort {
  /** 含页/段落定位信息。 */
  parse(file: File): Promise<ParsedDoc>;
}

export interface ClockPort {
  now(): number;
}

export interface RetrievalPort {
  search(question: string, opts: RetrieveOptions): Promise<RetrieveResult>;
}

/**
 * 生成端注册表：`profiles()` 是设置页 / Benchmark 的下拉数据源；
 * `resolve()` 是全项目唯一的 `kind → 实现` 映射点（01 §8.1 硬约束）。
 */
export interface LLMRegistry {
  profiles(): LLMProfile[];
  resolve(id: string): LLMPort;
}

/**
 * 秘密读取位点（01 §8.4）：`byok` → sessionStorage；`cookie` → 服务端域；`none` → 无。
 * 值永不写 IndexedDB / localStorage，也永不进 EvalRun 快照。
 */
export interface SecretPort {
  get(profileId: string): string | undefined;
  set(profileId: string, secret: string): void;
  remove(profileId: string): void;
}

/** 按 chunkId 取回原文（T14 检索层注入上下文用）。 */
export interface ChunkSource {
  get(ids: string[]): Promise<Chunk[]>;
}
