# `@ai-workspace-lab/dsh-release-agent-loop`

Optional standalone **Multi-Platform Build, Test & Release Orchestrator** plugin for DeepSeek Harness (`dsh`) / XWorkmate.

Designed to let **AgentTeams** dispatch all specialized agents collaboratively across **macOS, iOS, Android, Windows, and Linux**, backed by a curated **AgentTeams Scenario Template Catalog** (`templates/`), least-privilege tool policies, immutable release guards, and human-gated approval before publishing.

## Features

- **AgentTeams Scenario Template Catalog (`templates/`)**:
  - `release-closed-loop` — 5-Platform Build, Test & Release Closed Loop
  - `fastforge-5platform-build` — Fastforge Hybrid Local Mac + Remote Linux/Windows Build & Test
  - `store-compliance-review` — Apple App Store / Google Play / Microsoft Store Compliance Audit
  - `distribution-gitops-sync` — Distribution Catalog & GitOps Release Reconciliation
  - `hotfix-regression-loop` — Hotfix -> Multi-Platform Regression -> Immutable Patch Release
- **6 Registered Global DSH Tools**:
  - `release_preflight_check`
  - `release_list_templates`
  - `release_create_run`
  - `release_update_platform`
  - `release_write_report`
  - `release_get_status`
- **Immutable Release & Compliance Guardrails**:
  - Rejects duplicate `(appRepo, tag, buildNumber)` releases once `released`.
  - Validates 64-character SHA256 digests on every artifact.
  - Enforces `awaiting_human_approval` (`humanApproved: true`) before publishing.
  - Redacts Bearer tokens, GitHub tokens, Vault tokens, and private keys in Markdown release reports.
- **Bot Team Web UI Slot (`bot-team.sections`)**:
  - Displays the AgentTeams Scenario Template Catalog, host capability pills, one-click dry-run initialization, and live 5-platform status badges.

## Installation

Add to your DSH `cordis.patch.yml` (or copy `cordis.patch.yml` from this package):

```yaml
- insert:
    - id: release-agent-loop
      name: '@ai-workspace-lab/dsh-release-agent-loop'
```

## Development

```bash
pnpm install
pnpm run check
```
