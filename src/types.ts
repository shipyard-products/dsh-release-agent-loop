export type ReleasePlatform = 'macos' | 'ios' | 'android' | 'windows' | 'linux'

export type ReleaseChannel =
  | 'github'
  | 'appstore'
  | 'googleplay'
  | 'msstore'
  | 's3'
  | 'r2'
  | 'distribution'

export type ExecutionNodeKind =
  | 'local-macos'
  | 'remote-linux'
  | 'remote-windows'
  | 'ci-github'

export type ReleaseRunStatus =
  | 'preflight'
  | 'building'
  | 'testing'
  | 'awaiting_human_approval'
  | 'publishing'
  | 'verifying'
  | 'released'
  | 'failed'

export type PlatformBuildStatus =
  | 'pending'
  | 'building'
  | 'testing'
  | 'passed'
  | 'failed'
  | 'skipped'

export interface PlatformArtifact {
  readonly platform: ReleasePlatform
  readonly target: string
  readonly fileName: string
  readonly sha256: string
  readonly downloadUrl?: string
  readonly channel?: ReleaseChannel
  readonly verified?: boolean
}

export interface PlatformRunState {
  readonly platform: ReleasePlatform
  readonly node: ExecutionNodeKind
  readonly status: PlatformBuildStatus
  readonly targets: readonly string[]
  readonly artifacts: readonly PlatformArtifact[]
  readonly testSummary?: string
  readonly storeCompliancePassed?: boolean
  readonly lastError?: string
  readonly updatedAt: string
}

export interface ReleaseRunRecord {
  readonly id: string
  readonly templateId: string
  readonly appRepo: string
  readonly version: string
  readonly buildNumber: number
  readonly tag: string
  readonly status: ReleaseRunStatus
  readonly platforms: Readonly<Partial<Record<ReleasePlatform, PlatformRunState>>>
  readonly channels: readonly ReleaseChannel[]
  readonly distributionPrUrl?: string
  readonly complianceNotes: readonly string[]
  readonly createdAt: string
  readonly updatedAt: string
  readonly lastError?: string
}

export interface ReleaseToolPolicy {
  readonly allow: readonly string[]
  readonly deny: readonly string[]
}

export interface ReleaseProfileMember {
  readonly name: string
  readonly role: string
  readonly model?: string
  readonly executionMode?: 'acp_readonly' | 'acp_worktree' | 'orchestrator'
  readonly toolPolicy: ReleaseToolPolicy
}

export interface ReleaseProfileTask {
  readonly id: string
  readonly title: string
  readonly assignee: string
  readonly dependsOn: readonly string[]
  readonly stage:
    | 'preflight'
    | 'build'
    | 'test_and_compliance'
    | 'human_approval'
    | 'publish_and_verify'
  readonly description: string
}

export interface ReleaseScenarioTemplate {
  readonly id: string
  readonly title: string
  readonly titleZh: string
  readonly category: 'full-loop' | 'build' | 'compliance' | 'distribution' | 'hotfix'
  readonly summary: string
  readonly summaryZh: string
  readonly captainPersona: string
  readonly protocol: string
  readonly executionPrompt: string
  readonly taskPlanning: 'seed'
  readonly supportedPlatforms: readonly ReleasePlatform[]
  readonly defaultChannels: readonly ReleaseChannel[]
  readonly members: readonly ReleaseProfileMember[]
  readonly tasks: readonly ReleaseProfileTask[]
  readonly starterPrompt: string
  readonly templateDocPath: string
}

export interface ReleaseAgentLoopConfig {
  readonly dshHome?: string
  readonly workspaceRoot?: string
  readonly defaultDistributionRepo?: string
  readonly reportsDir?: 'release-reports'
  readonly requireHumanApproval?: boolean
  readonly minPlatformsForFullRelease?: number
}

export interface OptionalReleaseCapabilities {
  readonly subagentAcp: boolean
  readonly workbenchAnalytics: boolean
  readonly connectorOwl: boolean
  readonly schedule: boolean
}

export interface ReleaseRunCounts {
  readonly total: number
  readonly preflight: number
  readonly building: number
  readonly testing: number
  readonly awaiting_human_approval: number
  readonly publishing: number
  readonly verifying: number
  readonly released: number
  readonly failed: number
}

export interface ReleaseLoopStatus {
  readonly capabilities: OptionalReleaseCapabilities
  readonly counts: ReleaseRunCounts
  readonly templatesCount: number
  readonly recentRuns: readonly ReleaseRunRecord[]
}
