---
id: doc-design-01
title: 项目 A · LocalMind — 零后端 AI 知识库（设计契约）
status: active
updated: 2026-12-08
version: v1.4
tags: [design, contract, adr, acceptance, data-model]
authority: 1
---

# 项目 A · LocalMind — 零后端 AI 知识库

> **开发设计文档 v1.4** ｜ 2026-12 ｜ 目标读者：你自己（开发者） + 面试官（架构说明）
> 关联：`前端架构师面试准备手册.md` §7.1
>
> **v1.1 变更（2026-12-07）**：新增生成端注册表与三形态（§8.1–§8.3）、密钥/配置边界（§8.4）、BFF 形态（§8.5）、检索端口（§8.6）；补充 `IndexMeta` 与 `EvalConfig`（§6）；路由定案 `HashRouter`（§13）；工时 48h → 54h（§3.1、§10）。
>
> **v1.2 变更（2026-12-08）**：范围裁剪——v1 不实现 rerank、离线刷新（Service Worker）与 BFF 缓存/审计；三者在 UI/文档只保留“规划中”入口。Benchmark 改为 3 组配置，检索流水线到 RRF 为止；相关验收与简历口径同步（§1.3、§3.3.4、§8.5、§8.6、§14.1）。
>
> **v1.3 变更（2026-12-08）**：修复 G1–G9 契约缺口：`ParserInput`、`RetrieveTiming`/`MessageTiming`、`Conversation`/`ConversationRepo`、`VectorStorePort.rebuild`/`IndexSnapshotPort`、`mode.ts` 映射、`EgressContext`/确认函数；模型资产改用 `pnpm assets` 同源获取。
>
> **v1.4 变更（2026-12-08）**：补齐 S1–S7：父子块展开、`QueryRewriterPort`、Replay `citations` 事件、settings→ask 注入、R1/R6 守卫 + composition root、`safe-markdown` XSS 转义、上下文头尾规则。

---

## 0. 一页速览

| 项 | 值 |
|---|---|
| 项目代号 | **LocalMind** |
| 一句话 | 把 100+ 份文档拖进浏览器，本地解析、本地向量化、本地检索、本地问答，数据不出本机 |
| 交付形态 | 纯静态 SPA（无后端、无数据库、无服务器费用；BFF 为可选项，见 §8.5） |
| **页面总数** | **6 个路由页面 + 3 个全局覆盖层** |
| 工作量 | **54 小时**（6 个里程碑，见 §10；含 6h 可扩展性预留） |
| 技术栈 | Vite 6 + React 19 + TypeScript + Tailwind + Web Worker + transformers.js(WebGPU/WASM) + IndexedDB |
| 部署 | GitHub Pages / Cloudflare Pages；可选加一个边缘函数作 BFF（§8.5） |
| 生成端 | **三形态可切换**：Replay（本地预录）/ BYOK（浏览器直连）/ BFF（你的服务端），共用同一端口（§8.3） |
| 成功标准 | ① 不填任何 key 也能完整演示 ② 1 万 chunk 检索 P95 < 120ms ③ recall@5 ≥ 85%（v1 不含 rerank，指标以 benchmark 实测为准） |

```mermaid
flowchart LR
  U[用户] -->|拖入文件| P[解析 Worker]
  P --> C[切分 + 元数据]
  C --> E[Embedding Worker<br/>WebGPU / WASM]
  E --> IDX[(IndexedDB<br/>向量 + 倒排 + 原文)]
  Q[提问] --> R[检索编排<br/>BM25 ∥ 向量 → RRF]
  IDX --> R
  R --> L[LLM 流式生成<br/>Replay / BYOK / BFF]
  L --> V[引用定位 + 高亮]
```

---

## 1. 背景与目标

### 1.1 要解决的问题

企业知识库产品的三个隐性成本：**部署成本、数据合规成本、信任成本**。LocalMind 用一个反直觉的方案回答：**把整个 RAG 搬进浏览器**。

- 数据不出本机 → 合规成本为零
- 纯静态托管 → 边际成本为零
- 首次加载并缓存后，当前标签页内可离线使用（v1 不做 Service Worker，不承诺离线刷新）

> **措辞纪律**："数据不出本机"是 `replay` 与 `byok` 模式的性质，**不是全局事实**。`server` 模式（§8.3）会把检索片段发往自己的 BFF——这是用户显式选择的模式，UI 必须在切换时说明（§8.3 规则 2）。文档、`/about`、简历都不许把这句话写成无条件承诺。

代价必须说清楚：模型体积、内存上限、无法处理超大语料。这三条是本文档的设计约束，也是面试时的"取舍论述"素材。

### 1.2 目标（可量化）

| 编号 | 目标 | 指标 |
|---|---|---|
| G1 | 功能闭环 | 支持 PDF / Markdown / TXT / HTML 导入 → 检索 → 流式问答 → 引用定位 |
| G2 | 性能 | 首屏 JS ≤ 250KB gzip；embedding 模型按需加载；1 万 chunk 建索引 ≤ 90s（M1 MacBook） |
| G3 | 质量 | 30 条 golden set 上 recall@5 ≥ 85%（v1 不含 rerank，以 benchmark 实测为准），faithfulness ≥ 0.80 |
| G4 | 可体验 | 无 key 状态下，Replay 模式可完整走通 8 个预设问答 |
| G5 | 可解释 | Inspector 能展示每条回答的召回明细、双路打分、融合名次、耗时分解 |
| G6 | 可扩展 | 生成端三形态（Replay / BYOK / BFF）共用同一渲染与 use-case；新增 provider 只改注册表配置，不改代码 |

### 1.3 非目标（明确不做）

- 多用户 / 账号 / 权限 / 协作
- 服务端索引与跨设备同步
- 移动端深度适配（≥ 1024px 可用，小屏降级为单列即可）
- 处理 10 万+ chunk（明确标注上限，超限提示"建议拆分知识库"）
- 文档在线编辑
- Rerank / cross-encoder（v1 不实现，只在设置与评测页保留 disabled 入口）
- 离线刷新 / Service Worker（v1 只保证当前标签页内可用）
- BFF 的缓存 / 审计 / 限流（v1 只做无状态转发；这三项留给后续版本）

---

## 2. 最终效果

### 2.1 用户旅程（首次访问，90 秒）

```
0s    打开首页 → 一句话价值 + "试试看"按钮（不要求登录）
5s    点"载入示例知识库"（内置 8 篇公开文档，已预热向量）
20s   输入"这份季度报告的核心结论是什么？"
23s   首 token 出现，文字逐字流出，答案尾部出现 [1][2] 引用角标
30s   点 [1] → 右侧抽屉展开原文，对应段落高亮，可见"来自 xxx.pdf 第 12 页"
45s   点"为什么是这个答案？" → Inspector 展开召回明细（向量分 / BM25 分 / RRF 名次 / 耗时）
60s   切换到 Benchmark → 看到 3 组配置的 recall@5 对比（Rerank 入口显示为“规划中”），点"重跑"
90s   关闭页面，数据只在自己机器上
```

### 2.2 视觉与交互规范

| 维度 | 规范 |
|---|---|
| 布局 | 三栏：左 260px 导航（文档/会话）｜中自适应（问答流）｜右 420px 抽屉（引用/Inspector） |
| 主色 | `#0F172A`（近黑）+ `#22D3EE`（青，强调）+ 语义色仅用于状态 |
| 字体 | 正文 15px / 行高 1.65；代码 JetBrains Mono |
| 动效 | 仅两处：流式光标呼吸（1.2s）、抽屉滑入（180ms ease-out）；其余无动画 |
| 空状态 | 每个页面必须有插画位 + 一句行动指引 + 主按钮 |
| 加载 | 模型加载必须显示百分比 + 当前阶段（"正在下载 42MB 向量模型…"），禁止裸 spinner |

### 2.3 三个必须能演示的脚本（面试用）

| 脚本 | 时长 | 展示什么 |
|---|---|---|
| Demo-1 冷启动 | 30s | 从零到问答，含引用跳转 |
| Demo-2 原理 | 60s | Inspector：同一问题在"纯向量"与"混合检索"下召回差异 |
| Demo-3 严谨性 | 60s | Benchmark：切换配置 → 指标变化 → 导出 CSV |

---

## 3. 页面清单

> **总计 6 个路由页面 + 3 个全局覆盖层。** 覆盖层不占路由、不参与页面计数。

### 3.1 路由表

| # | 路由 | 页面名 | 核心功能 | 优先级 | 工时 |
|---|---|---|---|---|---|
| 1 | `/` | Landing | 价值主张、一键体验、架构摘要、GitHub | P0 | 3h |
| 2 | `/app` | 对话工作台 | 会话列表、问答流、引用、Inspector | P0 | 14h |
| 3 | `/library` | 文档库 | 导入、解析状态、重索引、删除、统计 | P0 | 8h |
| 4 | `/benchmark` | 评测台 | 配置对比、跑分、结果导出 | P1 | 8h |
| 5 | `/settings` | 设置 | BYOK、检索参数、数据管理 | P1 | 5h |
| 6 | `/about` | 架构说明 | ADR、技术栈、性能预算、边界 | P2 | 3h |
| — | — | 小计 | — | — | **41h** |
| — | — | 基础设施与打磨 | Worker、存储、Replay、部署 | — | **7h** |
| — | — | 可扩展性预留 | 生成端注册表、三形态、检索端口（§8） | — | **6h** |
| — | — | **合计** | — | — | **54h** |

### 3.2 全局覆盖层

| 覆盖层 | 触发 | 内容 | 工时 |
|---|---|---|---|
| Inspector 抽屉 | 回答下方"为什么" / `⌘I` | 召回明细、双路打分、融合、耗时瀑布 | 含在 `/app` |
| 上传弹窗 | 拖拽 / 点击上传 | 文件列表、进度、错误重试 | 含在 `/library` |
| 命令面板 | `⌘K` | 跳转、切换知识库、重跑评测 | 2h |

### 3.3 各页面详细定义

#### 3.3.1 `/` Landing

```
┌──────────────────────────────────────────────────────┐
│  LocalMind                            GitHub · 架构   │
├──────────────────────────────────────────────────────┤
│                                                      │
│   你的文档，不必离开这台电脑。                          │
│   浏览器内完成检索与问答 · 零上传 · 零服务器            │
│                                                      │
│   [ 载入示例知识库 ]   [ 拖入我的文件 ]                │
│                                                      │
│   ┌────────┐ ┌────────┐ ┌────────┐                  │
│   │ 48ms   │ │ 0 字节 │ │ 离线*  │                  │
│   │ 本地检索│ │ 上传   │ │ 可用   │                  │
│   └────────┘ └────────┘ └────────┘                  │
└──────────────────────────────────────────────────────┘
```

> \* “离线”指首次加载并缓存后当前标签页内可用；v1 不做离线刷新。

| 功能 | 说明 |
|---|---|
| 一键示例 | 加载内置 8 篇文档 + 预置索引快照（约 2MB JSON），跳 `/app` |
| 拖入文件 | 直接进入 `/library` 并开始解析 |
| 指标卡 | 展示实测数字，点击跳到 `/benchmark` 看依据 |
| 架构摘要 | 4 行说明 + 跳 `/about` |
| 无障碍 | 全键盘可达，跳过导航链接 |

#### 3.3.2 `/app` 对话工作台（核心页，14h）

```
┌────────────┬───────────────────────────────┬──────────────────┐
│ 知识库 ▾    │  季度报告的核心结论是什么？      │ Inspector        │
│            │                               │ ┌──────────────┐ │
│ 会话        │  ┌─────────────────────────┐  │ │ 召回 5 条     │ │
│ · 季度报告  │  │ 根据文档，核心结论有三点…│  │ │ #1 vec .82   │ │
│ · 产品规划  │  │ 1. 营收同比 +23% [1]     │  │ │    bm25 12.4 │ │
│            │  │ 2. 毛利承压 [2]          │  │ │    rrf 0.031 │ │
│ + 新会话    │  │ ▍                        │  │ ├──────────────┤ │
│            │  └─────────────────────────┘  │ │ 耗时瀑布      │ │
│ 文档 8      │   [复制] [重答] [为什么？]     │ │ embed   18ms │ │
│            │                               │ │ search  41ms │ │
│            │  ┌─────────────────────────┐  │ │ ttft   620ms │ │
│            │  │ 输入问题…          ⏎    │  │ │ total  3.2s  │ │
└────────────┴───────────────────────────────┴──────────────────┘
```

**功能清单**

| 功能 | 细节 | 验收 |
|---|---|---|
| 会话管理 | 新建/重命名/删除，IndexedDB 持久化，刷新恢复 | 刷新后消息与滚动位置不变 |
| 提问 | 支持 Enter 发送 / Shift+Enter 换行；空输入禁用 | — |
| 流式回答 | 逐 token 渲染，光标呼吸；长回答不掉帧 | 1 万 token 输出无 Long Task > 50ms |
| 引用角标 | `[n]` 可点击，点击打开右侧抽屉并滚动定位 | 高亮精确到段落 |
| 停止生成 | `AbortController`，保留已生成内容并标记"已停止" | 状态正确 |
| 重答 | 同问题重跑，保留旧回答可对比 | — |
| 追问 | 自动带上最近 3 轮上下文 + 指代改写 | "它" 能正确解析 |
| Inspector | 抽屉展示本轮召回明细与耗时瀑布 | 数据与真实调用一致 |
| 错误态 | 网络/额度/解析失败三类文案 + 重试按钮 | 不出现白屏 |
| 键盘 | `⌘K` 面板、`⌘I` Inspector、`Esc` 关闭抽屉 | — |

**交互细节**

- 流式期间禁用"发送"，但允许"停止"
- 引用抽屉打开时，主区对应段落加 2px 左侧高亮条
- 消息 hover 才显示操作按钮，避免视觉噪音

#### 3.3.3 `/library` 文档库（8h）

| 区域 | 功能 |
|---|---|
| 顶部统计 | 文档数 / chunk 数 / 索引体积 / 最后更新时间 |
| 导入区 | 拖拽 + 选择文件；支持 PDF/MD/TXT/HTML；单文件 ≤ 20MB |
| 列表 | 名称、类型、页数、chunk 数、状态、大小、操作 |
| 状态机 | `待解析 → 解析中(38%) → 切分中 → 向量化(72%) → 就绪 / 失败` |
| 操作 | 重命名、重新索引、删除（连带清理向量）、下载原文 |
| 批量 | 全选、批量删除、批量重建索引 |
| 失败处理 | 显示错误原因（加密 PDF / 扫描件无文本层），提供"仅保留原文"选项 |

> 关键设计：**进度必须分阶段且带百分比**，因为"卡在 0%"是这类工具最常见的体验灾难。

#### 3.3.4 `/benchmark` 评测台（8h）

```
┌──────────────────────────────────────────────────────────┐
│ 评测集: 内置 30 条 ▾   知识库: 示例 8 篇 ▾   [ 重跑 ]      │
├──────────────────────────────────────────────────────────┤
│ 配置            recall@5   MRR    faithfulness   P95延迟   │
│ ① 纯向量         58.0%     0.61      0.71         820ms   │
│ ② + BM25         71.0%     0.70      0.75         840ms   │
│ ③ + RRF          79.0%     0.76      0.78         845ms   │
│ ④ + Rerank       规划中（disabled）                          │
│                                              [导出 CSV]   │
├──────────────────────────────────────────────────────────┤
│ 逐条明细：问题 / 期望 chunk / 命中(✓✗) / 名次 / 耗时        │
└──────────────────────────────────────────────────────────┘
```

> 表中数字是界面示意，不是实测结论；v1 不实现 rerank，因此没有可运行的“+ Rerank”配置，只有 disabled 入口，也不写 86%。

| 功能 | 说明 |
|---|---|
| 配置开关 | 3 种检索策略可勾选；Rerank 只保留 disabled 入口，标注“规划中”，不参与跑分 |
| 运行 | 浏览器内串行执行 30 条，显示进度与预计剩余时间 |
| 指标 | recall@5、MRR、faithfulness（LLM 判定或启发式）、P50/P95 延迟 |
| 对比 | 结果与上次运行做 diff（↑↓ 箭头） |
| 明细 | 逐条展开：问题、期望文档、实际 top5、命中名次 |
| 导出 | CSV / JSON，便于贴到文章里 |
| 免责 | 明确标注"样本量 30，仅供工程对比，非学术评测" |

#### 3.3.5 `/settings`（5h）

| 分组 | 项 |
|---|---|
| 模型 | 从 `LLMProfile[]` 注册表选择（§8.1）；OpenAI 兼容型可改 Base URL / Model；API Key 按 `auth` 写入对应 secret slot（BYOK 仅 `sessionStorage`） |
| 生成 | 温度、最大 token、是否流式 |
| 检索 | topK、候选数、RRF k 值、chunk 大小（只读展示当前索引参数）；Rerank 入口 disabled，标注“规划中” |
| 数据 | 存储占用、导出全部数据（JSON）、清空（二次确认） |
| 离线 | 只展示“当前标签页内可离线使用”；不做 Service Worker / 离线刷新 |
| 服务端 | `server` 模式：无状态转发；缓存/审计只保留 disabled 入口，标注“规划中” |
| 模式 | `replay` / `byok` / `server` 三选一（§8.3），当前模式徽标常驻右上角 |

**模式切换的 UI 义务**

- 徽标文案与 mode 一一对应：`本地演示` / `直连 BYOK` / `经服务端`，点击回 `/settings`。
- 任何从不出网切到出网、`byok ↔ server`、接收方或出网项变化的切换，先弹 `describeEgress()` 预览（“将发送：问题 + 8 个检索片段 + 最近 3 轮 history，约 3000 token”），确认后再生效；从出网切回 `replay` 不弹。
- 任一时刻只有一个激活 `LLMProfile`；Benchmark 里选的生成端与"当前使用"解耦，互不覆盖。

#### 3.3.6 `/about`（3h）

架构图、ADR 摘要、性能预算表、已知边界（语料上限、Safari WebGPU、内存、v1 不做 rerank/离线刷新/BFF 缓存审计）、技术栈清单、GitHub 链接。

**替代方案与定位**（必写，见 §14.2 的高频追问）：和「Ollama 桌面端」「Chrome 内置 Nano」「云 API 直连」三家对比，写清各自的数据边界、能力上限与单位成本，并明确 LocalMind 选择"小模型进浏览器 + 大模型走 BYOK"的理由。

---

## 4. 业务分层

### 4.1 分层模型（四层 + 端口）

```
┌─────────────────────────────────────────────────────────────┐
│ L1 表现层  pages / components / hooks                        │
│    职责：渲染、交互、路由、无障碍                              │
│    依赖：只能向下依赖 L2                                     │
├─────────────────────────────────────────────────────────────┤
│ L2 应用层  use-cases（业务流程编排）                          │
│    importDocuments / askQuestion / rebuildIndex / runBenchmark│
│    职责：编排领域对象、管理事务与进度、错误归类                 │
│    依赖：L3 + 端口接口                                       │
├─────────────────────────────────────────────────────────────┤
│ L3 领域层  domain（纯 TypeScript，零 React、零 DOM）           │
│    document / chunking / indexing / retrieval / answer / eval │
│    职责：规则与算法（切分策略、RRF、HNSW、评分）                │
│    依赖：只依赖端口接口，可注入假实现 → Node 里跑单测           │
├─────────────────────────────────────────────────────────────┤
│ L4 基础设施  infra（适配器实现）                              │
│    parser / embedding / vector-store / llm-client / storage  │
│    职责：Worker 通信、WebGPU、IndexedDB、fetch 流              │
└─────────────────────────────────────────────────────────────┘
```

> **Composition root**：`src/app/container.ts` 是唯一的装配点；页面 / store 只接收装配好的端口，不直接 import infra。R1 守卫扫描 `src/{pages,components,stores}`。

### 4.2 依赖规则（硬约束，Code Review 必查）

| 规则 | 说明 |
|---|---|
| R1 | L1 不得直接 `import` L4（必须经 L2 的 hook 或 use-case） |
| R2 | L3 不得出现 `window` / `document` / `React` / `indexedDB` |
| R3 | 跨层通信只走端口接口，禁止反向依赖 |
| R4 | 端口接口定义在 `domain/ports.ts`，实现放 `infra/` |
| R5 | 任何 L3 模块必须能在 `vitest --environment=node` 下运行 |
| R6 | `kind / provider` 的条件分支只允许出现在 `infra/llm/registry.ts`；L1 / L2 不得出现 provider 判断（新增模型 = 加配置，不是加 `if`） |

> R2/R5 是这个项目最值钱的工程约束：**领域层可在 Node 跑测试**，意味着检索算法可以脱离浏览器验证——面试时这是"可测性设计"的直接证据。

### 4.3 端口定义

```ts
// domain/ports.ts
export interface EmbeddingPort {
  embed(texts: string[], onProgress?: (done: number) => void): Promise<Float32Array[]>;
  readonly dim: number;
  readonly modelId: string;
}

export interface VectorStorePort {
  upsert(chunks: ChunkEmbedding[]): Promise<void>;
  search(query: Float32Array, topK: number): Promise<ScoredChunk[]>;
  deleteByDoc(docId: string): Promise<void>;
  /** HNSW 建图是独立生命周期：删除/重导/换模型后必须显式重建（G1）。 */
  rebuild(): Promise<void>;
  stats(): Promise<{ count: number; bytes: number }>;
}

export interface LexicalIndexPort {          // BM25
  add(chunks: Chunk[]): void;
  /** 删除文档时必须同步移除倒排，不能只删向量。 */
  removeByDoc(docId: string): void;
  search(query: string, topK: number): ScoredChunk[];
}

export interface LLMPort {
  chatStream(req: ChatRequest, signal?: AbortSignal): AsyncIterable<LLMEvent>;
}

export interface ParserInput {
  name: string;
  mime: string;
  data: ArrayBuffer;
}

export interface ParserPort {
  /** 不含 DOM File：File → ArrayBuffer 由 L1/L4 完成（G4）。 */
  parse(input: ParserInput): Promise<ParsedDoc>;
}

export interface ChunkSource {
  get(ids: string[]): Promise<Chunk[]>;
  /** 父子块展开：只把父块文本喂给模型。 */
  getParents(ids: string[]): Promise<Chunk[]>;
}

/** 多轮指代改写：输入原始问题 + 最近历史，输出检索用问题。 */
export interface QueryRewriterPort {
  rewrite(
    input: { question: string; history: Message[] },
    signal?: AbortSignal,
  ): Promise<string>;
}

export interface ClockPort { now(): number; }

/** G9：会话 / 设置 / 评测历史 / 原文 / 索引快照的持久化端口。 */
export interface ConversationRepo {
  put(conversation: Conversation): Promise<void>;
  get(id: string): Promise<Conversation | undefined>;
  list(): Promise<Conversation[]>;
  remove(id: string): Promise<void>;
}

export interface SettingsRepo {
  get<T>(key: string): Promise<T | undefined>;
  set<T>(key: string, value: T): Promise<void>;
  remove(key: string): Promise<void>;
  clear(): Promise<void>;
}

export interface EvalRunRepo {
  put(run: EvalRun): Promise<void>;
  get(id: string): Promise<EvalRun | undefined>;
  list(limit?: number): Promise<EvalRun[]>;
  remove(id: string): Promise<void>;
}

export interface OriginalFileRepo {
  put(docId: string, data: ArrayBuffer, mime: string): Promise<void>;
  get(docId: string): Promise<{ data: ArrayBuffer; mime: string } | undefined>;
  remove(docId: string): Promise<void>;
}

export interface IndexSnapshotPort {
  save(snapshot: ArrayBuffer): Promise<void>;
  load(): Promise<ArrayBuffer | undefined>;
  clear(): Promise<void>;
}
```

> `RetrievalPort`、`LLMProfile` / `LLMRegistry` 见 §8.6、§8.1。端口只声明能力，不绑定具体 provider——这是"加模型不改代码"的前提。

---

## 5. 架构设计

### 5.1 线程模型

| 线程 | 职责 | 原因 |
|---|---|---|
| Main | UI、流式渲染、路由 | 只做轻活 |
| `parse.worker` | PDF/HTML 解析、清洗、切分 | pdf.js 解析大文件会阻塞数百 ms |
| `embed.worker` | transformers.js 推理（WebGPU 优先，WASM 降级） | 单次 forward 可能 50–200ms，必须离开主线程 |
| `index.worker` | HNSW 构建、序列化 | 建索引是 CPU 密集 |
| Main（检索） | BM25 查询 + 向量查询 + RRF | 查询本身 < 10ms，放主线程减少通信开销 |

> 决策点：**检索留在主线程，索引放 Worker**。查询追求低延迟（避免 postMessage 往返），建立索引追求不阻塞（放到 Worker）。这个非对称选择本身就是一个可讲的架构判断。

### 5.2 数据流

**导入流水线**

```
File → ParserPort.parse → ParsedDoc{blocks[]}
     → chunking（递归切分 + 父子关系）→ Chunk[]
     → EmbeddingPort.embed（batch=16）
     → VectorStorePort.upsert ‖ LexicalIndexPort.add
     → IndexMeta 落库（docId, chunkCount, modelId, dim, hash）
```

**查询流水线**

```
Question
  → (多轮时) QueryRewriterPort.rewrite（带最近 3 轮）
  → 并行：BM25 top50  ‖  向量 top50
  → RRF 融合（k=60）→ top20
  → 取 top8（v1 不做 rerank）
  → 上下文组装（预算 3000 token，头尾优先）
  → LLMPort.chatStream → 逐 token 渲染
  → 引用解析（chunkId 由检索层注入，模型只负责标 [n]）
```

> 上面「并行 BM25 ‖ 向量 → RRF → top8」这一整段实现为 `RetrievalPort`（§8.6）；v1 不包含 rerank。多轮改写由 `QueryRewriterPort` 承担，改写耗时写进 `MessageTiming.rewrite`。生成端在 `LLMPort` 后面，按 `AnswerMode` 换成 Replay / BYOK / BFF 三种实现（§8.3）。

### 5.3 目录结构

```
src/
├─ pages/                    # L1
│  ├─ landing/
│  ├─ workspace/
│  ├─ library/
│  ├─ benchmark/
│  ├─ settings/
│  └─ about/
├─ components/               # L1 通用
│  ├─ ui/                    # Button/Input/Drawer/Toast…
│  ├─ chat/                  # MessageList/StreamingText/CitationChip
│  └─ inspector/            # RecallTable/TimingWaterfall
├─ usecases/                 # L2
│  ├─ import-documents.ts
│  ├─ ask-question.ts
│  ├─ rebuild-index.ts
│  └─ run-benchmark.ts
├─ domain/                   # L3（纯 TS）
│  ├─ ports.ts
│  ├─ document/{types,chunker,cleaner}.ts
│  ├─ index/{hnsw,bm25,rrf}.ts
│  ├─ retrieval/{hybrid,assemble,prompt}.ts
│  ├─ answer/{stream,citation}.ts
│  └─ eval/{metrics,runner}.ts
├─ infra/                    # L4
│  ├─ workers/{parse,embed,index}.worker.ts
│  ├─ embedding/{transformers,webgpu}.ts
│  ├─ storage/{idb,schema,migrations}.ts
│  ├─ llm/{registry,openai-compat,proxy,replay}.ts
│  └─ parser/{pdf,html,markdown,txt}.ts
├─ stores/                   # 轻量状态（zustand）
├─ routes.tsx
└─ main.tsx
```

### 5.4 关键 ADR

| 编号 | 决策 | 备选 | 理由 | 代价 |
|---|---|---|---|---|
| ADR-1 | 自实现 HNSW（~180 行） | hnswlib-wasm | 可控、体积小、能讲清原理；wasm 包 300KB+ | 性能不如 C++，上限约 5 万点 |
| ADR-2 | embedding 放 Worker + WebGPU | 主线程 WASM | 主线程零阻塞；WebGPU 快 3–5× | 兼容性分支，Safari 18 以下降级 WASM |
| ADR-3 | IndexedDB 存向量（Float32Array） | OPFS + 二进制文件 | IDB 支持结构化克隆，事务简单 | 大文件读写略慢，需分批 |
| ADR-4 | 流式用 `fetch` + `ReadableStream` | `EventSource` | 需要 POST、自定义 Header、可中断 | 需自己解析 SSE 分帧 |
| ADR-5 | 引用由检索层注入 chunkId | 让模型输出 chunkId | 模型会编造 ID，不可信 | prompt 需约定 `[n]` 格式 |
| ADR-6 | 生成端三形态统一在 `LLMPort` 后，`kind` 只映射在 `registry.ts` | 每个 provider 写一套 use-case | 换模型/加 BFF 不改业务代码；UI 只有一条数据通路 | 需维护注册表与 `AnswerMode` 一致性 |
| ADR-7 | 把混合检索抽成 `RetrievalPort` | 直接在 `askQuestion` 里调 BM25 + HNSW | 生成端与检索端解耦，Inspector 的 timing 单一来源 | 多一层间接，小项目显得重（可接受） |
| ADR-8 | 路由用 `HashRouter` | `BrowserRouter` + `404.html` 兜底 | 静态托管零 404 配置、无 `basename` 漏配白屏风险；深链刷新天然可用 | URL 带 `#`；query 写在 hash 内（`/#/app?doc=x`），`useSearchParams` 语义需按此理解 |
| ADR-9 | v1 只保留 rerank / 离线刷新 / BFF 缓存审计的入口，不实现 | 三者全做 | 都不是主链路闭环的必需项；先保住 54h 与“只转发、不落库”的安全口径 | 入口可能是死 UI，必须 disabled + 说明，且不能写进简历指标 |

### 5.5 存储模型

| Object Store | Key | Value | 索引 |
|---|---|---|---|
| `documents` | `docId` | `Document` | `byStatus` |
| `chunks` | `chunkId` | `Chunk` | `byDoc` |
| `vectors` | `chunkId` | `ChunkEmbedding` | `byDoc` |
| `docFiles` | `docId` | `{ data: ArrayBuffer; mime: string }` | — |
| `indexMeta` | `key` | 索引元信息 | — |
| `indexSnapshots` | `key` | HNSW 快照 `ArrayBuffer` | — |
| `conversations` | `convId` | `Conversation` | `byUpdatedAt` |
| `settings` | `key` | 键值 | — |
| `evalRuns` | `runId` | `EvalRun` | `byCreatedAt` |

`vectors` 单独存放，不再塞进 `chunks`；`docFiles` 保存原始字节，供重建索引与“下载原文”；`indexSnapshots` 保存 HNSW 快照，刷新后不必从零建图。

DB 版本 `localmind@1`，`migrations` 目录预留 v2 升级路径（升级失败时降级为"清空重建"并提示）。

---

## 6. 数据模型

```ts
export type DocStatus = 'pending' | 'parsing' | 'chunking' | 'embedding' | 'ready' | 'failed';

export interface Document {
  id: string;
  name: string;
  mime: string;
  size: number;
  pages?: number;
  status: DocStatus;
  progress: number;          // 0-100，按阶段加权
  error?: { code: 'ENCRYPTED' | 'NO_TEXT' | 'TOO_LARGE' | 'PARSE_FAIL'; message: string };
  chunkCount: number;         // 可检索子块数（不含父块）
  createdAt: number;
  indexedAt?: number;
  contentHash: string;       // 用于去重与增量
}

export interface Chunk {
  id: string;                // `${docId}:${seq}`
  docId: string;
  seq: number;
  text: string;
  parentId?: string;         // 父子文档：子用于检索，父用于喂给模型
  isParent?: boolean;        // 父块不参与向量化/BM25，只用于扩展上下文
  page?: number;
  headingPath?: string[];    // ["第三章", "3.2 收入结构"]
  tokens: number;
}

export interface ChunkEmbedding { chunkId: string; docId: string; vector: Float32Array; }

export interface ScoredChunk { chunkId: string; docId: string; score: number; source: 'vector' | 'bm25' | 'fused'; }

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

export interface Message {
  id: string;
  conversationId?: string;    // 所属会话（G9）
  role: 'user' | 'assistant';
  content: string;
  status: 'pending' | 'streaming' | 'done' | 'aborted' | 'error';
  citations: Citation[];
  recall?: RecallDetail[];
  timing?: MessageTiming;
  model?: string;
  createdAt: number;
}

/** 会话：T17 的列表与刷新恢复以它为单位（G9）。 */
export interface Conversation {
  id: string;
  title: string;
  messages: Message[];
  createdAt: number;
  updatedAt: number;
}

/** 检索耗时四段；`RetrieveResult.timing` 与 `MessageTiming.retrieve` 共用（G3）。 */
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

/** 喂给模型的上下文块；父块展开时 chunkId 指向父块，retrievedChunkId 保留子块。 */
export interface ContextBlock {
  index: number;
  chunkId: string;
  retrievedChunkId?: string;
  docId: string;
  text: string;
  page?: number;
  headingPath?: string[];
}

export interface Citation { index: number; chunkId: string; docId: string; page?: number; snippet: string; }

/** 索引元信息：换 embedding 时必须能判断"旧索引是否兼容"（§8.1 注册表的对齐依据） */
export interface IndexMeta {
  key: 'active';
  embeddingModelId: string;   // 'Xenova/all-MiniLM-L6-v2'
  embeddingDim: number;       // 384
  normalized: boolean;        // 已 L2 归一化（余弦退化为点积）
  chunkerVersion: number;     // 切分策略版本，改动即需重建
  chunkCount: number;
  builtAt: number;
  bytes: number;
}

/** 评测配置：只记录"用了什么"，绝不记录秘密 */
export interface EvalConfig {
  id: string;                 // 'c3-deepseek'
  label: string;
  retrieval: {
    useVector: boolean; useBM25: boolean; rrf: boolean;
    rrfK: number;
    topK: number; candidates: number;
  };
  llmId: string;              // ← 只存 profile id；key / baseURL 永不进快照
  llmModel?: string;          // 实际模型名，用于跨版本对齐
  embeddingModelId: string;   // 判定两次跑分是否可比
}

export interface EvalCase { id: string; question: string; goldChunkIds: string[]; goldAnswer?: string; }
export interface EvalRun {
  id: string; createdAt: number; config: EvalConfig;
  metrics: { recall5: number; mrr: number; faithfulness: number; p50: number; p95: number };
  perCase: Array<{ caseId: string; hits: string[]; rank: number | null; latency: number }>;
}
```

> **可比性规则**：两次跑分仅当 `config.embeddingModelId` 相同才允许做 diff 与 ↑↓ 箭头；不同 embedding 的绝对分不可比，UI 必须显式标注「不可比」，而不是悄悄画箭头。

---

## 7. 关键流程

### 7.1 导入流水线（含进度权重）

| 阶段 | 权重 | 进度计算 | 失败处理 |
|---|---|---|---|
| 解析 | 30% | 页数推进 | 加密/无文本 → `failed` + 建议 |
| 切分 | 15% | chunk 数推进 | 空文档 → 提示 |
| 向量化 | 50% | batch 完成数 | 显存不足 → 降级 WASM 重试一次 |
| 入库 | 5% | 事务提交 | 配额不足 → 提示清理 |

**并发策略**：同时最多 2 个文档并行，避免 Worker 争抢；embedding batch = 16（可在 settings 调 8/16/32）。

### 7.2 检索算法细节

**BM25**（自实现，~60 行）：k1=1.5，b=0.75，中文按 bigram + 停用词表切分。

**RRF**：

```
score(d) = Σ_r 1 / (k + rank_r(d)),  k = 60
```

**上下文组装**：预算 3000 token；按 fusedRank 排序后，把最强的 2 条放开头、次强的 2 条放结尾（对抗 Lost in the Middle），其余按序填充；超预算时只丢中间未固定的块，**不删首尾固定块**。子块命中且有 `parentId` 时，用父块文本进入 blocks，`retrievedChunkId` 保留子块。

**引用注入**：prompt 中给每个 chunk 编号 `[1]…[8]`，要求模型只能引用这些编号；解析时把 `[n]` 映射回 chunkId，**校验 n 是否在范围内，越界则丢弃**。

### 7.3 Replay 协议

```
public/replay/{scenarioId}.jsonl
{"t":0,"type":"meta","model":"demo","question":"..."}
{"t":120,"type":"token","v":"根据"}
{"t":180,"type":"token","v":"文档"}
{"t":1600,"type":"citations","items":[{"index":1,"chunkId":"..."}]}
{"t":1650,"type":"done"}
```

> Replay 是 `AnswerMode['replay']` 的实现（§8.3），**不是旁路**：它与 BYOK / BFF 共用同一条渲染路径——"演示用的流式"和"真实的流式"是同一个组件、两份数据源。jsonl 的 `citations` 事件映射为 `LLMEvent.citations`，由 `askQuestion` 校验 chunkId 后再生成 `Citation`。

播放器按 `t` 的差值调度（`setTimeout` + 可 1×/2× 倍速），UI 与真实流式完全一致 → **同一个渲染组件，两条数据源**。

---

## 8. 接口契约

### 8.1 LLM 端口与生成端注册表

```ts
type ChatRequest = { messages: ChatMsg[]; temperature: number; maxTokens: number; stream: true };
type GenerationOptions = { temperature: number; maxTokens: number };
type LLMCitationRef = { index: number; chunkId: string };
type LLMEvent =
  | { type: 'token'; value: string }
  | { type: 'citations'; items: LLMCitationRef[] }
  | { type: 'usage'; promptTokens: number; completionTokens: number }
  | { type: 'error'; code: string; message: string }
  | { type: 'done' };

interface LLMPort { chatStream(req: ChatRequest, signal?: AbortSignal): AsyncIterable<LLMEvent>; }
```

实现三个：`ReplayClient`（读 jsonl）、`OpenAICompatClient`（BYOK 直连）、`ProxyClient`（走你的 BFF；若协议同为 OpenAI 兼容，直接复用 `OpenAICompatClient`，只换 `baseURL` 与 `auth`）。

#### 生成端注册表

```ts
export type LLMKind = 'replay' | 'openai-compat' | 'proxy';

export interface LLMProfile {
  id: string;                                  // 'replay-demo' | 'deepseek-chat' | 'bff-prod'
  label: string;                               // 设置页展示名
  kind: LLMKind;
  baseURL?: string;                            // openai-compat: 用户可改；proxy: 构建期下发
  model?: string;
  auth: 'none' | 'byok' | 'cookie';            // 决定秘密从哪读（§8.4）
  limits: { maxContext: number; stream: boolean };
}

export interface LLMRegistry {
  profiles(): LLMProfile[];                    // 设置页 / Benchmark 的下拉数据源
  resolve(id: string): LLMPort;                // 全项目唯一的 kind → 实现映射点
}
```

**硬约束**：`kind → 实现` 的映射只允许出现在 `infra/llm/registry.ts` 一处（§4.2 R6）。新增一个服务端模型 = 往注册表加一条 `LLMProfile`，不改 use-case、不改组件。

**何时才需要新写适配器**：只有当服务端协议不同构时才写（例如服务端自己做 RAG，返回 `{ answer, citations, recall }` 结构化结果）；同构的转发层属于**配置**，不属于代码。

### 8.2 BYOK 安全

- key 只存 `sessionStorage`（关标签页即失效），**永不写 IndexedDB / localStorage**
- 请求直连 Provider，不经任何第三方
- 设置页显著提示"你的 key 只存在于当前标签页"
- Replay 模式完全不需要 key

### 8.3 生成端三形态（AnswerMode）

```ts
export type AnswerMode =
  | { kind: 'replay' }                                        // 本地预录：回答为预录，非真实生成
  | { kind: 'byok'; profileId: string }                       // 浏览器直连 Provider，key 只在 sessionStorage
  | { kind: 'server'; profileId: string; endpoint: string };  // 经你的 BFF，检索片段离开本机

/** G5：AnswerMode.kind → LLMProfile.kind 的唯一映射。 */
export function profileKindForMode(mode: AnswerMode): LLMKind;
export function isProfileCompatibleWithMode(mode: AnswerMode, profile: LLMProfile): boolean;

/** G8：请求级出网上下文。 */
export type EgressRetention = 'none' | 'session' | 'unknown';
export interface EgressContext {
  includesHistory?: boolean;
  recipient?: string;
  retention?: EgressRetention;
}
export interface Egress {
  leaves: boolean;
  items: string[];
  recipient?: string;
  retention: EgressRetention;
}

/** 声明"这种模式下什么会离开本机" —— 供设置页确认弹窗与顶部徽标直接消费。 */
export function describeEgress(mode: AnswerMode, context?: EgressContext): Egress;
/** G8：replay→byok/server、byok↔server、接收方/出网项变化时返回 true。 */
export function egressTransitionNeedsConfirmation(
  prev: AnswerMode, next: AnswerMode, context?: EgressContext,
): boolean;
// items 使用稳定语义键（question / retrieved_context / conversation_history）；中文文案归表现层。
```

> `Egress.retention` 对 `server` 未声明时必须按 `unknown` 处理并提示“服务端可能留存”；不能默认写成 `none`。

| 形态 | 请求路径 | 离开本机的内容 | 需要网络 | 定位 |
|---|---|---|---|---|
| `replay` | 本地 jsonl | 无 | 首次加载模型/资源需要网络；之后当前标签页内可离线 | 无 key 演示、面试 Demo |
| `byok` | 浏览器 → Provider | 问题 + 检索片段 + 多轮时的最近 3 轮 history（约 3000 token） | 是，且要求 Provider 放行 CORS | 个人真实使用 |
| `server` | 浏览器 → 你的 BFF → Provider | 同上（BFF 只做无状态转发；缓存/审计/限流不在 v1） | 是 | 团队 / 企业；连不通直连的 Provider |

**三条硬规则**

1. **同一渲染路径**：三种形态都实现 `LLMPort`，`askQuestion` 与消息组件不感知 mode；禁止为 `server` 模式复制一套 use-case。
2. **切换需显式确认**：任何 `leaves:false → true`、`byok ↔ server`、接收方或出网项变化的切换，设置页必须先展示 `describeEgress(mode, { includesHistory, recipient, retention })` 的结果再确认；从出网切回 `replay` 不需要。
3. **默认 `replay`**：首次访问无 key、无 BFF 也能完整演示（对应 G4）。

### 8.4 密钥与配置的边界

| 类别 | 例子 | 存哪 | 可导出 |
|---|---|---|---|
| secret | API Key（`byok`） | `sessionStorage`，关标签页即失效 | ❌ |
| 会话凭证 | BFF 的 cookie / token | 由服务端域管理，前端不持有值 | ❌ |
| 配置 | `profileId`、`baseURL`、`model`、温度、检索参数 | IndexedDB `settings` | ✅ 导出 JSON（`secretSlot` 只留引用） |

`LLMProfile.auth` 决定秘密的读取位点：`'none' | 'byok' | 'cookie'`。**secret 值永不进 IndexedDB / localStorage，也永不进 `EvalRun` 快照** —— 否则跑分历史会同时泄露秘密和失去可复现性。

### 8.5 为什么需要 BFF（不是"多接一个模型"）

浏览器直连 Provider 的前提是对方放行 CORS。企业网关、私有化部署、部分厂商的密钥策略会在 preflight 阶段直接拒绝——这时"多接一个模型"的需求，本质变成了"需要一个转发层"。v1 的 BFF 只解决两件事：

1. **连通性**：跨 CORS / 内网网关；
2. **密钥收拢**：key 只存服务端环境变量，前端永不接触。

**v1 明确不做**：限流、审计日志、按用户计量、同问缓存/prompt 复用。它们都会引入服务端状态与内容留存，和"只转发、不落库"的承诺冲突；要到有账号/权限模型时再单独设计。

仍可保持"几乎零后端"：静态站点 + 一个约 30 行的边缘函数（Cloudflare Workers / Vercel Edge），只做 POST 转发 + SSE 透传，不落库。`server` 模式保留，但只指这个无状态转发层。

**边界**：BFF 默认**只接管生成**，检索与原文仍在浏览器（§8.6）——按"最小必要"原则，把出网内容压到"检索命中的 8 个片段"。是否连检索一起上云，是另一个独立决策，不在本版本范围。

### 8.6 检索端口（RetrievalPort）

```ts
export interface RetrieveOptions {
  topK: number; candidates: number;
  useVector: boolean; useBM25: boolean; rrfK: number;
}
export interface RetrieveResult {
  hits: ScoredChunk[];
  recall: RecallDetail[];          // Inspector 直接消费，不二次计算
  timing: RetrieveTiming;
}
export interface RetrievalPort {
  search(question: string, opts: RetrieveOptions): Promise<RetrieveResult>;
}
```

- 默认实现 `LocalHybridRetriever`（BM25 ‖ HNSW → RRF → top8；v1 不做 rerank）。
- **换生成端不动检索端**：`server` 模式默认仍走本地检索；只有要换到服务端向量库时才新增实现。
- `RetrieveResult.timing` 是 Inspector 耗时瀑布的唯一数据源——不要另算一遍。

### 8.7 SSE 解析要点

```ts
const reader = res.body!.getReader();
const decoder = new TextDecoder();           // 必须复用，处理跨 chunk 的多字节字符
let buf = '';
while (true) {
  const { done, value } = await reader.read();
  if (done) break;
  buf += decoder.decode(value, { stream: true });   // ← 关键：stream: true
  const lines = buf.split('\n'); buf = lines.pop()!;
  for (const line of lines) { /* 解析 data: ... */ }
}
```

---

## 9. 技术选型

| 方面 | 选择 | 理由 | 放弃的方案 |
|---|---|---|---|
| 构建 | Vite | 静态导出简单、Worker 支持好 | Next.js（静态导出对 SPA 路由不友好） |
| 状态 | Zustand + 少量 Context | 轻、无样板，流式更新可控 | Redux（重）、Jotai（本项目粒度不需要） |
| 样式 | Tailwind + CSS 变量 | 快速、token 化 | CSS-in-JS（运行时成本） |
| 向量 | 自实现 HNSW | 可控、可讲、体积小 | hnswlib-wasm、pgvector（无后端） |
| Embedding | transformers.js | 唯一成熟的浏览器方案 | 调 API（违背 local-first） |
| 存储 | IndexedDB (idb 封装) | 结构化克隆、事务 | localStorage（容量）、OPFS（复杂） |
| Markdown | marked + 自写增量调度 + `safe-markdown`（原始 HTML 转义、链接白名单） | 可控且可防 XSS | react-markdown（每次全量重解析） |

---

## 10. 开发计划

| 里程碑 | 内容 | 交付物 | 工时 | DoD |
|---|---|---|---|---|
| M0 骨架 | Vite/TS/Tailwind/路由/CI/Pages 部署 + `AnswerMode`/`LLMProfile`/`RetrievalPort` 类型基线 | 能访问空壳站点 | 4h | 线上可打开；类型编译通过 |
| M1 解析与切分 | pdf.js、清洗、递归切分、父子关系 | `library` 可导入并显示 chunk | 8h | 3 个真实 PDF 正确切分 |
| M2 索引 | BM25 + HNSW + IndexedDB 持久化 + `IndexMeta` 兼容校验 | 刷新后索引仍在 | 11h | 1 万 chunk < 90s；embedding 不匹配时拒绝查询 |
| M3 问答 | 检索编排 + 流式 + 引用 + 三形态（Replay / BYOK / Proxy） | 端到端可用 | 12h | 引用点击能定位；三种 mode 走同一渲染路径 |
| M4 Inspector | 召回明细 + 耗时瀑布 | 抽屉可用 | 6h | 数据与调用一致 |
| M5 评测 | golden set + 3 种检索配置 × N 个生成端 + 导出 | benchmark 页 | 7h | 指标可复现；跨 embedding 的对比标「不可比」 |
| M6 打磨 | Replay、空/错状态、a11y、模式徽标与 egress 预览、文档 | 可对外发布 | 6h | 无 key 完整演示 |

**每日节奏建议**：M1–M3 是硬骨头，连续排；M4–M6 可碎片化。

**新增 6h 的分布**：类型基线 +1h（M0）、`IndexMeta` 校验 +1h（M2）、三形态与 proxy 适配器 +2h（M3）、评测维度 +1h（M5）、egress 预览 +1h（M6）。这 6h 的作用是让"接什么模型"变成配置问题——如果 M0 不定类型、M3 不接第二种实现验证端口，后面每加一个 provider 都要动三处页面。

---

## 11. 验收标准

### 11.1 功能验收

- [ ] 4 种格式导入成功；加密 PDF 给出明确错误
- [ ] 刷新页面，会话、文档、索引全在
- [ ] 引用点击可跳转并高亮到段落
- [ ] 停止生成后内容保留且状态为"已停止"
- [ ] Replay 模式在无 key 下可完整走完 8 个场景
- [ ] 删除文档后，检索不再命中其 chunk
- [ ] 三种 `AnswerMode` 共用同一渲染路径与 `askQuestion`，切换后无需刷新页面
- [ ] 任何从不出网到出网、`byok ↔ server`、接收方/出网项变化的切换都弹出 `describeEgress()` 预览；`replay → byok` 也算；取消则模式不变
- [ ] `describeEgress()` 在多轮里包含 `conversation_history`；`server` 未声明留存时显示“可能留存”
- [ ] `ParserPort.parse` 不再接收 DOM `File`；`Message.timing.retrieve` 是 `RetrieveTiming` 四段对象
- [ ] 删除/重建后调用 `VectorStorePort.rebuild()` 与 `LexicalIndexPort.removeByDoc()`；`docFiles` 能取回原文
- [ ] 会话、设置、评测历史分别走 `ConversationRepo` / `SettingsRepo` / `EvalRunRepo`，刷新后能恢复
- [ ] 子块命中父块时 blocks 用父块文本，`retrievedChunkId` 保留子块；父块不参与向量/BM25
- [ ] 多轮追问调用 `QueryRewriterPort`，`MessageTiming.rewrite` 有值；无 rewriter 时回退原问题
- [ ] Replay 的 `citations` 事件经 chunkId 校验后变成 `Citation`；越界/未知 chunkId 丢弃
- [ ] 答案渲染走 `safe-markdown`：原始 HTML 被转义、`javascript:` 链接降级、图片不出远程请求
- [ ] `IndexMeta.embeddingModelId` 与当前模型不一致时拒绝查询并提示重建，而不是返回乱序结果
- [ ] Benchmark 支持 `llmId` 维度；不可比的结果被显式标注而非画箭头

### 11.2 性能验收

| 指标 | 目标 | 测法 |
|---|---|---|
| 首屏 JS | ≤ 250KB gz | `vite build` + `rollup-plugin-visualizer` |
| 首屏 LCP | ≤ 1.8s | Lighthouse 移动端模拟 |
| 1 万 chunk 建索引 | ≤ 90s | 脚本压测 |
| 检索 P95 | ≤ 120ms（默认混合检索，不含 rerank；v1 无 rerank） | 100 次查询取分位 |
| 流式 1 万 token | 无 Long Task > 50ms | Performance 面板 |
| 内存峰值 | ≤ 600MB | Chrome 任务管理器 |

### 11.3 测试策略

| 层 | 工具 | 覆盖 |
|---|---|---|
| 领域层 | Vitest (node) | 切分、BM25、RRF、HNSW 正确性、引用越界 |
| 端口契约 | Vitest (node) | `LLMRegistry.resolve()` 对每个 kind 都返回可用实现；`describeEgress()` / `egressTransitionNeedsConfirmation()` 与实际出网一致；R1/R6 守卫覆盖 `infra` 与 L1 |
| 组件 | Testing Library | 消息流、引用角标、空状态 |
| 端到端 | Playwright（可选） | 上传 → 提问 → 引用 |

> 至少保证：`domain/` 下每个模块有单测，RRF 和 HNSW 用固定输入断言输出。

---

## 12. 风险与降级

| 风险 | 触发条件 | 降级策略 |
|---|---|---|
| WebGPU 不可用 | Safari < 18 / 无独显 | 自动切 WASM，UI 提示"性能模式" |
| 模型下载慢/失败 | 弱网 | 改用 8MB 小模型 + 明确进度 + 重试 |
| 内存不足 | 语料 > 3 万 chunk | 提示拆分知识库；LRU 卸载旧向量 |
| IndexedDB 配额满 | 存储 > 1GB | 提示导出+清理；优先保留原文 |
| 大 PDF 卡死 | > 200 页 | 分片解析（每 50 页一个任务） |
| LLM 无 key | 首次访问 | 默认进 Replay 模式，顶部常驻提示 |
| 合规叙事失效 | 用户切到 `byok` / `server` | 徽标常驻 + 切换前 egress 预览 + `/about` 明写三形态；默认 `replay` |
| BFF 不可用 | 边缘函数故障或未部署 | 自动回退到已配置的 `byok` profile，并提示"服务端模式暂不可用" |
| 索引与模型不匹配 | 导入时换了 embedding 模型 | 查询前校验 `IndexMeta`，提示"需重建索引"，不静默降级 |

---

## 13. 部署

```yaml
# .github/workflows/deploy.yml（节选）
- uses: actions/setup-node@v4
  with: { node-version: 22, cache: pnpm }
- run: pnpm install --frozen-lockfile
- run: pnpm build            # vite build --base=/repo-name/
# HashRouter：无需 404.html 兜底；若将来改回 BrowserRouter，在这里加一行复制
- uses: actions/upload-pages-artifact@v3
  with: { path: dist }
```

| 项 | 配置 |
|---|---|
| `base` | `vite.config.ts` 读 `process.env.BASE_PATH`，Pages 子路径必须 |
| 路由 | **定案 `HashRouter`**（ADR-8）：无需 `404.html` 兜底、无需 `basename`；验收时在子路径下直接刷新 `/#/app` 一次，确认深链可用 |
| 缓存 | `index.html` no-cache；`assets/*` 一年 immutable；模型文件单独目录 |
| 离线 | 不做 Service Worker / 离线刷新；离线只保证当前标签页内可用 |
| 模型托管 | 放 `public/models/`（同源，避免 CORS）；v1 不用第三方 CDN。`pnpm assets` 在构建/部署时下载模型；seed 快照由 T23 生成 |
| 体积 | 模型不进主包，`fetch` 懒加载 + Cache Storage |
| 可选 BFF | 同仓库 `bff/` 目录放一个边缘函数（Workers / Vercel Edge）：POST 转发 + SSE 透传，key 走环境变量，不落库。不部署也能跑（`replay` / `byok` 模式不受影响） |

---

## 14. 简历与面试包装

### 14.1 简历句

> 独立设计并实现 local-first RAG 系统（纯静态部署，零服务器成本）：浏览器内完成解析/切分/向量化/混合检索/流式生成全链路，支持 1 万+ chunk 本地索引；通过 BM25+RRF 混合检索提升 recall@5（v1 不做 rerank，具体数字以 benchmark 实测为准），P95 首 token 延迟目标 1.2s（待实测）；生成端支持 Replay / BYOK / BFF 三形态热切换，接入新 provider 只需改配置；内置 30 条评测集与可视化 Inspector。

### 14.2 必被追问的 8 个问题

| 问题 | 答题要点 |
|---|---|
| 为什么不用后端？ | 合规/成本/可用性收益；承认上限（3 万 chunk），给出"超出则上服务端"的演进路径 |
| HNSW 怎么实现的？ | 分层图、`M`/`efConstruction`/`efSearch` 三个参数的作用、召回率与延迟的权衡 |
| 为什么还留 BM25？ | 专有名词、编号、缩写向量检索弱；RRF 无需归一化分数 |
| 引用怎么保证不是编的？ | 检索层注入编号 → 解析时校验范围 → 越界丢弃 |
| 流式为什么不用 EventSource？ | 需要 POST + Header + 主动中断；SSE 分帧要处理多字节截断 |
| 领域层为什么不用 React？ | 可测性：算法在 Node 里跑单测，UI 只是投影 |
| 不是无后端吗，怎么还有服务端模式？ | 区分"无我方服务器"与"不联网"：默认 `replay` 不联网生成；`byok` 直连不经过我们；`server` 只是给连不通 Provider 的场景准备的无状态 BFF，只放行检索片段、不落库。三形态共用同一端口，是取舍而非自相矛盾 |
| 那换成 Ollama 桌面端不是更强？ | 强在模型能力，弱在分发：要安装、要占几 GB、企业还要过审批。浏览器版是"发链接即用"。两者是分发成本与模型能力的交换，不是技术优劣 |

### 14.3 如果重来

- 应该先做 Benchmark 再做 UI——指标驱动能避免大量无效调参
- 父子文档的"父块"粒度没调好，长文档回答质量不稳定
- Replay 应该第一版就有，否则早期演示成本极高
