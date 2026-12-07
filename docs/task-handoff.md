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
