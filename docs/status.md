---
id: doc-status
title: 项目状态板
status: active
updated: 2026-12-07
tags: [status, entry]
---

# 项目状态板

> **这是唯一描述"现状"的文件。** 覆盖式更新，不追加。
> 历史决策去 [`task-handoff.md`](./task-handoff.md)（只 append，**不是现状**）；契约去 [`01`](../01-项目A-LocalMind-零后端AI知识库.md)、[`02`](../02-任务拆分与目录结构.md)。

最后更新：2026-12-07 19:40

## 1. 现在在哪

| 项 | 状态 |
|---|---|
| 里程碑 | **M0 完成**（T00 脚手架、T01 契约层），M1 未开工 |
| 可运行 | `$PNPM dev` → 6 条 hash 路由占位页；`$PNPM build` / `test` / `lint` 全绿 |
| 下一步 | **T02 清洗 + 切分**（领域层第一个任务，阻塞 T09/T10/T14） |
| 关键路径 | T00 → T01 → **T02** → T10 → T15 → T17 → T19 → T24 |

## 2. 已交付

| 任务 | 交付 | 验收证据 |
|---|---|---|
| T00 | Vite6 + React19 + TS strict + Tailwind3.4 + HashRouter 6 路由 + CI + Playwright 配置 | build 760ms；main JS 265KB / gzip 84.5KB；真实 Chrome 六路由直达、深链刷新正常、console 0 错误 |
| T01 | `types.ts` / `ports.ts` / `egress.ts` + 双 project vitest + R2/R6 AST 守卫 | 10 tests 全绿；守卫正控制可抓 `globalThis.window`；ui project jsdom+React19 冒烟通过 |
| 环境 | Node 20 → 26.14.0 LTS（`.node-version`）；jsdom 26 → 31 | `install --frozen-lockfile` / `tsc` / `build` / `test` 全绿 |
| 文档 | 01 v1.1（54h，`BrowserRouter`→`HashRouter` 定案）；02 v1.0（26 任务）；idx 迭代手册与成本口径；本状态板 + AGENTS.md + 术语表 | 结构校验：代码块全闭合、表格 0 错位 |
| P6 · Node 下限 | `engines` 由 `>=26` 改为 `^22.22.2 \|\| ^24.15.0 \|\| >=26.0.0`（照抄 `jsdom@31` 的 engines）；README / AGENTS / 02 §0.1 三处同步 | `npx node@22`（22.23.5）下 vitest 10/10、tsc ×2、vite build 全绿；jsdom `require(ESM)` 实跑通过 |

## 3. 已知问题（未修，按优先级；P6 已修，见 §2）

| # | 问题 | 影响 | 修法 | 预估 |
|---|---|---|---|---|
| P1 | **R6 守卫误报**：`mode.kind === 'replay'` 被判成 provider 分支 | T17/T20 写不下去，或被迫加 disable 注释 | 拆开 `AnswerMode.kind`（放行）与 `LLMProfile.kind`（拦截） | ~20 min |
| P2 | **`routes.tsx` 是 5 路冲突点**：6 个页面目前内联占位 | T17/T18/T20/T21/T22 要改同一个 T00 独占文件 | 建 6 个 `pages/*/index.tsx` 桩，routes 静态 import，之后冻结 | ~10 min |
| P3 | **ui project 的 include 漏 `src/*.test.tsx`** | 放根下的测试静默不执行（已实测：`src/routes.test.tsx` 未被收集） | include 补 `src/*.test.{ts,tsx}` | ~2 min |
| P4 | 6 条路由无回归测试 | 布局一改，路由挂了没人知道 | 加 `src/routes.test.tsx`（MemoryRouter） | ~12 min |
| P5 | `describeEgress` 把中文文案放进 L3 | 改文案要动领域层 + 测试 | 改为语义 key，文案归 T20 | ~25 min |
| P7 | `.pnpm-store` 586MB 落在仓库根 | `git clean -xdf` 会连带删除；备份拖走 586MB | 挪到 `.tools/pnpm-store`，需重装一次 | 20–30 min，**挂账到下次重装** |

## 4. 已知契约缺口（等对应任务开工时提变更，不提前补）

| # | 缺口 | 落点 |
|---|---|---|
| G1 | `VectorStorePort` 没有「重建图」语义（HNSW 建图是独立生命周期） | T12/T14 开工时 |
| G2 | `chunkerVersion` 只有字段、没有常量归属 | T02 导出 `CHUNKER_VERSION` |
| G3 | 两套 timing 不嵌套：`Message.timing.retrieve` vs `RetrieveResult.timing` 五段 | T06/T15 开工时定「retrieve = 五段之和」 |
| G4 | `ParserPort.parse(file: File)` 把 DOM 类型写进 L3 | T10 开工时 |
| G5 | `AnswerMode` ↔ `LLMProfile.kind` 无映射函数 | T13/T20 开工时 |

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
