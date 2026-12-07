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
