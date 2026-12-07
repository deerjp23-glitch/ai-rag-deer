---
id: doc-handoff
title: 任务交接记录
status: history
updated: 2026-12-07
tags: [history, handoff]
note: 只 append；这不是现状，现状见 status.md
---

# 任务交接记录

> 只 append，不改旧条目。模板见 `02-任务拆分与目录结构.md` §5。
> 每个任务窗口收尾时把自己的条目贴在文件末尾，并在标题里写明任务号与时间。

## T00 · 仓库脚手架 — 2026-12-07 15:45

- 状态：完成
- 改动文件：`package.json`、`pnpm-lock.yaml`、`vite.config.ts`、`tsconfig.json`、`tsconfig.node.json`、`index.html`、`tailwind.config.ts`、`postcss.config.js`、`eslint.config.js`、`.prettierrc.json`、`.prettierignore`、`playwright.config.ts`、`.github/workflows/deploy.yml`、`.gitignore`、`README.md`、`public/favicon.svg`、`src/main.tsx`、`src/routes.tsx`、`src/styles/globals.css`、`src/vite-env.d.ts`
- 验收输出：
  - `$PNPM build` → `built in 785ms`；首屏 JS `265.45 kB / gzip 84.52 kB`（预算 250KB gz），CSS `7.92 kB`
  - `$PNPM exec tsc --noEmit`（及其 `typecheck` 双 tsconfig 版）干净；`$PNPM lint`、`$PNPM format:check` 干净
  - Playwright（`channel: 'chrome'`）实测：`#/`、`#/app`、`#/library`、`#/benchmark`、`#/settings`、`#/about` 六条直达，深链刷新正常，客户端跳转无整页刷新，console 无错误
- 与 §2 签名的偏差：无（T00 不新增契约符号）
- 遗留 / 下一步：
  - 六条路由当前是 `routes.tsx` 内联占位；页面任务（T17/T18/T20/T21/T22）交付后，由编排窗口把 `element` 换成页面组件，**路径与顺序不要改**
  - `src/styles/globals.css` 只含 Tailwind 指令 + 最小基础样式，语义色 token 由 T16 在此扩展
  - 依赖清单外补装：`tsx`（T23 的 `scripts/seed.ts` 需要）、`@types/node`（vite/playwright 配置）、`@eslint/js`（ESLint 9 flat config）——已在 T00 一次性锁进 lockfile
  - 本机 pnpm 只存在于 `.tools/`，不在 PATH：脚本内**不要**嵌套调用 `pnpm`（`build` 直接调 `tsc`/`vite`；`playwright.config.ts` 的 webServer 用 `npm run dev`）
  - `.pnpm-store/` 是 pnpm 在本项目落下的本地 store（约 572MB），已 git/prettier/eslint 三处忽略
- 给编排窗口的一句话：可以合并

## T01 · 契约层 — 2026-12-07 15:44

- 状态：完成
- 改动文件：`src/domain/types.ts`、`src/domain/ports.ts`、`src/domain/answer/egress.ts`、`src/domain/answer/egress.test.ts`、`src/domain/layering.test.ts`、`vitest.config.ts`、`vitest.setup.ts`、`package.json`/`pnpm-lock.yaml`（jsdom 31 → 26）、`02-任务拆分与目录结构.md` §2.1（补记支撑类型）
- 验收输出：
  - `$PNPM test` → `Test Files 2 passed (2) · Tests 10 passed (10)`（domain project）
  - 守卫自查：`src/domain/__guard_probe.ts` 写 `document.title` → R2 变红并定位 `__guard_probe.ts:1`；`src/components/__guard_probe.ts` 写 `kind === 'proxy'` → R6 变红；删除后双绿
  - ui project 冒烟（临时用例，未提交）：jsdom + `@testing-library/jest-dom` + React 19 `render` 通过
  - `$PNPM typecheck`、`$PNPM lint`、`$PNPM format:check` 干净；`$PNPM build` 通过
- 与 §2 签名的偏差：
  - 为让端口可编译，补了 `ParsedBlock`/`ParsedDoc`/`ChatMsg`/`ChatRequest`/`LLMEvent`/`RetrieveOptions`/`RetrieveResult`（均为 01 已定义的类型），并明确 01 未给形状的 `SecretPort`（同步 `get/set/remove`）—— 已写回 02 §2.1，未新增领域能力
- 遗留 / 下一步：
  - T20 直接渲染 `describeEgress().items` 的中文文案：`问题文本`、`检索片段（约 3000 token）`；byok 与 server 出网内容一致，差别只在转发路径
  - R6 扫描的是 `src/{pages,components,usecases,stores}`，这些目录当前未建立 → 空集通过，T16/T17 起自动生效
  - `jsdom@31` 在 Node 20 下触发 `ERR_REQUIRE_ESM`（`html-encoding-sniffer → @exodus/bytes`），已锁 `jsdom ^26.1.0`
  - `layering.test.ts` 用 `import.meta.glob('/src/**/*.{ts,tsx}', { query: '?raw' })` + TypeScript AST，后续新任务无需改守卫
- 给编排窗口的一句话：可以合并

## 环境升级 · Node 26 LTS + 解除 jsdom 锁定 — 2026-12-07 16:50

- 状态：完成
- 背景：T01 为绕开 jsdom 31 在 Node 20 的 `ERR_REQUIRE_ESM` 临时锁了 jsdom 26；根因是 Node 20 不支持同步 `require(ESM)`（Node 22.12+ 才支持），与 jsdom 本身无关。**T01 交接单里「锁 jsdom ^26.1.0」的说明自本条起失效。**
- 改动：
  - Node v20.14.0 → **v26.14.0 LTS (Lithium)**：新增 `.node-version`，`engines.node` → `>=26.0.0`，CI `node-version: 26`
  - 本机安装：官方 tarball 经 SHASUMS256 校验后解压到 `~/.local/opt/node-v26.14.0-darwin-arm64`，软链 `/opt/homebrew/bin/{node,npm,npx}`（系统 `/usr/local` 为 root 所有、sudo 与 Homebrew 均不可用）；换机器按 `.node-version` 安装即可
  - `jsdom` 26.1.0 → **31.0.1**；`@types/node` 22 → **26**
  - README「快速开始」与 02 §0.1 工具链表同步
- 验收输出：
  - `node -v` → `v26.14.0`；`which node` → `/opt/homebrew/bin/node`
  - `$PNPM install --frozen-lockfile`、`$PNPM exec tsc --noEmit`、`$PNPM build`、`$PNPM test` 全绿
  - ui project 用临时用例验证 jsdom 31 + jest-dom + React 19（Node 26 下通过，用例已删）
- 与 §2 签名的偏差：无
- 遗留 / 下一步：
  - 本机已开着的旧终端需要 `hash -r` 或重开才能拿到 Node 26；CI 首次跑 Node 26 时观察 `pnpm/action-setup` 缓存
  - 旧 `.tools/node*` 副本已删除，避免与系统 Node 重复占用
- 给编排窗口的一句话：可以合并

## 编排 · 接手层与三处修正 — 2026-12-07 19:45

- 状态：完成（并入上一窗口未提交的两个新文档）
- 背景：仓库从 3 万 token 往 10 万 token 走，没有"入口文件"，换 AI 只能从 01 第一行读起；且上一窗口新增的两篇口径文档有 1 处事实错误、3 条验收没回填任务卡。
- 改动：
  - 新增 `AGENTS.md`（根目录）：权威顺序、开工必知 5 条、命令、R1/R2/R5/R6 红线、文档纪律
  - 新增 `docs/status.md`：覆盖式现状板（里程碑、已知问题 P1–P7、契约缺口 G1–G5、环境事实）
  - 新增 `docs/glossary.md`：25 条术语，一条一句
  - 5 份 md 加 YAML front matter（`id/title/status/updated/tags/authority`），`status: active|history` 供后续检索过滤
  - 修正 `docs/索引成本口径.md`：「1 万 chunk ≤ 90s（本项目实测口径）」→「目标口径，M2 验收项，尚未实测」
  - 回填 02 §3 三条验收：T15 重导单篇只 embed 本篇；T19 空态写三条重建触发条件；T23 幂等改为「ID 集合一致 + top10 结果集一致」
  - 修正 `docs/索引成本口径.md` §7 标题（「不新增任务」与「改了三条验收」不能同时成立）
  - README「文档」表补 AGENTS / status / glossary 三行
- 验收输出：
  - `$PNPM format:check` 干净（新增文件与改过的表格均通过 Prettier）
  - 结构校验：全部 md 代码块成对闭合、表格列数 0 错位
  - `$PNPM test` / `$PNPM build` 未受影响（本轮未动代码）
- 与 §2 签名的偏差：无（未动 `src/`）
- 遗留 / 下一步：
  - **P1–P7 均未修**，逐条在 `docs/status.md` §3，按优先级在 T02 开工前处理 P1–P4
  - ADR 拆分（01 §5.4 的 8 条 → `docs/adr/`）**暂缓**：会改动 01 结构，等 01 下次有实质修订时一起做
  - 02 §3 的 T15/T19/T23 行因补验收变长，Prettier 重新对齐过，行号会漂移；引用任务请用任务号不要用行号
- 给编排窗口的一句话：可以合并

## 编排 · 修 P6（Node 下限） — 2026-12-07 20:00

- 状态：完成
- 背景：`engines.node` 写成 `>=26.0.0`，实际下限被 `jsdom@31` 决定。上一轮我推断"下限是 22.12（require(ESM)）"**也是错的**——`jsdom@31` 自己的 engines 是 `^22.22.2 || ^24.15.0 || >=26.0.0`。
- 验证方法（不装第二份 Node、不碰系统目录）：`npx --yes node@22`（22.23.5）直接跑现有产物
- 验收输出（22.23.5 实测）：
  - `vitest run` → 10 tests 全绿
  - `tsc -p tsconfig.json --noEmit` / `tsc -p tsconfig.node.json --noEmit` → 干净
  - `vite build` → 731ms，产物与 Node 26 一致（265.45 kB / gzip 84.52 kB）
  - `require('jsdom')` + 构造 JSDOM → 通过（Node 20 上会 `ERR_REQUIRE_ESM`）
- 改动：
  - `package.json` `engines.node` → `^22.22.2 || ^24.15.0 || >=26.0.0`（照抄 jsdom，避免再猜）
  - README / AGENTS.md / 02 §0.1 三处同步；`.node-version` 仍锁 `26.14.0`（推荐版本不变，只是不再强制）
  - `docs/status.md`：P6 移出「未修」，记进「已交付」
- 与 §2 签名的偏差：无
- 遗留 / 下一步：
  - Node 下限于 `package.json` 的 `engines` 与三份文档并存（4 处），存在漂移风险；下次改 Node 版本时**先看 jsdom 的 engines，再单向同步到这 4 处**
  - `brew` 未参与：本机 Homebrew 3.6.11（2022 年）、`homebrew-core` 无 git repo，装新 formula 大概率失败；且 `/opt/homebrew` 在沙箱外需提权。**验证 Node 版本请继续用 `npx node@<major>`**
- 给编排窗口的一句话：可以合并

## 编排 · brew 复查（结论：不装） — 2026-12-07 21:25

- 状态：完成（决定不执行安装）
- 背景：用户升级了 Homebrew（现 7.0.19），要求复查「brew 能否装 Node 解决 P6」。
- 复查结果（修正前一条交接单里已过时的描述）：
  - brew 7.0.19 可运行，但直接调用会挂 `Errno::EPERM - ~/Library/Caches/Homebrew/bootsnap`（沙箱禁写 workspace 外）；加 `HOMEBREW_NO_BOOTSNAP=1` 后**只读命令**（`brew info` / `brew search`）正常
  - `node@22` = 22.23.5，**keg-only 且已 deprecated**（EOL 2027-04-30）；`node@24` = 24.23.0 keg-only；主 formula `node` = 26.14.0（非 keg-only，与 `.node-version` 同版本）
  - 本机 Cellar 为空（0 个 formula），装任一 node 需从零拉 11 个运行时依赖（含 build deps 24 个），约 150–250MB
  - 安装需要一次全盘权限（写 `/opt/homebrew/Cellar`）
- 决定：**不装**。P6 的结论（下限由 `jsdom@31` 的 engines 决定）已用 `npx node@22` 在 22.23.5 上实测确认，安装第二份 Node 不带来新信息。
- 已同步：`docs/status.md` §5「环境事实」写明「验证 Node 版本用 `npx node@<major>`，不要装第二份」，并记下 brew 的 bootsnap/Cellar/deprecated 三项事实。
- 遗留 / 下一步：若将来真需要 brew 托管的 Node，正确顺序是「先删 `/opt/homebrew/bin/{node,npm,npx}` 三个手搓软链 → `brew install node`（26.14.0）」，而不是装 node@22。
- 给编排窗口的一句话：可以合并
