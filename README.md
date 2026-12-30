[English](./README.md) | [简体中文](./README.zh.md)

# Release Agent Loop

An optional AgentTeams plugin for human-gated, multi-platform build and release workflows.

![XWorkmate v1.2.7](https://img.shields.io/badge/XWorkmate-v1.2.7-1455aa) ![DSH 0.4.0-rc.1](https://img.shields.io/badge/DSH-0.4.0--rc.1-1455aa) ![Apache-2.0 AND MITNC](https://img.shields.io/badge/License-Apache--2.0%20AND%20MITNC-087554) ![No-Anthropic](https://img.shields.io/badge/No--Anthropic-087554) ![Desktop / Cloud-Web](https://img.shields.io/badge/Desktop-Cloud--Web-485569)

## Showcase

![Multi-platform release templates](./docs/screenshots/overview.png)

XWorkmate.app runtime · Cloud-Web · isolated demo profile

## Features

- Includes five AgentTeams scenario templates for release, build, compliance, distribution reconciliation, and hotfix regression.
- Registers six DSH tools for preflight, templates, run creation, platform updates, report writing, and status.
- Enforces artifact SHA-256 checks, duplicate-release guards, and human approval before publishing.
- Redacts credential patterns from generated reports and requires least-privilege host configuration.

## Installation

```sh
dsh plugin add @ai-workspace-lab/dsh-release-agent-loop
```

In DSH Market (`dshmarket`), search for the package, install it in the active profile, and enable it. For manual registration, use the included patch:

```yaml
- insert:
    - id: release-agent-loop
      name: '@ai-workspace-lab/dsh-release-agent-loop'
```

## Compatibility

| Component | Target |
| --- | --- |
| DSH | 0.4.0-rc.1 |
| XWorkmate | v1.2.7 |
| Node.js | ≥22 |
| Desktop | Supported with a local DSH host |
| Cloud-Web | Web client injection is configured; deployment-specific validation is pending |

## License & Compliance

Original project code is proposed under [Apache-2.0](./LICENSE) AND [LicenseRef-MITNC-1.0](./LICENSE-MITNC-1.0). The MITNC addendum is source-available and restricts Anthropic and its affiliates; the combined license is not OSI-approved open source. Upstream and third-party notices remain intact. The plugin does not depend on an Anthropic SDK or model and does not require Claude Code. Example configuration contains no credentials.

## About XWorkmate


Powered by [XWork Technologies 官网](https://xworktech.com/)

[XWorkmate](https://xworktech.com/products/xworkmate/) is an open-source DeepSeek Harness distribution. This optional plugin targets XWorkmate v1.2.7 and DSH 0.4.0-rc.1.

Desktop / Cloud-Web · Apache-2.0 + MITNC-1.0 · No-Anthropic (DSH plugin)
