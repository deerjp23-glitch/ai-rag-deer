# LocalMind

![deploy](https://github.com/deerjp23-glitch/ai-rag-deer/actions/workflows/deploy.yml/badge.svg)

零后端、本地优先的 AI 知识库：文档解析、切分、向量化、混合检索（BM25 ‖ 向量）与流式问答全部在浏览器内完成。纯静态部署，没有服务器；不填 API key 也能用 Replay 模式跑完整演示。

> **状态：M0（骨架）**——六条路由为占位页，解析、索引、检索、问答均未实现。
> 进度与已知问题见 [`docs/status.md`](./docs/status.md)，任务划分见 [`02-任务拆分与目录结构.md`](./02-任务拆分与目录结构.md)。
>
> 在线演示：<https://deerjp23-glitch.github.io/ai-rag-deer/>
>
> v1 范围裁剪：不实现 rerank、离线刷新、BFF 缓存/审计，只在 UI 保留 disabled 入口；见 [`docs/status.md`](./docs/status.md) §1.1。

## 快速开始

需要 Node 22.22.2+ / 24.15+ / 26+，推荐 26 LTS（`.node-version` 锁定 26.14.0）。下限由 `jsdom@31` 的 `engines` 决定，细节见 [`docs/status.md`](./docs/status.md) §5。

```bash
pnpm install
pnpm dev      # http://127.0.0.1:5173/#/
```

pnpm 版本由 `package.json` 的 `packageManager` 字段锁定为 10.7.0。若本机 `corepack` 不可用，见 [`AGENTS.md`](./AGENTS.md) §4 的绕行方式。

## 脚本

| 命令             | 说明                                                             |
| ---------------- | ---------------------------------------------------------------- |
| `pnpm dev`       | 开发服务器，六条 HashRouter 路由                                 |
| `pnpm assets`    | 下载同源 embedding 模型到 `public/models/`；seed 快照由 T23 生成 |
| `pnpm build`     | 类型检查 + 构建到 `dist/`                                        |
| `pnpm test`      | Vitest 双 project：`domain`（node）与 `ui`（jsdom）              |
| `pnpm typecheck` | `tsc --noEmit`，应用与构建脚本两份 tsconfig                      |
| `pnpm lint`      | ESLint 9 flat config                                             |
| `pnpm format`    | Prettier 写入                                                    |
| `pnpm e2e`       | Playwright，`channel: 'chrome'`，用例在 `tests/e2e/`（待交付）   |

## 项目结构

```
src/
├─ pages/ components/     # 表现层
├─ usecases/              # 应用层：导入、提问、重建、跑分
├─ domain/                # 领域层：纯 TS，零 React / 零 DOM / 零 indexedDB
├─ infra/                 # 适配器：Worker / WebGPU / IndexedDB / fetch
├─ stores/                # zustand
└─ routes.tsx main.tsx    # HashRouter
```

层间依赖规则见设计文档 §4.2；`domain/` 的 DOM 禁令由 [`src/domain/layering.test.ts`](./src/domain/layering.test.ts) 守卫。

## 文档

| 文件                                                                             | 内容                                               |
| -------------------------------------------------------------------------------- | -------------------------------------------------- |
| [`AGENTS.md`](./AGENTS.md)                                                       | 接手入口：权威顺序、必知约定、命令、红线           |
| [`docs/status.md`](./docs/status.md)                                             | 当前进度、已知问题、契约缺口、下一步               |
| [`01-项目A-LocalMind-零后端AI知识库.md`](./01-项目A-LocalMind-零后端AI知识库.md) | 设计文档：目标、页面、数据模型、接口契约、验收标准 |
| [`02-任务拆分与目录结构.md`](./02-任务拆分与目录结构.md)                         | 任务卡、导出签名、文件归属、并行规则               |
| [`docs/rag-迭代手册.md`](./docs/rag-迭代手册.md)                                 | 索引与迭代的决策手册：落地路径、选型、badcase 归因 |
| [`docs/索引成本口径.md`](./docs/索引成本口径.md)                                 | 索引成本口径：首次 / 边际 / 全量重建三段式报价     |
| [`docs/glossary.md`](./docs/glossary.md)                                         | 术语表：RRF、父块、egress、BYOK、影子索引          |
| [`docs/task-handoff.md`](./docs/task-handoff.md)                                 | 历史交接记录（只 append，不是现状）                |

## 部署

推送到 `main` 触发 [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml)，构建后发布 `dist/` 到 GitHub Pages。首次部署前需在该仓库 `Settings → Pages` 把 Source 设为 **GitHub Actions**。

- 路由用 HashRouter，无需 `404.html` 兜底，深链刷新天然可用。
- 子路径由 `vite.config.ts` 的 `BASE_PATH` 注入，CI 里取 `github.event.repository.name`，改名无需改配置。
- 模型文件放 `public/models/`，与页面同源，避免 CORS。

## 许可与贡献

代码以 [MIT](./LICENSE) 许可发布。贡献流程与硬性要求见 [`CONTRIBUTING.md`](./CONTRIBUTING.md)；安全问题请走 [`SECURITY.md`](./SECURITY.md)，不要开公开 issue。
