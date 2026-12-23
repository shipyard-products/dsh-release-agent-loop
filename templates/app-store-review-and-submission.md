# `app-store-review-and-submission` — 三端应用商店提审、合规核验与 CUA 辅助上架

## 适用场景
覆盖 **Apple App Store (iOS/macOS)**、**Google Play (Android)** 与 **Microsoft Store (Windows)** 上架前合规检查、后端/审核账号联动验证、API/CUA/桌面导出三级提交及人工终审闸门。

## 重点检查与保护机制
- **Apple App Store**：Guideline 2.1(b) 商业模式问询英文回复草稿（不自动发送）；`review@svc.plus` 保护审核账号配额、区域节点（如 `us-xconnect-01.svc.plus`）连通性与管理员随机换密提醒；核对 `accounts` / `portal` 在 GitOps 的实际镜像 Digest 与 Flux/Flagger 状态。
- **Google Play**：校验新申请 Upload Key 的 SHA1/SHA256 与生效时间戳（未生效直接阻断）；确认 `AndroidManifest.xml` 声明 `FOREGROUND_SERVICE_SYSTEM_EXEMPTED`（`systemExempted`，禁止残留 `SPECIAL_USE`）；生成 `<= 50` 字符的 Release Name 与 `<en-US>` 标签 Release Notes；遇 2FA 支持 CUA 辅助或导出 `.aab` 至桌面等待人工接管。
- **Microsoft Store & 远程真机**：核验 `packageIdentity` 与 `storeDisplayName` 解耦映射及四段式 `msiVersion`；远程安装前先检查动态 SSH 目标上的活跃进程与 VPN TUN 隧道（如 `XConnect`），存在活跃隧道时强制阻断等待人工确认。

## 执行 DAG
`t1-compliance-and-key-audit` → `t2-review-env-and-gitops-check` → `t3-review-pack-and-store-copilot` → `t4-human-submission-gate`

## 一键启动提示词
```text
/agent-teams --profile app-store-review-and-submission 联动 @ai-workspace-lab/dsh-release-orchestrator 执行三端商店合规与 Upload Key 生效窗口核验、Accounts/Portal GitOps 与审核账号探针、生成脱敏 Review Pack（支持 API → CUA → 桌面导出接管），在提交提审或发送审核回复前停在人工审批闸门。
```
