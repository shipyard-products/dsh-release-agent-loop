# `distribution-gitops-sync` — Distribution 分发目录与 GitOps 发布对账

## 适用场景
五端产物与商店提审就绪后，将版本号、Build 号、产物下载 URL 与 SHA256 同步至分发控制面（如 `ai-workspace-lab/distribution` / `ai-workspace-infra/distribution`）并完成公开链接抽检。

## 核心红线
1. 必须先在隔离 worktree 更新 `catalog/` 并通过仓库自带 schema / 链接校验。
2. 人工审批后方可合并 PR，合并后抽检各端公开链接 HTTP 状态码（`200` / `302`）与文件 `sha256` 一致性。
3. 不可变发布：同一 Tag + Build 严禁覆盖已有产物 digest。

## 一键启动提示词
```text
/agent-teams --profile distribution-gitops-sync 将目标 Tag 的五端构建产物与商店链接同步至 Distribution 分发目录，完成 schema 校验、PR 审批并抽检下载链接与 SHA256 一致性。
```
