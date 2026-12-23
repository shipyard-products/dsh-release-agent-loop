# `store-compliance-review` — 三端应用商店合规审计

## 适用场景
在提交 App Store Connect（iOS / iPadOS / MAS）、Google Play Console 与 Microsoft Partner Center 审核前，对客户端代码、文案与打包清单开展只读合规审计。

## 审计检查项
- **Apple App Store**：Guideline 2.1（审核演示账号 `review@svc.plus` 可用性与配额/区域节点核验，关联后端 `accounts` / `portal` GitOps 镜像摘要，以及随机换密提醒）、2.1(b) 商业模式问询英文草稿、3.1.1（IAP 与外部订阅引导隔离、`XCONNECT_APPLE_IAP_ENABLED` 开关）、5.4（NetworkExtension 系统 VPN 边界与隐私披露）、5.1.1(v)（账号删除入口与流程）、出口合规声明。
- **Google Play**：Upload Key 指纹与 UTC/北京时间生效窗口预检、Data Safety 声明一致性、`FOREGROUND_SERVICE_SYSTEM_EXEMPTED`（`systemExempted`，禁止 `SPECIAL_USE`）静态校验、`<= 50` 字符 Release Name 与 `<en-US>` 标签 Notes，支持 API → CUA 辅助 → 桌面导出 `.aab` 人工接管。
- **Microsoft Store**：MSIX `packageIdentity` 与商店显示名（`storeDisplayName`）解耦映射、四段式版本号映射（如 `1.1.26.0`）与签名驱动完整性；远程 Windows 主机安装前执行 `release_device_guard` 检查活跃 VPN 隧道。

## 一键启动提示词
```text
/agent-teams --profile store-compliance-review 对当前版本执行 Apple App Store（2.1/3.1.1/5.4）、Google Play 与 Microsoft Store 上架合规检查，并生成双语审核报告。
```
