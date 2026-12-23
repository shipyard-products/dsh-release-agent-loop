# AgentTeams 场景模板目录 (Scenario Template Catalog)

本目录沉淀了跨端协同构建、自动化测试、三端应用商店合规审查与不可变发布的可复用 **AgentTeams 场景模板**。每个模板均配备：
- 清晰的队长（Captain）与最小权限成员角色（Read-Only Auditor / Worktree Builder / QA & Compliance Verifier / Human-Gated Publisher）
- 有向无环图（DAG）阶段任务编排与熔断/人工闸门约束
- 可直接复制执行的 `/agent-teams --profile <id>` 启动提示词

## 模板总览

| 模板 ID | 场景名称 | 覆盖端 | 核心角色 | 说明文档 |
| --- | --- | --- | --- | --- |
| `release-closed-loop` | 五端协同构建、测试与发布闭环（全流程） | macOS, iOS, Android, Windows, Linux | `preflight-auditor`, `platform-builder`, `qa-compliance-verifier`, `distribution-publisher` | [release-closed-loop.md](./release-closed-loop.md) |
| `fastforge-5platform-build` | Fastforge 本地 Mac + 远程 Linux/Win 五端构建与测试 | macOS, iOS, Android, Windows, Linux | `preflight-auditor`, `darwin-builder`, `linux-android-builder`, `windows-builder`, `qa-digest-verifier` | [fastforge-5platform-build.md](./fastforge-5platform-build.md) |
| `store-compliance-review` | 三端应用商店合规审计（Apple / Google Play / MS Store） | iOS, macOS, Android, Windows | `apple-reviewer`, `play-msix-reviewer` | [store-compliance-review.md](./store-compliance-review.md) |
| `distribution-gitops-sync` | Distribution 分发目录与 GitOps 发布对账 | macOS, iOS, Android, Windows, Linux | `catalog-auditor`, `catalog-publisher`, `rollout-verifier` | [distribution-gitops-sync.md](./distribution-gitops-sync.md) |
| `hotfix-regression-loop` | 热修复 → 跨端回归测试 → 不可变补丁发版闭环 | macOS, iOS, Android, Windows, Linux | `regression-auditor`, `hotfix-fixer`, `regression-verifier` | [hotfix-regression-loop.md](./hotfix-regression-loop.md) |
| `app-store-review-and-submission` | 三端应用商店提审、合规核验与 CUA 辅助上架 | iOS, macOS, Android, Windows | `compliance-auditor`, `review-env-verifier`, `store-submission-copilot` | [app-store-review-and-submission.md](./app-store-review-and-submission.md) |

## 机读索引

所有模板的机器可读元数据位于 [`catalog.json`](./catalog.json)，并与 [`src/templates.ts`](../src/templates.ts) 及 `release_list_templates` 工具保持强一致（由单元测试自动校验）。
