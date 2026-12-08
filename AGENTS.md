# AGENTS.md

> 给任何接手这个仓库的 AI / 人：**先读这一页，再读别的。** 目标是最多 3 个文件就能开始干活。

---

## 1. 这是什么

LocalMind：把文档拖进浏览器，本地解析、本地向量化、本地混合检索、本地问答的**零后端 RAG**。纯静态 SPA，没有我方服务器。当前正在按任务卡逐片实现。

## 2. 权威顺序（冲突时，以靠上的为准）

| 顺位 | 文件                                                                                               | 它说了算的                                                                                                  |
| ---- | -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| 1    | [`01-项目A-LocalMind-零后端AI知识库.md`](./01-项目A-LocalMind-零后端AI知识库.md)                   | 设计契约：数据模型、端口、ADR、验收指标。改它要说明理由                                                     |
| 2    | [`02-任务拆分与目录结构.md`](./02-任务拆分与目录结构.md)                                           | 执行契约：目录归属、**导出签名**、任务卡与验收。代码必须对齐 §2                                             |
| 3    | [`docs/status.md`](./docs/status.md)                                                               | **唯一描述"现状"的文件**：做到哪、有什么坑、下一步                                                          |
| 4    | [`docs/rag-迭代手册.md`](./docs/rag-迭代手册.md)、[`docs/索引成本口径.md`](./docs/索引成本口径.md) | 决策与对外口径（面试弹药），不产生代码                                                                      |
| 5    | [`docs/task-handoff.md`](./docs/task-handoff.md)                                                   | **只 append 的历史，不是现状**。里面有已作废的结论（如「锁 jsdom 26」已被同文件后一条作废），不要当事实引用 |
| —    | [`docs/glossary.md`](./docs/glossary.md)                                                           | 术语表，遇到不认识的词先查这里                                                                              |

## 3. 开工前必须知道的 5 条

1. **任务号是唯一入口**：T00–T25，每张卡在 02 §3。先确认自己的任务号，只读自己那一行 + §2 签名，不要通读 01。
2. **文件独占**：02 §1 每个路径都标了 owner。别人的文件不要改——写进交接单，交回编排窗口。
3. **契约只读**：`src/domain/types.ts`、`src/domain/ports.ts`、`package.json`、`vitest.config.ts`、`pnpm-lock.yaml`。
4. **依赖只在 T00 装过**；后续任务不许动 `package.json`。需要新依赖 → 回编排窗口。
5. **02 §2 没写的导出不许新增**；写了但实现不了，回来改 §2，不要就地发明。

## 4. 命令

```bash
# 一次性：pnpm 走项目内安装（corepack 在本机坏了，不要用）
NPM_CONFIG_CACHE=/tmp/npmcache npm i --prefix ./.tools pnpm@10.7.0 --no-audit --no-fund
PNPM=./.tools/node_modules/.bin/pnpm

$PNPM assets       # 下载同源 embedding 模型；seed 由 T23 生成
$PNPM test          # domain(node) + ui(jsdom) 双 project，约 1 秒
$PNPM build         # tsc ×2 + vite build，约 1 秒
$PNPM lint          # eslint 9 flat
$PNPM format:check  # prettier
```

Node 由 `.node-version` 锁定（26.14.0）。**真正的下限由 `jsdom@31` 决定**：`^22.22.2 || ^24.15.0 || >=26.0.0`（实测 22.23.5 全绿）。Node 20 与 22.22.1 及以下会被挡。

## 5. 红线（有测试守着的）

| 规则 | 内容                                                                   | 守卫                                                |
| ---- | ---------------------------------------------------------------------- | --------------------------------------------------- |
| R1   | L1 表现层不得直接 import L4 infra                                      | 人工 review                                         |
| R2   | `src/domain/**` 不得出现 `window` / `document` / `React` / `indexedDB` | [`layering.test.ts`](./src/domain/layering.test.ts) |
| R5   | 任何 L3 模块必须能在 `vitest --environment=node` 下跑                  | 同上                                                |
| R6   | `src/{pages,components,usecases,stores}` 不得按 provider 分支          | 同上（**当前有已知误报，见 status.md**）            |

## 6. 当前进展

M0 完成（T00 脚手架、T01 契约层）→ **下一步 M0.5 MD/TXT MVP（T02 → T09 → T18-MVP）**。以 [`docs/status.md`](./docs/status.md) 为准。

v1 范围裁剪：不做 rerank、离线刷新、BFF 缓存/审计，只在 UI 保留 disabled 入口；见 [`docs/status.md`](./docs/status.md) §1.1。

## 7. 写文档的 3 条纪律

1. **一个事实只有一个家**，其余地方引用不抄。数值（1 万 chunk、3 万 chunk 上限等）只住在 01。
2. **引用带标题**：「见 §8.3 生成端三形态」，不写裸 §号——否则切块检索后这句话什么都不是。
3. **作废用覆盖，不用追加**：改 `docs/status.md`；`task-handoff.md` 只记历史。
