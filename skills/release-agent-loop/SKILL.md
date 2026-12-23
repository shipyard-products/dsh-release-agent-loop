---
name: release-agent-loop
description: Orchestrate all specialized agents via AgentTeams to build, test, audit store compliance, reconcile Distribution catalogs, and cut immutable 5-platform releases (macOS, iOS, Android, Windows, Linux).
---

# Release Agent Loop (5-Platform AgentTeams Orchestrator)

Use this skill when running a coordinated multi-agent build, test, and release loop across **macOS**, **iOS**, **Android**, **Windows**, and **Linux**.

## Workflow
1. Call `release_preflight_check` and `release_list_templates` to inspect host capabilities and select the matching AgentTeams scenario template (`release-closed-loop`, `fastforge-5platform-build`, `store-compliance-review`, `distribution-gitops-sync`, or `hotfix-regression-loop`).
2. Call `release_create_run` with `{ templateId, appRepo, version, buildNumber, tag }` (fails fast with `409 immutable_release_conflict` if the tag/build was already released).
3. Coordinate member agents strictly by least-privilege tool policy:
   - `preflight-auditor` (read-only): verify `pubspec.yaml` version+build parity across all 5 native targets and toolchain readiness.
   - `platform-builder` (worktree): execute builds and test suites, recording artifacts and 64-char SHA256 digests via `release_update_platform`.
   - `qa-compliance-verifier` (read-only): verify test results, SHA256 ledger, and store compliance (`storeCompliancePassed`).
   - `release-captain`: pause at `awaiting_human_approval` until explicit operator sign-off (`humanApproved: true`).
   - `distribution-publisher` (human-gated): open Distribution catalog PR, verify public HTTP 200/302 + SHA256, and emit redacted Markdown report via `release_write_report`.

## Redlines
- Never push directly to `main`.
- Never overwrite or reuse an existing immutable release tag or build number.
- Never write credentials, API keys, keystore passwords, or bearer tokens into logs or reports.
- Never target HarmonyOS/OpenHarmony or republish archived packages (e.g., `openclaw-multi-session-plugins`).
- Keep `https://xworktech.com/download?product=xconnect` strictly isolated from Agent plugin tabs to preserve Apple App Store review neutrality.

## Verified Shipyard Execution Notes
- **Canonical orgs**: `shipyard-products/*` (client apps & plugins), `shipyard-kit/*` (`portal`, `distribution`, `homebrew-tap`, `scoop-bucket`), `cloud-neutral-infra/*` (`gitops`).
- **CI runners & Windows MSI**: `macos-14` is retired (use `macos-15`/`macos-latest`); cancel redundant `main` push runs on tagged SHAs and recover hosted macOS pool cancellations via `gh run rerun <runId> --failed`; pin WiX `5.0.2` for `<Files>` in `main.wxs` and check `$LASTEXITCODE`.
- **Dual-mirror matrix & Portal registration**: Route `v*` tags to `stable` with full portal-required `platforms` fields (never `platforms: []`); register new `matrixPath` in both `shipyard-kit/portal` (`src/lib/download/channels-types.ts`) and `cloud-neutral-infra/gitops` (`download-channels-configmap.yaml`); map `xconnect-one` -> `?product=xconnect-zero`.
- **NPM & plugin hosts**: Wait out `0.0.0-stage` CDN propagation on newly published npm packages; verify actual `integrations/` manifests before marking native `AGY` / `Codex` / `GPT Actions` plugin support.
