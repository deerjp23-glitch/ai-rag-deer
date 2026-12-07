# LocalMind

零后端、本地优先的 AI 知识库：文档解析、混合检索（BM25 ‖ 向量）、流式问答与评测全部跑在浏览器里，
静态托管即可，无 key 也能用 Replay 模式完整演示。

> **当前状态：M0 骨架**。6 条路由为占位页，领域算法与界面按
> [`02-任务拆分与目录结构.md`](./02-任务拆分与目录结构.md) 的任务卡推进。
> 本 README 由 T00 起草，T25 定稿。

## 快速开始

推荐 **Node 26 LTS**：`.node-version` 锁定 `26.14.0`（用 nvm / fnm 自动切换，或从 nodejs.org 安装）。

下限不是 26：`jsdom@31` 自己声明 `engines: ^22.22.2 || ^24.15.0 || >=26.0.0`，所以 Node 22.22.2+ 与 24.15+ 也能用（**实测 22.23.5** 下 `test` / `build` 全绿）。Node 20、以及 22.22.1 及以下会被 jsdom 挡掉。

本机 `corepack` 不可用（`Cannot find matching keyid`），pnpm 走项目内本地安装，不动全局：

```bash
NPM_CONFIG_CACHE=/tmp/npmcache npm i --prefix ./.tools pnpm@10.7.0 --no-audit --no-fund

PNPM=./.tools/node_modules/.bin/pnpm
$PNPM install
$PNPM dev          # http://127.0.0.1:5173/#/
```

pnpm 版本锁定在 `package.json` 的 `packageManager` 字段（10.7.0）。

## 常用脚本

| 命令              | 说明                                                                                         |
| ----------------- | -------------------------------------------------------------------------------------------- |
| `$PNPM dev`       | 开发服务器（HashRouter，`#/`、`#/app`、`#/library`、`#/benchmark`、`#/settings`、`#/about`） |
| `$PNPM build`     | 类型检查 + 产物构建到 `dist/`                                                                |
| `$PNPM typecheck` | `tsc --noEmit`（应用 + 构建脚本两份 tsconfig）                                               |
| `$PNPM test`      | Vitest：`domain`（node）与 `ui`（jsdom）双 project                                           |
| `$PNPM lint`      | ESLint 9 flat config                                                                         |
| `$PNPM format`    | Prettier 写入                                                                                |
| `$PNPM e2e`       | Playwright（`channel: 'chrome'`，用例在 `tests/e2e/`，T24 交付）                             |

## 目录

```
src/
├─ pages/ components/     # L1 表现层（T16–T22）
├─ usecases/              # L2 应用层（T15）
├─ domain/                # L3 纯 TS：零 React / 零 DOM / 零 indexedDB（T01–T07、T14）
├─ infra/                 # L4 适配器：Worker / WebGPU / IDB / fetch（T08–T13）
├─ stores/                # zustand
├─ routes.tsx main.tsx    # HashRouter 6 路由
└─ styles/globals.css
```

分层与导出签名以 `02-任务拆分与目录结构.md` §1/§2 为准；`domain/` 的 DOM 禁令由
`src/domain/layering.test.ts` 守卫。

## 文档

| 文件                                                                             | 内容                                                                                   |
| -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| [`AGENTS.md`](./AGENTS.md)                                                       | **接手入口**：权威顺序、开工必知、命令、红线、文档纪律                                 |
| [`docs/status.md`](./docs/status.md)                                             | **现状**：做到哪、已知问题（P1–P7）、契约缺口（G1–G5）、下一步                         |
| [`01-项目A-LocalMind-零后端AI知识库.md`](./01-项目A-LocalMind-零后端AI知识库.md) | 设计文档：目标、页面、分层、数据模型、接口契约、验收标准                               |
| [`02-任务拆分与目录结构.md`](./02-任务拆分与目录结构.md)                         | 任务卡（T00–T25）、文件独占表、并行规则、交接单模板                                    |
| [`docs/rag-迭代手册.md`](./docs/rag-迭代手册.md)                                 | 决策手册：老项目首次上索引的落地路径、选型与模型选择、badcase 归因、影子索引与评测纪律 |
| [`docs/索引成本口径.md`](./docs/索引成本口径.md)                                 | 成本口径：索引「首次 / 边际 / 全量重建」三段式报价、触发条件、高频追问应答             |
| [`docs/glossary.md`](./docs/glossary.md)                                         | 术语表：RRF、父块、egress、BYOK、影子索引等，一条一句                                  |
| [`docs/task-handoff.md`](./docs/task-handoff.md)                                 | 任务交接记录（只 append，**不是现状**）                                                |

## 部署

GitHub Pages（见 `.github/workflows/deploy.yml`）：

- 路由用 **HashRouter**，因此不需要 `dist/404.html` 兜底，深链刷新天然可用。
- `vite.config.ts` 读 `BASE_PATH`，Pages 子路径构建为 `BASE_PATH=/<repo>/ pnpm build`。
- `index.html` 建议 no-cache，`assets/*` 长缓存；模型文件放 `public/models/`（同源，避免 CORS）。

## 协作约定

- 分支 `task/T##-slug`，一个任务一个提交，合并前 `pnpm test && pnpm build` 双绿。
- 依赖只在 T00 一次性装齐并写入 `pnpm-lock.yaml`；后续任务不改 `package.json`。
- `domain/types.ts`、`domain/ports.ts`、`vitest.config.ts` 是共享契约，变更需回编排窗口。

## 许可与贡献

- 代码以 [MIT](./LICENSE) 许可发布。
- 发现安全问题请**不要开公开 issue**，走 [SECURITY.md](./SECURITY.md)（私有漏洞报告）。
- 想提 PR：先读 [CONTRIBUTING.md](./CONTRIBUTING.md)，入口是 [AGENTS.md](./AGENTS.md)。
