import type {
  ExecutionNodeKind,
  ReleasePlatform,
  ReleaseScenarioTemplate,
  ReleaseToolPolicy,
} from './types.js'

/**
 * Member coordination tools preserved by `@nanmicoder/dsh-agent-teams`.
 */
export const AGENT_TEAMS_MEMBER_TOOLS = [
  'agent_teams_claim_task',
  'agent_teams_update_task',
  'agent_teams_send_message',
  'agent_teams_status',
] as const

/**
 * Captain-only coordination tools; never granted to sub-members.
 */
export const AGENT_TEAMS_CAPTAIN_TOOLS = [
  'agent_teams_create',
  'agent_teams_approve',
  'agent_teams_edit_plan',
  'agent_teams_add_member',
  'agent_teams_remove_member',
  'agent_teams_create_task',
  'agent_teams_reassign_task',
  'agent_teams_amend_task',
  'agent_teams_delete',
] as const

/**
 * Direct-write / mutating shell / remote session tools prohibited in read-only roles.
 */
export const FORBIDDEN_READONLY_TOOLS = [
  'acp_worktree_repair',
  'write',
  'edit',
  'bash',
  'schedule_create',
  'schedule_edit',
  'remote_create_session',
  'remote_send_message',
  'remote_upload_file',
  'subagent_claude_code',
] as const

/**
 * Direct-write / shell / remote tools prohibited in worktree/release agents
 * (code modifications must go strictly through isolated `acp_worktree_repair`).
 */
export const FORBIDDEN_UNSCOPED_WRITE_TOOLS = [
  'write',
  'edit',
  'bash',
  'schedule_create',
  'schedule_edit',
  'remote_create_session',
  'remote_send_message',
  'remote_upload_file',
  'subagent_claude_code',
] as const

export const DEFAULT_PLATFORM_NODES: Readonly<Record<ReleasePlatform, ExecutionNodeKind>> = {
  macos: 'local-macos',
  ios: 'local-macos',
  android: 'remote-linux',
  linux: 'remote-linux',
  windows: 'remote-windows',
}

export const DEFAULT_PLATFORM_TARGETS: Readonly<Record<ReleasePlatform, readonly string[]>> = {
  macos: ['dmg', 'pkg', 'zip'],
  ios: ['ipa'],
  android: ['apk', 'aab'],
  windows: ['exe', 'msix', 'zip'],
  linux: ['appimage', 'deb', 'rpm'],
}

/**
 * Least-privilege per-role tool policies for AgentTeams multi-agent build, test & release.
 */
export const RELEASE_TOOL_POLICIES: Readonly<Record<string, ReleaseToolPolicy>> = {
  'release-preflight-auditor': {
    allow: [
      'read',
      'glob',
      'grep',
      'skill',
      'acp_readonly_run',
      'release_preflight_check',
      'release_list_templates',
      'release_get_status',
      ...AGENT_TEAMS_MEMBER_TOOLS,
    ],
    deny: [
      ...FORBIDDEN_READONLY_TOOLS,
      'release_create_run',
      'release_update_platform',
      'release_write_report',
    ],
  },
  'release-builder-agent': {
    allow: [
      'read',
      'glob',
      'grep',
      'skill',
      'acp_worktree_repair',
      'acp_readonly_run',
      'release_preflight_check',
      'release_update_platform',
      'release_get_status',
      ...AGENT_TEAMS_MEMBER_TOOLS,
    ],
    deny: [
      ...FORBIDDEN_UNSCOPED_WRITE_TOOLS,
      'release_write_report',
    ],
  },
  'release-qa-verifier': {
    allow: [
      'read',
      'glob',
      'grep',
      'skill',
      'acp_readonly_run',
      'release_update_platform',
      'release_write_report',
      'release_get_status',
      ...AGENT_TEAMS_MEMBER_TOOLS,
    ],
    deny: [
      ...FORBIDDEN_READONLY_TOOLS,
      'release_create_run',
    ],
  },
  'release-publisher-agent': {
    allow: [
      'read',
      'glob',
      'grep',
      'skill',
      'acp_worktree_repair',
      'acp_readonly_run',
      'release_create_run',
      'release_update_platform',
      'release_write_report',
      'release_get_status',
      ...AGENT_TEAMS_MEMBER_TOOLS,
    ],
    deny: [
      ...FORBIDDEN_UNSCOPED_WRITE_TOOLS,
    ],
  },
}

const ALL_FIVE_PLATFORMS: readonly ReleasePlatform[] = [
  'macos',
  'ios',
  'android',
  'windows',
  'linux',
]

export const RELEASE_SCENARIO_TEMPLATES: readonly ReleaseScenarioTemplate[] = [
  {
    id: 'release-closed-loop',
    title: '5-Platform Build, Test & Release Closed Loop',
    titleZh: '五端协同构建、测试与发布闭环（全流程）',
    category: 'full-loop',
    summary:
      'Coordinates all specialized agents across macOS, iOS, Android, Windows, and Linux: preflight version parity, hybrid Fastforge packaging, Flutter/Go/Store compliance tests, human approval gate, and Distribution catalog reconciliation.',
    summaryZh:
      '调度全部专业 Agent 协同完成 macOS / iOS / Android / Windows / Linux 五端构建、全量测试、三端商店合规审查、人工闸门审批及 Distribution 目录对账。',
    captainPersona: 'release-captain',
    protocol:
      't1-preflight (preflight-auditor) -> t2-build-5platform (platform-builder) -> t3-test-and-compliance (qa-compliance-verifier) -> t4-human-gate (release-captain + operator) -> t5-distribution-sync (distribution-publisher). Never push directly to main, never overwrite an existing immutable tag/build, and never log plaintext secrets or tokens.',
    executionPrompt:
      'You are release-captain orchestrating the 5-platform build, test, and release closed loop. Dispatch preflight-auditor to verify pubspec.yaml version+build parity across macOS, iOS, Android, Windows, and Linux; coordinate platform-builder via isolated ACP worktrees and hybrid Fastforge nodes (local Mac + remote Linux/Windows); enforce qa-compliance-verifier checks (flutter analyze, flutter test, go test, App Store 2.1/3.1.1/5.4, Play Data Safety, MSIX identity, SHA256 ledger); pause at awaiting_human_approval before publishing; and let distribution-publisher reconcile the distribution catalog and emit a redacted Markdown release report.',
    taskPlanning: 'seed',
    supportedPlatforms: ALL_FIVE_PLATFORMS,
    defaultChannels: ['github', 'appstore', 'googleplay', 'msstore', 'distribution'],
    members: [
      {
        name: 'preflight-auditor',
        role: 'Version Parity, Toolchain & Credential Readiness Auditor (read-only)',
        executionMode: 'acp_readonly',
        toolPolicy: RELEASE_TOOL_POLICIES['release-preflight-auditor'],
      },
      {
        name: 'platform-builder',
        role: 'Hybrid Fastforge 5-Platform Packager & Test Runner (worktree)',
        executionMode: 'acp_worktree',
        toolPolicy: RELEASE_TOOL_POLICIES['release-builder-agent'],
      },
      {
        name: 'qa-compliance-verifier',
        role: 'Store Compliance, SHA256 Digest & Smoke Verification Reviewer (read-only)',
        executionMode: 'acp_readonly',
        toolPolicy: RELEASE_TOOL_POLICIES['release-qa-verifier'],
      },
      {
        name: 'distribution-publisher',
        role: 'Distribution Catalog PR & Release Report Publisher (human-gated)',
        executionMode: 'acp_worktree',
        toolPolicy: RELEASE_TOOL_POLICIES['release-publisher-agent'],
      },
    ],
    tasks: [
      {
        id: 't1-preflight',
        title: 'Audit version parity across 5 platforms & toolchain readiness',
        assignee: 'preflight-auditor',
        dependsOn: [],
        stage: 'preflight',
        description:
          'Run release_preflight_check and verify pubspec.yaml version+build aligns with macOS/iOS Info.plist & xcconfig, Android build.gradle, Windows Runner.rc/MSIX, and Linux CMakeLists. Confirm no immutable tag collision.',
      },
      {
        id: 't2-build-5platform',
        title: 'Execute 5-platform builds, unit tests & Fastforge packaging',
        assignee: 'platform-builder',
        dependsOn: ['t1-preflight'],
        stage: 'build',
        description:
          'Coordinate macOS (dmg/pkg/zip), iOS (ipa), Android (apk/aab), Windows (exe/msix/zip), and Linux (appimage/deb/rpm) builds and test suites, recording artifact names and SHA256 digests via release_update_platform.',
      },
      {
        id: 't3-test-and-compliance',
        title: 'Verify test pass matrix, store compliance & artifact SHA256 digests',
        assignee: 'qa-compliance-verifier',
        dependsOn: ['t2-build-5platform'],
        stage: 'test_and_compliance',
        description:
          'Audit flutter analyze, flutter test, go vet/test, App Store (2.1/3.1.1/5.4), Google Play, and Windows MSIX compliance, and mark each platform storeCompliancePassed.',
      },
      {
        id: 't4-human-gate',
        title: 'Await human operator approval before channel publish & tag cut',
        assignee: 'release-captain',
        dependsOn: ['t3-test-and-compliance'],
        stage: 'human_approval',
        description:
          'Present 5-platform verification matrix and SHA256 ledger to the human operator and hold at awaiting_human_approval until explicit sign-off.',
      },
      {
        id: 't5-distribution-sync',
        title: 'Sync ai-workspace-services/distribution, verify HTTP/SHA256 & write release report',
        assignee: 'distribution-publisher',
        dependsOn: ['t4-human-gate'],
        stage: 'publish_and_verify',
        description:
          'Dispatch ai-workspace-services/distribution refresh or open PR, verify release-matrix.json & HTTP 200/302 SHA256 parity, and write sanitized release report via release_write_report.',
      },
    ],
    starterPrompt:
      '/agent-teams --profile release-closed-loop 协同调度全部 Agent 完成 macOS、iOS、Android、Windows、Linux 五端版本核对、自动化测试、Fastforge 打包、三端商店合规审查及 Distribution 目录对账，在发布前停留在人工审批闸门。',
    templateDocPath: 'templates/release-closed-loop.md',
  },
  {
    id: 'fastforge-5platform-build',
    title: 'Fastforge Hybrid Local+Remote 5-Platform Build & Test',
    titleZh: 'Fastforge 本地 Mac + 远程 Linux/Win 五端构建与测试',
    category: 'build',
    summary:
      'Fans out Fastforge packaging and automated test suites across local macOS (macOS + iOS), remote Linux (Linux + Android), and remote Windows (EXE/MSIX/ZIP) nodes without relying on GitHub Actions queues.',
    summaryZh:
      '基于 Fastforge 编排本地 Mac（macOS/iOS）与远程 Linux（Linux/Android）、Windows（EXE/MSIX）多机协同打包、单测执行与 SHA256 校验。',
    captainPersona: 'build-coordinator',
    protocol:
      't1-node-preflight -> t2-darwin-build (local-macos) + t3-linux-android-build (remote-linux) + t4-windows-build (remote-windows) -> t5-digest-ledger.',
    executionPrompt:
      'You are build-coordinator. Fan out Fastforge build and test work cleanly across local-macos, remote-linux, and remote-windows nodes. Enforce zero plaintext credentials in logs and verify every emitted artifact has a valid 64-char SHA256 digest.',
    taskPlanning: 'seed',
    supportedPlatforms: ALL_FIVE_PLATFORMS,
    defaultChannels: ['github', 's3', 'r2'],
    members: [
      {
        name: 'preflight-auditor',
        role: 'Fastforge CLI, Flutter SDK & Signing Readiness Auditor (read-only)',
        executionMode: 'acp_readonly',
        toolPolicy: RELEASE_TOOL_POLICIES['release-preflight-auditor'],
      },
      {
        name: 'darwin-builder',
        role: 'Local Mac Node Builder (macOS dmg/pkg/zip & iOS ipa)',
        executionMode: 'acp_worktree',
        toolPolicy: RELEASE_TOOL_POLICIES['release-builder-agent'],
      },
      {
        name: 'linux-android-builder',
        role: 'Remote Linux Node Builder (Linux AppImage/deb/rpm & Android apk/aab)',
        executionMode: 'acp_worktree',
        toolPolicy: RELEASE_TOOL_POLICIES['release-builder-agent'],
      },
      {
        name: 'windows-builder',
        role: 'Remote Windows Node Builder (Windows exe/msix/zip & core tests)',
        executionMode: 'acp_worktree',
        toolPolicy: RELEASE_TOOL_POLICIES['release-builder-agent'],
      },
      {
        name: 'qa-digest-verifier',
        role: 'Cross-Platform SHA256 & Test Ledger Verifier (read-only)',
        executionMode: 'acp_readonly',
        toolPolicy: RELEASE_TOOL_POLICIES['release-qa-verifier'],
      },
    ],
    tasks: [
      {
        id: 't1-node-preflight',
        title: 'Verify Fastforge, Flutter, Go, Android SDK & signing env readiness',
        assignee: 'preflight-auditor',
        dependsOn: [],
        stage: 'preflight',
        description:
          'Verify version+build parity in pubspec.yaml and confirm local-macos, remote-linux, and remote-windows toolchains are ready.',
      },
      {
        id: 't2-darwin-build',
        title: 'Build & test macOS (dmg/pkg/zip) and iOS (ipa) on local-macos',
        assignee: 'darwin-builder',
        dependsOn: ['t1-node-preflight'],
        stage: 'build',
        description:
          'Run macOS sync-config, flutter analyze/test, and Fastforge packaging for macos and ios.',
      },
      {
        id: 't3-linux-android-build',
        title: 'Build & test Linux (appimage/deb/rpm) and Android (apk/aab) on remote-linux',
        assignee: 'linux-android-builder',
        dependsOn: ['t1-node-preflight'],
        stage: 'build',
        description:
          'Run Linux and Android tests and Fastforge packaging on remote-linux, recording SHA256 digests.',
      },
      {
        id: 't4-windows-build',
        title: 'Build & test Windows (exe/msix/zip) on remote-windows',
        assignee: 'windows-builder',
        dependsOn: ['t1-node-preflight'],
        stage: 'build',
        description:
          'Run Windows core lifecycle checks, MSIX version checks, and Fastforge packaging on remote-windows.',
      },
      {
        id: 't5-digest-ledger',
        title: 'Consolidate 5-platform artifact SHA256 ledger & report',
        assignee: 'qa-digest-verifier',
        dependsOn: ['t2-darwin-build', 't3-linux-android-build', 't4-windows-build'],
        stage: 'test_and_compliance',
        description:
          'Verify all 5 platforms reported passed status and valid SHA256 checksums, then write a summary report.',
      },
    ],
    starterPrompt:
      '/agent-teams --profile fastforge-5platform-build 使用 Fastforge 并行调度本地 Mac（macOS/iOS）与远程 Linux（Linux/Android）、Windows（EXE/MSIX）完成五端打包、测试并输出 SHA256 校验清单。',
    templateDocPath: 'templates/fastforge-5platform-build.md',
  },
  {
    id: 'store-compliance-review',
    title: 'App Store, Google Play & Microsoft Store Compliance Audit',
    titleZh: '三端应用商店合规审计（Apple / Google Play / MS Store）',
    category: 'compliance',
    summary:
      'Audits release builds and source code for Apple App Store Guidelines (2.1 demo account, 3.1.1 IAP/external links, 5.4 VPN/NetworkExtension, export compliance), Google Play Data Safety, and Microsoft Store MSIX identity.',
    summaryZh:
      '针对 Apple App Store（2.1 演示账号、3.1.1 外链限制、5.4 VPN 合规、出口合规）、Google Play Data Safety 及 Microsoft Store MSIX 清单开展只读审查与测试。',
    captainPersona: 'compliance-lead',
    protocol:
      't1-apple-audit -> t2-play-msstore-audit -> t3-compliance-report. Strictly read-only inspection; emit actionable remediation items without mutating main.',
    executionPrompt:
      'You are compliance-lead. Audit the repository for Apple App Store (2.1, 3.1.1, 5.4, privacy & export compliance), Google Play (Data Safety, AAB, VpnService disclosure), and Microsoft Store (MSIX identity, Wintun signing) compliance, and produce a structured bilingual review report.',
    taskPlanning: 'seed',
    supportedPlatforms: ['ios', 'macos', 'android', 'windows'],
    defaultChannels: ['appstore', 'googleplay', 'msstore'],
    members: [
      {
        name: 'apple-reviewer',
        role: 'Apple App Store (iOS/iPadOS/MAS) Guideline Reviewer (read-only)',
        executionMode: 'acp_readonly',
        toolPolicy: RELEASE_TOOL_POLICIES['release-preflight-auditor'],
      },
      {
        name: 'play-msix-reviewer',
        role: 'Google Play & Microsoft Store MSIX Compliance Reviewer (read-only)',
        executionMode: 'acp_readonly',
        toolPolicy: RELEASE_TOOL_POLICIES['release-qa-verifier'],
      },
    ],
    tasks: [
      {
        id: 't1-apple-audit',
        title: 'Audit iOS/macOS code for 2.1, 3.1.1, 5.4 & privacy/export rules',
        assignee: 'apple-reviewer',
        dependsOn: [],
        stage: 'test_and_compliance',
        description:
          'Verify external purchase link gating (XCONNECT_APPLE_IAP_ENABLED / Platform.isIOS), account deletion accessibility, NetworkExtension usage, and version/build numbers.',
      },
      {
        id: 't2-play-msix-audit',
        title: 'Audit Android Data Safety/VpnService and Windows MSIX manifest',
        assignee: 'play-msix-reviewer',
        dependsOn: ['t1-apple-audit'],
        stage: 'test_and_compliance',
        description:
          'Inspect Android foreground service / Data Safety alignment and Windows MSIX publisher identity & version mapping.',
      },
      {
        id: 't3-compliance-report',
        title: 'Publish redacted Store Compliance Audit Report',
        assignee: 'play-msix-reviewer',
        dependsOn: ['t2-play-msix-audit'],
        stage: 'publish_and_verify',
        description:
          'Write structured Markdown compliance report using release_write_report.',
      },
    ],
    starterPrompt:
      '/agent-teams --profile store-compliance-review 对当前版本执行 Apple App Store（2.1/3.1.1/5.4）、Google Play 与 Microsoft Store 上架合规检查，并生成双语审核报告。',
    templateDocPath: 'templates/store-compliance-review.md',
  },
  {
    id: 'distribution-gitops-sync',
    title: 'Distribution Catalog & GitOps Release Reconciliation',
    titleZh: 'Distribution 分发目录与 GitOps 发布对账',
    category: 'distribution',
    summary:
      'Synchronizes verified 5-platform artifact digests and store links into the distribution catalog repository via PR, checks HTTP 200/302 availability + SHA256 parity, and validates GitOps/Flagger rollout readiness.',
    summaryZh:
      '将五端已验证产物的 SHA256、版本号与商店链接通过 PR 同步至 Distribution 分发目录，并执行公开下载链接 HTTP 200/302 与摘要一致性抽检。',
    captainPersona: 'distribution-lead',
    protocol:
      't1-digest-collect -> t2-catalog-pr -> t3-human-approval -> t4-endpoint-verify. Never overwrite immutable tags or force-push.',
    executionPrompt:
      'You are distribution-lead. Reconcile verified release artifacts with the distribution catalog via isolated worktree PR, require human approval before merge/promotion, and verify every published download endpoint returns HTTP 200/302 with matching SHA256.',
    taskPlanning: 'seed',
    supportedPlatforms: ALL_FIVE_PLATFORMS,
    defaultChannels: ['distribution', 'github', 's3', 'r2'],
    members: [
      {
        name: 'catalog-auditor',
        role: 'Release Matrix & Endpoint Digest Auditor (read-only)',
        executionMode: 'acp_readonly',
        toolPolicy: RELEASE_TOOL_POLICIES['release-preflight-auditor'],
      },
      {
        name: 'catalog-publisher',
        role: 'Distribution Catalog PR & Matrix Updater (worktree)',
        executionMode: 'acp_worktree',
        toolPolicy: RELEASE_TOOL_POLICIES['release-publisher-agent'],
      },
      {
        name: 'rollout-verifier',
        role: 'Post-Sync HTTP 200/302 & SHA256 Verifier (read-only)',
        executionMode: 'acp_readonly',
        toolPolicy: RELEASE_TOOL_POLICIES['release-qa-verifier'],
      },
    ],
    tasks: [
      {
        id: 't1-digest-collect',
        title: 'Verify upstream release tag & 5-platform artifact SHA256 digests',
        assignee: 'catalog-auditor',
        dependsOn: [],
        stage: 'preflight',
        description:
          'Confirm tag exists on upstream repo and collect immutable SHA256 digests for all target platforms.',
      },
      {
        id: 't2-catalog-pr',
        title: 'Update distribution catalog metadata & open PR',
        assignee: 'catalog-publisher',
        dependsOn: ['t1-digest-collect'],
        stage: 'publish_and_verify',
        description:
          'Update catalog JSON/YAML metadata in isolated worktree, run schema checks, and open PR.',
      },
      {
        id: 't3-human-approval',
        title: 'Await human approval before merging distribution & GitOps PR',
        assignee: 'distribution-lead',
        dependsOn: ['t2-catalog-pr'],
        stage: 'human_approval',
        description:
          'Hold at awaiting_human_approval until operator signs off on catalog diff.',
      },
      {
        id: 't4-endpoint-verify',
        title: 'Verify public download endpoints (HTTP 200/302 & SHA256) and report',
        assignee: 'rollout-verifier',
        dependsOn: ['t3-human-approval'],
        stage: 'publish_and_verify',
        description:
          'Check live release matrix and download endpoints, then emit final Markdown report.',
      },
    ],
    starterPrompt:
      '/agent-teams --profile distribution-gitops-sync 将目标 Tag 的五端构建产物与商店链接同步至 Distribution 分发目录，完成 schema 校验、PR 审批并抽检下载链接与 SHA256 一致性。',
    templateDocPath: 'templates/distribution-gitops-sync.md',
  },
  {
    id: 'hotfix-regression-loop',
    title: 'Hotfix -> Multi-Platform Regression -> Immutable Patch Release',
    titleZh: '热修复 → 跨端回归测试 → 不可变补丁发版闭环',
    category: 'hotfix',
    summary:
      'Executes a disciplined patch release: isolated worktree fix, full Flutter + Go + platform regression tests, incremented build number across all 5 platforms, PR merge to main, and immutable tag creation.',
    summaryZh:
      '严格执行热修复发版闭环：隔离 worktree 修复、全量 Flutter/Go/平台回归测试、五端统一递增 Build 号、PR 合入 main 并打不可变补丁 Tag。',
    captainPersona: 'hotfix-captain',
    protocol:
      't1-repro -> t2-isolated-fix -> t3-5platform-regression -> t4-human-gate -> t5-tag-and-report. Never push directly to main or reuse an existing tag.',
    executionPrompt:
      'You are hotfix-captain. Reproduce the defect, apply a minimal fix in an isolated worktree, run full cross-platform regression tests, bump version/build cleanly across all 5 platforms, pause for human approval, and record the merged PR and immutable tag.',
    taskPlanning: 'seed',
    supportedPlatforms: ALL_FIVE_PLATFORMS,
    defaultChannels: ['github', 'distribution'],
    members: [
      {
        name: 'regression-auditor',
        role: 'Failure Reproducer & Version/Build Parity Checker (read-only)',
        executionMode: 'acp_readonly',
        toolPolicy: RELEASE_TOOL_POLICIES['release-preflight-auditor'],
      },
      {
        name: 'hotfix-fixer',
        role: 'Isolated Worktree Fixer & Version Bumper (worktree)',
        executionMode: 'acp_worktree',
        toolPolicy: RELEASE_TOOL_POLICIES['release-builder-agent'],
      },
      {
        name: 'regression-verifier',
        role: 'Cross-Platform Regression & PR Gate Reviewer (read-only)',
        executionMode: 'acp_readonly',
        toolPolicy: RELEASE_TOOL_POLICIES['release-qa-verifier'],
      },
    ],
    tasks: [
      {
        id: 't1-repro',
        title: 'Reproduce defect & confirm next immutable build number',
        assignee: 'regression-auditor',
        dependsOn: [],
        stage: 'preflight',
        description:
          'Inspect failing logs/tests and confirm the next unused version+build tuple.',
      },
      {
        id: 't2-isolated-fix',
        title: 'Implement minimal fix & bump version/build across 5 platforms',
        assignee: 'hotfix-fixer',
        dependsOn: ['t1-repro'],
        stage: 'build',
        description:
          'Apply targeted fix in isolated worktree, update pubspec.yaml + CHANGELOG.md, and sync platform configs.',
      },
      {
        id: 't3-5platform-regression',
        title: 'Run flutter analyze, full flutter test, go test & release metadata checks',
        assignee: 'regression-verifier',
        dependsOn: ['t2-isolated-fix'],
        stage: 'test_and_compliance',
        description:
          'Verify all automated checks pass cleanly before opening/merging PR.',
      },
      {
        id: 't4-human-gate',
        title: 'Await human sign-off on PR merge & immutable tag cut',
        assignee: 'hotfix-captain',
        dependsOn: ['t3-5platform-regression'],
        stage: 'human_approval',
        description:
          'Hold at awaiting_human_approval for PR merge and immutable tag confirmation.',
      },
      {
        id: 't5-tag-and-report',
        title: 'Record merged commit, immutable tag & write release report',
        assignee: 'regression-verifier',
        dependsOn: ['t4-human-gate'],
        stage: 'publish_and_verify',
        description:
          'Emit final Markdown verification report with PR URL, SHA, and tag.',
      },
    ],
    starterPrompt:
      '/agent-teams --profile hotfix-regression-loop 在隔离 worktree 修复问题并跑通五端回归测试，统一递增 Build 号提交 PR 合入 main，待人工审批后打不可变补丁 Tag。',
    templateDocPath: 'templates/hotfix-regression-loop.md',
  },
  {
    id: 'app-store-review-and-submission',
    title: '3-Store App Review, Compliance & CUA-Assisted Submission',
    titleZh: '三端应用商店提审、合规核验与 CUA 辅助上架',
    category: 'compliance',
    summary:
      'Coordinates Apple 2.1(b)/review-account & GitOps digest checks, Google Play Upload Key window & systemExempted manifest audits, Windows MSIX identity parity, and API -> CUA -> desktop manual handoff under mandatory human gates.',
    summaryZh:
      '覆盖 Apple 2.1(b)/审核账号与后端 GitOps 联动核验、Google Play Upload Key 生效窗与 systemExempted 审计、Windows MSIX 身份映射，以及 API → CUA → 桌面导出的三级人工接管闭环。',
    captainPersona: 'submission-captain',
    protocol:
      't1-compliance-and-key-audit -> t2-review-env-and-gitops-check -> t3-review-pack-and-store-copilot -> t4-human-submission-gate. Never log plaintext secrets or auto-send App Review replies.',
    executionPrompt:
      'You are submission-captain coordinating @ai-workspace-lab/dsh-release-orchestrator. Verify Play Upload Key effective windows and systemExempted manifests, probe protected review account & backend GitOps digests, generate a redacted 3-store review pack, allow API/CUA/desktop handoff, and pause at awaiting_human_approval before any submission or review reply.',
    taskPlanning: 'seed',
    supportedPlatforms: ['ios', 'macos', 'android', 'windows'],
    defaultChannels: ['appstore', 'googleplay', 'msstore'],
    members: [
      {
        name: 'compliance-auditor',
        role: '3-Store Compliance & Play Upload Key Auditor (read-only)',
        executionMode: 'acp_readonly',
        toolPolicy: RELEASE_TOOL_POLICIES['release-preflight-auditor'],
      },
      {
        name: 'review-env-verifier',
        role: 'Backend GitOps Digest & Protected Review Account Verifier (read-only)',
        executionMode: 'acp_readonly',
        toolPolicy: RELEASE_TOOL_POLICIES['release-qa-verifier'],
      },
      {
        name: 'store-submission-copilot',
        role: '3-Tier Store Copilot (API / CUA / Desktop Handoff)',
        executionMode: 'acp_worktree',
        toolPolicy: RELEASE_TOOL_POLICIES['release-publisher-agent'],
      },
    ],
    tasks: [
      {
        id: 't1-compliance-and-key-audit',
        title: 'Audit Play Upload Key window, systemExempted manifest & Windows MSIX identity',
        assignee: 'compliance-auditor',
        dependsOn: [],
        stage: 'preflight',
        description:
          'Verify uploadKeyValidAfter, FOREGROUND_SERVICE_SYSTEM_EXEMPTED (no SPECIAL_USE), Apple 2.1/3.1.1/5.4/5.1.1(v), and MSIX packageIdentity vs storeDisplayName.',
      },
      {
        id: 't2-review-env-and-gitops-check',
        title: 'Verify Accounts/Portal GitOps digests and review account readiness',
        assignee: 'review-env-verifier',
        dependsOn: ['t1-compliance-and-key-audit'],
        stage: 'test_and_compliance',
        description:
          'Check Flux/Flagger digests, protected review@svc.plus quota & us-xconnect-01 node sync, and review password rotation checklist without logging secrets.',
      },
      {
        id: 't3-review-pack-and-store-copilot',
        title: 'Generate redacted 3-store review pack & prepare API/CUA/desktop handoff',
        assignee: 'store-submission-copilot',
        dependsOn: ['t2-review-env-and-gitops-check'],
        stage: 'publish_and_verify',
        description:
          'Build <=50-char Play release name & <en-US> notes, Apple 2.1(b) English draft, MSIX summary, and prepare API, CUA, or desktop AAB/MSIX handoff.',
      },
      {
        id: 't4-human-submission-gate',
        title: 'Pause for human approval before store submit or sending review reply',
        assignee: 'submission-captain',
        dependsOn: ['t3-review-pack-and-store-copilot'],
        stage: 'human_approval',
        description:
          'Present redacted review pack and handoff evidence, holding at awaiting_human_approval until operator signs off.',
      },
    ],
    starterPrompt:
      '/agent-teams --profile app-store-review-and-submission 联动 @ai-workspace-lab/dsh-release-orchestrator 执行三端商店合规与 Upload Key 生效窗口核验、Accounts/Portal GitOps 与审核账号探针、生成脱敏 Review Pack（支持 API → CUA → 桌面导出接管），在提交提审或发送审核回复前停在人工审批闸门。',
    templateDocPath: 'templates/app-store-review-and-submission.md',
  },
]

export function listScenarioTemplates(filter?: {
  readonly category?: ReleaseScenarioTemplate['category']
  readonly platform?: ReleasePlatform
}): readonly ReleaseScenarioTemplate[] {
  return RELEASE_SCENARIO_TEMPLATES.filter((tpl) => {
    if (filter?.category && tpl.category !== filter.category) return false
    if (filter?.platform && !tpl.supportedPlatforms.includes(filter.platform)) {
      return false
    }
    return true
  })
}

export function getScenarioTemplate(id: string): ReleaseScenarioTemplate | undefined {
  return RELEASE_SCENARIO_TEMPLATES.find((tpl) => tpl.id === id)
}
