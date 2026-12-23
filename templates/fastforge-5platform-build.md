# `fastforge-5platform-build` — Fastforge 本地 Mac + 远程 Linux/Win 五端构建与测试

## 适用场景
不依赖 GitHub Actions 排队，采用 **本地 Mac + 远程 Linux / Windows** 混合执行节点并行完成 Flutter 五端打包、签名与单元测试。

## 节点与目标产物矩阵
| 平台 | 执行节点 | Fastforge 目标 | 校验职责 |
| --- | --- | --- | --- |
| macOS | `local-macos` | `dmg`, `pkg`, `zip` | `darwin-builder` |
| iOS | `local-macos` | `ipa` | `darwin-builder` |
| Android | `remote-linux` | `apk`, `aab` | `linux-android-builder` |
| Linux | `remote-linux` | `appimage`, `deb`, `rpm` | `linux-android-builder` |
| Windows | `remote-windows` | `exe`, `msix`, `zip` | `windows-builder` |

## 执行 DAG
`t1-node-preflight` → (`t2-darwin-build` ∥ `t3-linux-android-build` ∥ `t4-windows-build`) → `t5-digest-ledger`

## 一键启动提示词
```text
/agent-teams --profile fastforge-5platform-build 使用 Fastforge 并行调度本地 Mac（macOS/iOS）与远程 Linux（Linux/Android）、Windows（EXE/MSIX）完成五端打包、测试并输出 SHA256 校验清单。
```
