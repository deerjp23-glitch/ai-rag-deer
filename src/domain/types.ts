/**
 * 领域数据模型（L3）。
 *
 * 唯一依据：`01-项目A-LocalMind-零后端AI知识库.md` §6 / §8.1 / §8.3 / §8.6。
 * 本文件零 React / 零 DOM / 零 indexedDB —— 由 `src/domain/layering.test.ts` 守卫。
 * 除 `02-任务拆分与目录结构.md` §2.1 列出的导出外，不得新增符号。
 */

export type DocStatus = 'pending' | 'parsing' | 'chunking' | 'embedding' | 'ready' | 'failed';

export interface DocError {
  code: 'ENCRYPTED' | 'NO_TEXT' | 'TOO_LARGE' | 'PARSE_FAIL';
  message: string;
}

export interface Document {
  id: string;
  name: string;
  mime: string;
  size: number;
  pages?: number;
  status: DocStatus;
  /** 0-100，按阶段加权（见 01 §7.1） */
  progress: number;
  error?: DocError;
  chunkCount: number;
  createdAt: number;
  indexedAt?: number;
  /** 用于去重与增量 */
  contentHash: string;
}

export interface Chunk {
  /** `${docId}:${seq}` */
  id: string;
  docId: string;
  seq: number;
  text: string;
  /** 父子文档：子用于检索，父用于喂给模型 */
  parentId?: string;
  /** 父块标记（T02）；父块不参与向量化/BM25，只用于扩展上下文。 */
  isParent?: boolean;
  page?: number;
  headingPath?: string[];
  tokens: number;
}

export interface ChunkEmbedding {
  chunkId: string;
  docId: string;
  vector: Float32Array;
}

export interface ScoredChunk {
  chunkId: string;
  docId: string;
  score: number;
  source: 'vector' | 'bm25' | 'fused';
}

/** Inspector 直接消费，不二次计算（01 §8.6）。 */
export interface RecallDetail {
  chunkId: string;
  docId: string;
  preview: string;
  vectorScore?: number;
  vectorRank?: number;
  bm25Score?: number;
  bm25Rank?: number;
  rrfScore?: number;
  fusedRank: number;
  selected: boolean;
}

/** 喂给模型的上下文块；父块展开时 `chunkId` 指向父块，`retrievedChunkId` 保留子块。 */
export interface ContextBlock {
  index: number;
  chunkId: string;
  retrievedChunkId?: string;
  docId: string;
  text: string;
  page?: number;
  headingPath?: string[];
}

export interface Citation {
  index: number;
  chunkId: string;
  docId: string;
  page?: number;
  snippet: string;
}

export interface Message {
  id: string;
  /** 所属会话（G9）；临时消息可为空，持久化消息必须填。 */
  conversationId?: string;
  role: 'user' | 'assistant';
  content: string;
  status: 'pending' | 'streaming' | 'done' | 'aborted' | 'error';
  citations: Citation[];
  recall?: RecallDetail[];
  timing?: MessageTiming;
  model?: string;
  createdAt: number;
}

/** 会话：T17 的列表与刷新恢复都以它为单位（G9）。 */
export interface Conversation {
  id: string;
  title: string;
  messages: Message[];
  createdAt: number;
  updatedAt: number;
}

/** 检索耗时四段：`RetrieveResult.timing` 与 `MessageTiming.retrieve` 共用（G3）。 */
export interface RetrieveTiming {
  embed: number;
  lexical: number;
  vector: number;
  fuse: number;
}

/** Inspector 的完整耗时：retrieve 直接复用检索端口结果，不再另算（G3）。 */
export interface MessageTiming {
  rewrite: number;
  retrieve: RetrieveTiming;
  ttft: number;
  total: number;
}

/** 换 embedding 时必须能判断「旧索引是否兼容」（01 §8.1 注册表的对齐依据）。 */
export interface IndexMeta {
  key: 'active';
  embeddingModelId: string;
  embeddingDim: number;
  /** 已 L2 归一化（余弦退化为点积） */
  normalized: boolean;
  /** 切分策略版本，改动即需重建 */
  chunkerVersion: number;
  chunkCount: number;
  builtAt: number;
  bytes: number;
}

/** 评测配置：只记录「用了什么」，绝不记录秘密。 */
export interface EvalConfig {
  id: string;
  label: string;
  retrieval: {
    useVector: boolean;
    useBM25: boolean;
    rrf: boolean;
    rrfK: number;
    topK: number;
    candidates: number;
  };
  /** 只存 profile id；key / baseURL 永不进快照 */
  llmId: string;
  /** 实际模型名，用于跨版本对齐 */
  llmModel?: string;
  /** 判定两次跑分是否可比 */
  embeddingModelId: string;
}

export interface EvalCase {
  id: string;
  question: string;
  goldChunkIds: string[];
  goldAnswer?: string;
}

export interface EvalRun {
  id: string;
  createdAt: number;
  config: EvalConfig;
  metrics: { recall5: number; mrr: number; faithfulness: number; p50: number; p95: number };
  perCase: Array<{ caseId: string; hits: string[]; rank: number | null; latency: number }>;
}

export type LLMKind = 'replay' | 'openai-compat' | 'proxy';

export interface LLMProfile {
  /** 'replay-demo' | 'deepseek-chat' | 'bff-prod' */
  id: string;
  /** 设置页展示名 */
  label: string;
  kind: LLMKind;
  /** openai-compat: 用户可改；proxy: 构建期下发 */
  baseURL?: string;
  model?: string;
  /** 决定秘密从哪读（01 §8.4） */
  auth: 'none' | 'byok' | 'cookie';
  limits: { maxContext: number; stream: boolean };
}

export type AnswerMode =
  | { kind: 'replay' }
  | { kind: 'byok'; profileId: string }
  | { kind: 'server'; profileId: string; endpoint: string };

/** 服务端是否留存内容；未知时必须按“可能留存”提示。 */
export type EgressRetention = 'none' | 'session' | 'unknown';

/** 请求级出网上下文（G8）：history 是否随请求发送、接收方、是否留存。 */
export interface EgressContext {
  includesHistory?: boolean;
  recipient?: string;
  retention?: EgressRetention;
}

/** 声明「这种模式下什么会离开本机」—— 供设置页确认弹窗与顶部徽标直接消费。 */
export interface Egress {
  leaves: boolean;
  /** 稳定语义键（如 question / retrieved_context / conversation_history）；文案归表现层。 */
  items: string[];
  /** 接收方（provider host 或 BFF endpoint）；replay 为空。 */
  recipient?: string;
  /** 'none' | 'session' | 'unknown'；replay 恒为 none。 */
  retention: EgressRetention;
}

// ---------------------------------------------------------------------------
// 端口签名所依赖的支撑类型（01 §4.3 ParserPort、§8.1、§8.6）。
// 这些是端口契约的一部分，不是新增领域能力。
// ---------------------------------------------------------------------------

/** 解析器输出的一段原文；`page` 供 PDF 透传，`headingPath` 供 Markdown 层级透传。 */
export interface ParsedBlock {
  text: string;
  headingPath?: string[];
  page?: number;
}

/** ParserPort 的统一出口：含页/段落定位信息，切分器只依赖它。 */
export interface ParsedDoc {
  name: string;
  mime: string;
  pages?: number;
  blocks: ParsedBlock[];
}

/** ParserPort 的输入：由 L1/L4 把 File 读成 ArrayBuffer，避免把 DOM 类型写进 L3（G4）。 */
export interface ParserInput {
  name: string;
  mime: string;
  data: ArrayBuffer;
}

export interface ChatMsg {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ChatRequest {
  messages: ChatMsg[];
  temperature: number;
  maxTokens: number;
  stream: true;
}

/** 设置页的生成参数；T15 把它注入 buildMessages / ChatRequest。 */
export interface GenerationOptions {
  temperature: number;
  maxTokens: number;
}

/** Replay/服务端可能直接给引用编号；chunkId 由检索层校验后再变 Citation。 */
export interface LLMCitationRef {
  index: number;
  chunkId: string;
}

export type LLMEvent =
  | { type: 'token'; value: string }
  | { type: 'citations'; items: LLMCitationRef[] }
  | { type: 'usage'; promptTokens: number; completionTokens: number }
  | { type: 'error'; code: string; message: string }
  | { type: 'done' };

export interface RetrieveOptions {
  topK: number;
  candidates: number;
  useVector: boolean;
  useBM25: boolean;
  rrfK: number;
}

/** Inspector 耗时瀑布的唯一数据源（01 §8.6）。 */
export interface RetrieveResult {
  hits: ScoredChunk[];
  recall: RecallDetail[];
  timing: RetrieveTiming;
}
