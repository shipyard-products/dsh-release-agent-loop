# `@ai-workspace-lab/dsh-release-agent-loop`

DeepSeek Harness（`dsh` / XWorkmate）独立可选的多端协同构建、自动化测试与发布编排插件。

专为 **AgentTeams** 打造，能够调度各类专业 Agent 协同完成 **macOS、iOS、Android、Windows、Linux** 五端构建、测试、三端应用商店合规审计及 Distribution 目录对账，并提供开箱即用的 **AgentTeams 场景模板目录**（`templates/`）。

## 核心能力

- **AgentTeams 场景模板目录（`templates/`）**：
  - `release-closed-loop`：五端协同构建、测试与发布闭环（全流程）
  - `fastforge-5platform-build`：Fastforge 本地 Mac + 远程 Linux/Windows 混合五端打包与测试
  - `store-compliance-review`：Apple App Store（2.1/3.1.1/5.4/5.1.1(v)）、Google Play 与 Microsoft Store 合规审计
  - `distribution-gitops-sync`：Distribution 分发目录 PR 同步与 HTTP/SHA256 对账
  - `hotfix-regression-loop`：隔离 worktree 热修复 → 跨端回归测试 → 不可变补丁发版闭环
- **6 个 DSH 全局工具**：
  - `release_preflight_check`、`release_list_templates`、`release_create_run`、`release_update_platform`、`release_write_report`、`release_get_status`
- **不可变发布与安全红线**：
  - 同一 `(appRepo, tag, buildNumber)` 一旦进入 `released` 状态，禁止重复发布。
  - 强校验所有产物 SHA256 摘要格式（64 位十六进制）。
  - 发布前强制经过 `awaiting_human_approval` 人工审批闸门。
  - 生成的 Markdown 报告自动脱敏 Bearer / GitHub / Vault Token 与私钥片段。
- **Bot 团队页面集成（`bot-team.sections`）**：
  - 展示 AgentTeams 场景模板卡片、一键复制 `/agent-teams --profile <id>` 启动词、五端状态矩阵与发版记录。

## 快速开始

```bash
pnpm install
pnpm run check
```
