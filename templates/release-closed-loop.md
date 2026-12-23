# `release-closed-loop` — 五端协同构建、测试与发布闭环

## 适用场景
需要端到端调度所有 Agent 协同完成 **macOS / iOS / Android / Windows / Linux** 五端版本核对、Fastforge 打包、自动化测试、三端应用商店合规审查、人工审批闸门与 Distribution 分发对账。

## 团队角色与最小权限分工
1. `release-captain`（队长）：统筹 DAG 阶段推进、远程真机 VPN 安装守卫与人工审批闸门（联动 `@ai-workspace-lab/dsh-release-orchestrator`）。
2. `preflight-auditor`（只读）：核对 `pubspec.yaml`、原生版本与 MSIX 身份配置、不可变账本 `ledger.json`、工具链与凭据就绪状态，阻断重复 Tag。
3. `platform-builder`（隔离 worktree）：调度五端构建与单元测试，安装替换远程真机前执行活跃 VPN 隧道检查，登记产物及 SHA256。
4. `qa-compliance-verifier`（只读）：核验测试通过矩阵、SHA256 完整性及三端商店合规项。
5. `distribution-publisher`（人工闸门后执行）：提交 `ai-workspace-services/distribution` 刷新或 Catalog PR、抽检下载链接与 `release-matrix.json` 一致性并输出脱敏发版报告。

## 执行 DAG
`t1-preflight` → `t2-build-5platform` → `t3-test-and-compliance` → `t4-human-gate` → `t5-distribution-sync`

## 一键启动提示词
```text
/agent-teams --profile release-closed-loop 协同调度全部 Agent 完成 macOS、iOS、Android、Windows、Linux 五端版本核对、自动化测试、Fastforge 打包、三端商店合规审查及 Distribution 目录对账，在发布前停留在人工审批闸门。
```
