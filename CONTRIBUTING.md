# 贡献指南

这是一个**个人作品集项目**，按任务卡（T00–T25）逐片实现。欢迎提 issue，也欢迎小而聚焦的 PR；不接受整体重构。

## 先读这三份

| 顺序 | 文件                                                     | 为什么                                         |
| ---- | -------------------------------------------------------- | ---------------------------------------------- |
| 1    | [`AGENTS.md`](./AGENTS.md)                               | 接手入口：权威顺序、开工必知、命令、红线       |
| 2    | [`docs/status.md`](./docs/status.md)                     | 唯一描述"现状"的文件：做到哪、有什么坑、下一步 |
| 3    | [`02-任务拆分与目录结构.md`](./02-任务拆分与目录结构.md) | 任务卡与导出签名；代码必须对齐 §2              |

> 只想跑起来看看，读 [`README.md`](./README.md) 的「快速开始」就够，不必读上面三份。

## 提 issue

- **Bug**：用 [Bug 报告模板](./.github/ISSUE_TEMPLATE/bug_report.yml)，附浏览器版本与生成端模式（replay / byok / server）。
- **安全问题**：**不要开公开 issue**，走 [`SECURITY.md`](./SECURITY.md)。
- **功能建议**：先开 issue 说明场景，不要直接写代码——本项目有明确的能力边界（见 `01` 的非目标一节）。

## 提 PR 的硬性要求

1. **一个 PR 只做一件事**，并且能对应到某张任务卡或某个 issue。
2. **不许新增 `02` §2 之外的导出**。写了但实现不了 → 回 issue 讨论改契约，不要就地发明。
3. **不许改别人独占的文件**（路径 owner 见 `02` §1）。需要改 → 在 PR 里说明理由。
4. **不许新增依赖**。依赖在 T00 一次性装齐并锁进 `pnpm-lock.yaml`；确实需要 → 先开 issue。
5. **不许削弱守卫**：`src/domain/layering.test.ts`（R2/R5/R6）的规则只能加严，不能放宽或加 `eslint-disable` 绕过。

## 提交前必过

```bash
PNPM=./.tools/node_modules/.bin/pnpm
$PNPM test && $PNPM build && $PNPM lint && $PNPM format:check
```

四条全绿才提 PR。CI 也会跑这四步。

## 提交信息

沿用仓库既有风格：`类型(范围): 说明`。

```
feat(T02): 递归切分与父子块
fix(layering): 放行 AnswerMode.kind，只拦 LLMProfile.kind
docs(status): 记录 T02 验收输出
```

## 许可

提交代码即表示同意以 [`MIT`](./LICENSE) 许可发布。
