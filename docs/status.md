---
id: doc-status
title: 项目状态板
status: active
updated: 2026-12-08
tags: [status, entry]
---

# 项目状态板

> **这是唯一描述"现状"的文件。** 覆盖式更新，不追加。
> 历史决策去 [`task-handoff.md`](./task-handoff.md)（只 append，**不是现状**）；契约去 [`01`](../01-项目A-LocalMind-零后端AI知识库.md)、[`02`](../02-任务拆分与目录结构.md)。

最后更新：2026-12-08 14:48

## 1. 现在在哪

| 项 | 状态 |
|---|---|
| 里程碑 | **M0 完成**（T00 脚手架、T01 契约层）；下一步 M0.5 MD/TXT MVP |
| 可运行 | `$PNPM dev` → 6 条 hash 路由桩；`$PNPM build` / `test` / `lint` 全绿 |
| 下一步 | **M0.5 MVP**：T02 已完成，下一步做 T09 MD/TXT → 最小文档库预览 |
| 关键路径（完整版） | T00 → T01 → T02 → T09 → T10/T11 → T14/T15 → T17 → T19 → T24 |

### 1.1 本轮范围裁剪（2026-12-08）

与 01 v1.4 / 02 v1.3 同步：以下三项**不实现**，只在 UI 保留 disabled 入口（标注“规划中”），不持久化开启状态。

| 项 | 决定 | 影响 |
|---|---|---|
| Rerank | v1 不做 cross-encoder；设置页/评测页只留 disabled 入口 | Benchmark 3 组；删除 86% 口径；T14/T21 已同步；简历改为实测值 |
| 离线刷新 | 不做 Service Worker；只承诺“首次加载后当前标签页内可离线” | 01 §1.1/§8.3/§13、SECURITY 同步；不写 PWA |
| BFF 缓存/审计/限流 | 不做；`server` 只保留无状态转发 | 01 §8.5/SECURITY 同步；egress 不声明服务端留存 |

> G1–G9 与 S1–S7 的代码/契约修复已完成（G7 的下载链路待网络环境实跑），证据见 §4；T02–T25 的功能实现仍按任务卡推进。

## 2. 已交付

| 任务 | 交付 | 验收证据 |
|---|---|---|
| T00 | Vite6 + React19 + TS strict + Tailwind3.4 + HashRouter 6 路由 + CI + Playwright 配置 | build 760ms；main JS 265KB / gzip 84.5KB；真实 Chrome 六路由直达、深链刷新正常、console 0 错误 |
| T01 | `types.ts` / `ports.ts` / `egress.ts` / `mode.ts` + 双 project vitest + R1/R2/R6 AST 守卫 | 34 tests 全绿；G5 映射、G8 确认、R1/R6 守卫、safe-markdown 单测通过；ui project jsdom+React19 冒烟通过 |
| T02 | 文本清洗、递归切分、父子块、token估算与切分版本常量 | 40 tests 全绿；父块保留上下文、子块预算受控、快照与双向 parentId 验证通过 |
| G1–G9 + S1–S7 | 契约、守卫与渲染修复：`ParserInput`、`MessageTiming`/`RetrieveTiming`、`Conversation`/Repos、`rebuild`/`IndexSnapshotPort`、`mode.ts`、`EgressContext`、父子块/改写/citations、R1/R6、`safe-markdown`、资产脚本 | tsc ×2 / 34 tests / eslint / vite build 445ms；gzip 84.47KB；Prettier 通过 |
| 环境 | Node 20 → 26.14.0 LTS（`.node-version`）；jsdom 26 → 31 | `install --frozen-lockfile` / `tsc` / `build` / `test` 全绿 |
| 文档 | 01 v1.4（54h，范围裁剪 + G1–G9 + S1–S7）；02 v1.3（26 任务）；idx 迭代手册与成本口径；本状态板 + AGENTS.md + 术语表 | 结构校验：代码块全闭合、表格 0 错位 |
| P6 · Node 下限 | `engines` 由 `>=26` 改为 `^22.22.2 \|\| ^24.15.0 \|\| >=26.0.0`（照抄 `jsdom@31` 的 engines）；README / AGENTS / 02 §0.1 三处同步 | `npx node@22`（22.23.5）下 vitest 10/10、tsc ×2、vite build 全绿；jsdom `require(ESM)` 实跑通过 |

## 3. 已知问题（已修闭环；P6 已修，见 §2）

| # | 问题 | 影响 | 修法 | 预估 |
|---|---|---|---|---|
| P1 | **R6 守卫误报**：已修；`replay/byok/server` 不再误判为 provider 分支 | provider 分支只拦 `proxy/openai-compat`，并保留正反样例 | 已修；34 tests 全绿 | 2026-12-08 |
| P2 | **路由冲突点**：已冻结为 6 个页面桩 + 静态 import | T17/T18/T20/T21/T22 可各自接管唯一页面文件 | 已修；`routes.tsx` 不再内联占位 | 2026-12-08 |
| P3 | **ui project include 漏根测试**：已补 `src/*.test.{ts,tsx}` | 根目录路由回归测试可被 Vitest 收集 | 已修 | 2026-12-08 |
| P4 | **路由回归测试**：已覆盖 6 条入口 | 使用 MemoryRouter 验证页面 heading | 已修；route test 6/6 | 2026-12-08 |
| P5 | **Egress 中文文案**：已改为语义 key `question/retrieved_context` | 中文文案留给表现层，领域层不持有文案 | 已修；egress test 5/5 | 2026-12-08 |
| P7 | **pnpm store 位置**：已通过 `.npmrc` 配为 `.tools/pnpm-store` | `.tools/` 已忽略；锁文件依赖可非交互重装 | 已修；依赖重装与 build/test 通过 | 2026-12-08 |

## 4. 契约缺口（2026-12-08 已修）

| # | 原缺口 | 修复与落点 |
|---|---|---|
| G1 | `VectorStorePort` 没有「重建图」语义 | 新增 `rebuild()` + `IndexSnapshotPort`；T08/T12 实现，T14 验收 |
| G3 | 两套 timing 不嵌套 | 新增 `RetrieveTiming` / `MessageTiming`；`Message.timing.retrieve` 直接复用四段对象 |
| G4 | `ParserPort.parse(file: File)` 把 DOM 类型写进 L3 | 改为 `ParserInput { name, mime, data: ArrayBuffer }`；File → ArrayBuffer 留在 L1/L4 |
| G5 | `AnswerMode` ↔ `LLMProfile.kind` 无映射 | 新增 `domain/answer/mode.ts`：`profileKindForMode` / `isProfileCompatibleWithMode` + 5 个单测 |
| G6 | 代码契约残留 rerank | 删除 `RetrieveOptions.rerank`、`RetrieveResult.timing.rerank`、`RecallDetail.rerankScore`、`ScoredChunk.source:'rerank'`、`EvalConfig.retrieval.rerank` |
| G7 | 模型/seed 资产没有构建获取步骤 | 新增 `scripts/prepare-assets.ts`、`pnpm assets` / `assets:check`，deploy 在 build 前执行；seed 由 T23 生成。**本地网络不可达，实际下载未实跑** |
| G8 | egress 漏多轮 history，确认规则漏 replay→byok | 新增 `EgressContext` / `retention` / `egressTransitionNeedsConfirmation`；T20 验收覆盖所有出网切换 |
| G9 | 会话/设置/评测持久化契约缺失 | 新增 `Conversation`、`Message.conversationId`、`ConversationRepo` / `SettingsRepo` / `EvalRunRepo` / `OriginalFileRepo`；T08 实现 |

### 4.1 设计评审补充（2026-12-08）

| # | 项 | 修复 |
|---|---|---|
| S1 | 父子块只有 `parentId`，没有展开 | `Chunk.isParent`、`ContextBlock.retrievedChunkId`、`ChunkSource.getParents`；T02/T06/T15 |
| S2 | 多轮指代改写无端口 | `QueryRewriterPort`；T15 注入并记录 `MessageTiming.rewrite` |
| S3 | Replay `citations` 事件无法穿过 `LLMEvent` | `LLMEvent.citations` + `LLMCitationRef`；T13/T15 校验后生成 `Citation` |
| S4 | settings 的检索/生成参数无法进 ask | `createAskQuestion` 接收 `retrieval` / `generation`；`buildMessages` 接收 `generation` |
| S5 | R1/R6 守卫有盲区，无 composition root | R1 扫 L1→infra；R6 扫 infra；新增 `src/app/container.ts` 类型契约 |
| S6 | `marked` 渲染无 XSS 防线 | `components/chat/safe-markdown.ts`：HTML 转义、链接白名单、图片只 alt；5 个单测 |
| S7 | 头尾组装规则自相矛盾 | 01 §7.2 / T06 改为“最强 2 头、次强 2 尾；超预算只丢中间” |

## 5. 环境事实（换机器必读）

- **corepack 0.28.1 已坏**（`Cannot find matching keyid`），不要用 `corepack enable`；pnpm 走 `.tools/` 本地安装。
- pnpm store 在仓库内（`.pnpm-store/`，已忽略），换机器重新生成即可。
- `/opt/homebrew/bin/node` 是指向 `~/.local/opt/node/bin/node` 的软链——**`brew upgrade node` 会覆盖它**，届时按 `.node-version` 重装。
- **验证 Node 版本用 `npx node@<major>`**（1 分钟、零系统改动），不要为此装第二份 Node。brew 已是 7.0.19，但只读命令需 `HOMEBREW_NO_BOOTSNAP=1`（沙箱禁写 `~/Library/Caches/Homebrew`）；其 Cellar 为空，装 `node@22` 要连带 11 个运行时依赖且该 formula 已 deprecated（EOL 2027-04）。**2026-12-07 决定不装**。
- 真实浏览器验证用系统 Chrome：Playwright `channel: 'chrome'`，不下载额外浏览器。

## 6. 验证命令

```bash
PNPM=./.tools/node_modules/.bin/pnpm
$PNPM test && $PNPM build && $PNPM lint && $PNPM format:check
```
