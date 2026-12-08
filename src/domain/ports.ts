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
  Conversation,
  EvalRun,
  LLMEvent,
  LLMProfile,
  Message,
  ParsedDoc,
  ParserInput,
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
  /**
   * 重建底层向量图/索引（G1）。HNSW 建图是独立生命周期，`upsert` 不保证增量改图；
   * 删除、重导、换模型后必须显式重建，否则查询会命中过期图。
   */
  rebuild(): Promise<void>;
  stats(): Promise<{ count: number; bytes: number }>;
}

/** BM25。`add` 必须可增量调用；删除必须同步移除倒排（T03）。 */
export interface LexicalIndexPort {
  add(chunks: Chunk[]): void;
  /** 删除某文档的全部倒排项；删除文档时必须与 chunk/vector 级联。 */
  removeByDoc(docId: string): void;
  search(query: string, topK: number): ScoredChunk[];
}

export interface LLMPort {
  chatStream(req: ChatRequest, signal?: AbortSignal): AsyncIterable<LLMEvent>;
}

export interface ParserPort {
  /** 含页/段落定位信息；输入不含 DOM File，由调用方读成 ArrayBuffer（G4）。 */
  parse(input: ParserInput): Promise<ParsedDoc>;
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
  /** 取子块的父块；父子块展开时只把父块文本喂给模型。 */
  getParents(ids: string[]): Promise<Chunk[]>;
}

/** 多轮指代改写（T15）：输入原始问题 + 最近历史，输出检索用问题。 */
export interface QueryRewriterPort {
  rewrite(input: { question: string; history: Message[] }, signal?: AbortSignal): Promise<string>;
}

/** 会话持久化（G9）：T17 的刷新恢复与列表都走这里。 */
export interface ConversationRepo {
  put(conversation: Conversation): Promise<void>;
  get(id: string): Promise<Conversation | undefined>;
  list(): Promise<Conversation[]>;
  remove(id: string): Promise<void>;
}

/** 设置持久化（G9）：profile / mode / 检索参数；secret 绝不走这里。 */
export interface SettingsRepo {
  get<T>(key: string): Promise<T | undefined>;
  set<T>(key: string, value: T): Promise<void>;
  remove(key: string): Promise<void>;
  clear(): Promise<void>;
}

/** 评测历史（G9）：Benchmark 与上次跑分 diff 用。 */
export interface EvalRunRepo {
  put(run: EvalRun): Promise<void>;
  get(id: string): Promise<EvalRun | undefined>;
  list(limit?: number): Promise<EvalRun[]>;
  remove(id: string): Promise<void>;
}

/** 原文持久化：重建索引与“下载原文”都要能拿回原始字节。 */
export interface OriginalFileRepo {
  put(docId: string, data: ArrayBuffer, mime: string): Promise<void>;
  get(docId: string): Promise<{ data: ArrayBuffer; mime: string } | undefined>;
  remove(docId: string): Promise<void>;
}

/** HNSW/索引快照持久化（G1）：刷新后不必从零建图。 */
export interface IndexSnapshotPort {
  save(snapshot: ArrayBuffer): Promise<void>;
  load(): Promise<ArrayBuffer | undefined>;
  clear(): Promise<void>;
}
