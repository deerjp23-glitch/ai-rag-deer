import type { AnswerMode } from '../domain/types';
import type {
  ChunkSource,
  ClockPort,
  ConversationRepo,
  EmbeddingPort,
  EvalRunRepo,
  IndexSnapshotPort,
  LLMPort,
  LLMRegistry,
  OriginalFileRepo,
  ParserPort,
  QueryRewriterPort,
  RetrievalPort,
  SettingsRepo,
} from '../domain/ports';

/**
 * Composition root 的类型契约。
 *
 * 只有这一层可以同时知道 L2 use-case 与 L4 infra 的具体实现；页面 / store 只接收
 * 这里装配好的端口。`main.tsx` 负责创建实现并注入，R1 守卫扫描 pages/components/stores。
 */
export interface AppContainer {
  parse: ParserPort;
  embed: EmbeddingPort;
  retriever: RetrievalPort;
  chunks: ChunkSource;
  rewriter: QueryRewriterPort;
  registry: LLMRegistry;
  clock: ClockPort;
  repos: {
    conversations: ConversationRepo;
    settings: SettingsRepo;
    evalRuns: EvalRunRepo;
    originals: OriginalFileRepo;
    snapshots: IndexSnapshotPort;
  };
  /** 由 AnswerMode 解析具体 LLMPort；实现只允许走 registry（R6）。 */
  llmFor(mode: AnswerMode): LLMPort;
}
