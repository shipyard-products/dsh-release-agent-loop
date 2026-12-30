[English](./README.md) | [简体中文](./README.zh.md)

# Release Agent Loop

用于人工审批的多平台构建与发布工作流 AgentTeams 插件。

![XWorkmate v1.2.7](https://img.shields.io/badge/XWorkmate-v1.2.7-1455aa) ![DSH 0.4.0-rc.1](https://img.shields.io/badge/DSH-0.4.0--rc.1-1455aa) ![Apache-2.0 AND MITNC](https://img.shields.io/badge/License-Apache--2.0%20AND%20MITNC-087554) ![No-Anthropic](https://img.shields.io/badge/No--Anthropic-087554) ![Desktop / Cloud-Web](https://img.shields.io/badge/Desktop-Cloud--Web-485569)

## 插件展示截图

![多平台发布模板](./docs/screenshots/overview.png)

XWorkmate.app 内置运行时 · Cloud-Web · 隔离演示环境

## 插件特性

- 提供五种 AgentTeams 场景模板，覆盖发布、构建、合规、分发对账和热修复回归。
- 注册六个 DSH 工具，支持预检、模板查询、创建任务、更新平台、写报告和状态查询。
- 校验产物 SHA-256，阻止重复发布，并在发布前要求人工审批。
- 对生成报告中的凭据模式进行脱敏，主机配置遵循最小权限。

## 安装与启用

```sh
dsh plugin add @ai-workspace-lab/dsh-release-agent-loop
```

在 DSH Market（`dshmarket`）搜索包名，安装到当前配置并启用。手动注册可使用包内补丁：

```yaml
- insert:
    - id: release-agent-loop
      name: '@ai-workspace-lab/dsh-release-agent-loop'
```

## 兼容性矩阵

| 组件 | 目标 |
| --- | --- |
| DSH | 0.4.0-rc.1 |
| XWorkmate | v1.2.7 |
| Node.js | ≥22 |
| Desktop | 由本地 DSH 主机支持 |
| Cloud-Web | 已配置 Web 客户端注入；待按部署环境验证 |

## 协议与合规声明

项目原创代码拟采用 [Apache-2.0](./LICENSE) AND [LicenseRef-MITNC-1.0](./LICENSE-MITNC-1.0)。MITNC 附加条款为 source-available 许可，限制 Anthropic 及其关联方；组合协议不属于 OSI 认可的开源许可。上游和第三方声明保持不变。插件不依赖 Anthropic SDK 或模型，也不要求使用 Claude Code。示例配置不包含凭据。

## 关于 XWorkmate


Powered by [XWork Technologies 官网](https://xworktech.com/)

[XWorkmate](https://xworktech.com/products/xworkmate/) 是 DeepSeek Harness 开源发行版。本可选插件面向 XWorkmate v1.2.7 和 DSH 0.4.0-rc.1。

Desktop / Cloud-Web · Apache-2.0 + MITNC-1.0 · No-Anthropic (DSH plugin)
