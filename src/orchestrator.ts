import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
import {
  DEFAULT_PLATFORM_NODES,
  DEFAULT_PLATFORM_TARGETS,
  getScenarioTemplate,
  RELEASE_SCENARIO_TEMPLATES,
} from './templates.js'
import type {
  OptionalReleaseCapabilities,
  PlatformArtifact,
  PlatformBuildStatus,
  PlatformRunState,
  ReleaseAgentLoopConfig,
  ReleaseChannel,
  ReleaseLoopStatus,
  ReleasePlatform,
  ReleaseRunCounts,
  ReleaseRunRecord,
  ReleaseRunStatus,
} from './types.js'

const ALL_PLATFORMS: readonly ReleasePlatform[] = [
  'macos',
  'ios',
  'android',
  'windows',
  'linux',
]

const SHA256_HEX_RE = /^[a-f0-9]{64}$/i

const ALLOWED_TRANSITIONS: Readonly<Record<ReleaseRunStatus, readonly ReleaseRunStatus[]>> = {
  preflight: ['building', 'testing', 'failed'],
  building: ['testing', 'awaiting_human_approval', 'failed'],
  testing: ['awaiting_human_approval', 'building', 'failed'],
  awaiting_human_approval: ['publishing', 'testing', 'failed'],
  publishing: ['verifying', 'released', 'failed'],
  verifying: ['released', 'failed'],
  released: [],
  failed: ['preflight', 'building', 'testing'],
}

export class ReleaseOrchestratorError extends Error {
  readonly statusCode: number
  readonly code: string

  constructor(message: string, statusCode = 400, code = 'release_error') {
    super(message)
    this.name = 'ReleaseOrchestratorError'
    this.statusCode = statusCode
    this.code = code
  }
}

export interface CreateReleaseRunInput {
  readonly templateId?: string
  readonly appRepo: string
  readonly version: string
  readonly buildNumber: number
  readonly tag?: string
  readonly platforms?: readonly ReleasePlatform[]
  readonly channels?: readonly ReleaseChannel[]
  readonly complianceNotes?: readonly string[]
}

export interface UpdatePlatformInput {
  readonly runId: string
  readonly platform: ReleasePlatform
  readonly status: PlatformBuildStatus
  readonly artifacts?: readonly PlatformArtifact[]
  readonly testSummary?: string
  readonly storeCompliancePassed?: boolean
  readonly lastError?: string
}

export interface TransitionRunInput {
  readonly runId: string
  readonly status?: ReleaseRunStatus
  readonly humanApproved?: boolean
  readonly distributionPrUrl?: string
  readonly complianceNotes?: readonly string[]
  readonly lastError?: string
}

export interface WriteReleaseReportInput {
  readonly runId: string
  readonly summary: string
  readonly extraNotes?: readonly string[]
}

export interface ReleaseOrchestratorDeps {
  readonly nowFn?: () => Date
  readonly idFn?: () => string
}

/**
 * Redacts common secret / token patterns before persisting Markdown release reports.
 */
export function redactSecrets(input: string): string {
  return input
    .replace(/Bearer\s+[A-Za-z0-9._\-+/=]{8,}/gi, 'Bearer [REDACTED]')
    .replace(/\b(gh[opusr]_[A-Za-z0-9_]{12,})\b/g, '[REDACTED_GITHUB_TOKEN]')
    .replace(/\b(hvs\.[A-Za-z0-9._-]{12,})\b/g, '[REDACTED_VAULT_TOKEN]')
    .replace(
      /(password|token|secret|api[_-]?key|keystore[_-]?pass)\s*[:=]\s*['"]?([^\s'"\n]{4,})['"]?/gi,
      '$1=[REDACTED]',
    )
    .replace(/-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g, '[REDACTED_PRIVATE_KEY]')
}

interface PersistedRunsStore {
  readonly version: 1
  readonly runs: readonly ReleaseRunRecord[]
}

export class ReleaseOrchestrator {
  readonly #ctx: Context
  readonly #config: ReleaseAgentLoopConfig
  readonly #now: () => Date
  readonly #nextId: () => string
  #runs: ReleaseRunRecord[] = []
  #loaded = false

  constructor(
    ctx: Context,
    config: ReleaseAgentLoopConfig = {},
    deps: ReleaseOrchestratorDeps = {},
  ) {
    this.#ctx = ctx
    this.#config = config
    this.#now = deps.nowFn ?? (() => new Date())
    this.#nextId =
      deps.idFn ??
      (() => `rel_${this.#now().getTime().toString(36)}_${Math.random().toString(36).slice(2, 7)}`)
  }

  get dshHome(): string {
    const raw = this.#config.dshHome?.trim()
    return raw ? raw : join(homedir(), '.dsh')
  }

  get dataDir(): string {
    return join(this.dshHome, 'release-agent-loop')
  }

  get storePath(): string {
    return join(this.dataDir, 'runs.json')
  }

  get reportsDir(): string {
    return join(this.dataDir, this.#config.reportsDir ?? 'release-reports')
  }

  getOptionalService<T = unknown>(serviceName: string): T | undefined {
    try {
      const ctxRecord = this.#ctx as unknown as {
        get?: (key: string) => unknown
        [key: string]: unknown
      }
      if (typeof ctxRecord.get === 'function') {
        const svc = ctxRecord.get(serviceName)
        if (svc !== undefined) return svc as T
      }
      return ctxRecord[serviceName] as T | undefined
    } catch {
      return undefined
    }
  }

  discoverCapabilities(): OptionalReleaseCapabilities {
    return {
      subagentAcp: Boolean(this.getOptionalService('subagentAcp')),
      workbenchAnalytics: Boolean(this.getOptionalService('workbenchAnalytics')),
      connectorOwl: Boolean(this.getOptionalService('connectorOwl')),
      schedule: Boolean(this.getOptionalService('schedule')),
    }
  }

  async #ensureLoaded(): Promise<void> {
    if (this.#loaded) return
    this.#loaded = true
    try {
      const raw = await readFile(this.storePath, 'utf8')
      const parsed = JSON.parse(raw) as Partial<PersistedRunsStore>
      if (Array.isArray(parsed.runs)) {
        this.#runs = parsed.runs as ReleaseRunRecord[]
      }
    } catch {
      this.#runs = []
    }
  }

  async #persist(): Promise<void> {
    await mkdir(this.dataDir, { recursive: true })
    const payload: PersistedRunsStore = {
      version: 1,
      runs: this.#runs,
    }
    await writeFile(this.storePath, JSON.stringify(payload, null, 2), 'utf8')
  }

  #computeCounts(): ReleaseRunCounts {
    const counts = {
      total: this.#runs.length,
      preflight: 0,
      building: 0,
      testing: 0,
      awaiting_human_approval: 0,
      publishing: 0,
      verifying: 0,
      released: 0,
      failed: 0,
    }
    for (const run of this.#runs) {
      counts[run.status] += 1
    }
    return counts
  }

  async getStatus(): Promise<ReleaseLoopStatus> {
    await this.#ensureLoaded()
    return {
      capabilities: this.discoverCapabilities(),
      counts: this.#computeCounts(),
      templatesCount: RELEASE_SCENARIO_TEMPLATES.length,
      recentRuns: [...this.#runs]
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, 10),
    }
  }

  async listRuns(filter?: {
    readonly status?: ReleaseRunStatus
    readonly appRepo?: string
  }): Promise<{ readonly runs: readonly ReleaseRunRecord[]; readonly counts: ReleaseRunCounts }> {
    await this.#ensureLoaded()
    const filtered = this.#runs.filter((run) => {
      if (filter?.status && run.status !== filter.status) return false
      if (filter?.appRepo && run.appRepo !== filter.appRepo) return false
      return true
    })
    return {
      runs: [...filtered].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
      counts: this.#computeCounts(),
    }
  }

  async getRun(runId: string): Promise<ReleaseRunRecord | undefined> {
    await this.#ensureLoaded()
    return this.#runs.find((run) => run.id === runId)
  }

  async createRun(input: CreateReleaseRunInput): Promise<ReleaseRunRecord> {
    await this.#ensureLoaded()

    const appRepo = input.appRepo.trim()
    const version = input.version.trim().replace(/^v/, '')
    if (!appRepo) {
      throw new ReleaseOrchestratorError('appRepo is required', 400, 'invalid_app_repo')
    }
    if (!/^\d+\.\d+\.\d+$/.test(version)) {
      throw new ReleaseOrchestratorError(
        `version must be SemVer X.Y.Z, got "${input.version}"`,
        400,
        'invalid_version',
      )
    }
    if (!Number.isInteger(input.buildNumber) || input.buildNumber <= 0) {
      throw new ReleaseOrchestratorError(
        `buildNumber must be a positive integer, got "${input.buildNumber}"`,
        400,
        'invalid_build_number',
      )
    }

    const templateId = input.templateId?.trim() || 'release-closed-loop'
    const template = getScenarioTemplate(templateId)
    if (!template) {
      throw new ReleaseOrchestratorError(
        `Unknown scenario template "${templateId}"`,
        400,
        'unknown_template',
      )
    }

    const tag = input.tag?.trim() || `v${version}-${input.buildNumber}`

    // Immutable release guard: never reuse an already released tag or buildNumber for the same repo.
    const conflict = this.#runs.find(
      (existing) =>
        existing.appRepo === appRepo &&
        existing.status === 'released' &&
        (existing.tag === tag ||
          (existing.version === version && existing.buildNumber === input.buildNumber)),
    )
    if (conflict) {
      throw new ReleaseOrchestratorError(
        `Immutable release conflict: ${appRepo} already released ${conflict.tag} (build ${conflict.buildNumber}). Increment buildNumber to create a new release.`,
        409,
        'immutable_release_conflict',
      )
    }

    const requestedPlatforms =
      input.platforms && input.platforms.length > 0
        ? input.platforms
        : template.supportedPlatforms.length > 0
          ? template.supportedPlatforms
          : ALL_PLATFORMS

    const nowIso = this.#now().toISOString()
    const platforms: Partial<Record<ReleasePlatform, PlatformRunState>> = {}
    for (const platform of requestedPlatforms) {
      platforms[platform] = {
        platform,
        node: DEFAULT_PLATFORM_NODES[platform],
        status: 'pending',
        targets: [...DEFAULT_PLATFORM_TARGETS[platform]],
        artifacts: [],
        updatedAt: nowIso,
      }
    }

    const record: ReleaseRunRecord = {
      id: this.#nextId(),
      templateId,
      appRepo,
      version,
      buildNumber: input.buildNumber,
      tag,
      status: 'preflight',
      platforms,
      channels:
        input.channels && input.channels.length > 0
          ? [...input.channels]
          : [...template.defaultChannels],
      complianceNotes: input.complianceNotes ? [...input.complianceNotes] : [],
      createdAt: nowIso,
      updatedAt: nowIso,
    }

    this.#runs = [...this.#runs, record]
    await this.#persist()
    return record
  }

  async updatePlatform(input: UpdatePlatformInput): Promise<ReleaseRunRecord> {
    await this.#ensureLoaded()
    const index = this.#runs.findIndex((run) => run.id === input.runId)
    if (index < 0) {
      throw new ReleaseOrchestratorError(`Release run "${input.runId}" not found`, 404, 'run_not_found')
    }
    const existing = this.#runs[index]
    const currentPlatform = existing.platforms[input.platform]
    if (!currentPlatform) {
      throw new ReleaseOrchestratorError(
        `Platform "${input.platform}" is not part of release run "${input.runId}"`,
        400,
        'platform_not_in_run',
      )
    }

    const artifacts = input.artifacts ?? currentPlatform.artifacts
    for (const artifact of artifacts) {
      if (!SHA256_HEX_RE.test(artifact.sha256.trim())) {
        throw new ReleaseOrchestratorError(
          `Artifact "${artifact.fileName}" has invalid SHA256 digest`,
          400,
          'invalid_sha256',
        )
      }
    }

    const nowIso = this.#now().toISOString()
    const updatedPlatform: PlatformRunState = {
      ...currentPlatform,
      status: input.status,
      artifacts: artifacts.map((a) => ({ ...a, sha256: a.sha256.trim().toLowerCase() })),
      ...(input.testSummary !== undefined ? { testSummary: input.testSummary } : {}),
      ...(input.storeCompliancePassed !== undefined
        ? { storeCompliancePassed: input.storeCompliancePassed }
        : {}),
      ...(input.lastError !== undefined ? { lastError: input.lastError } : {}),
      updatedAt: nowIso,
    }

    const updatedPlatforms: Partial<Record<ReleasePlatform, PlatformRunState>> = {
      ...existing.platforms,
      [input.platform]: updatedPlatform,
    }

    const states = Object.values(updatedPlatforms).filter(
      (s): s is PlatformRunState => Boolean(s),
    )

    let nextStatus = existing.status
    let lastError = existing.lastError
    if (input.status === 'failed') {
      nextStatus = 'failed'
      lastError = input.lastError ?? `${input.platform} failed`
    } else if (states.every((s) => s.status === 'passed' || s.status === 'skipped')) {
      if (existing.status === 'preflight' || existing.status === 'building' || existing.status === 'testing') {
        nextStatus = 'awaiting_human_approval'
      }
    } else if (states.some((s) => s.status === 'testing') && existing.status === 'preflight') {
      nextStatus = 'testing'
    } else if (states.some((s) => s.status === 'building' || s.status === 'passed') && existing.status === 'preflight') {
      nextStatus = 'building'
    }

    const updated: ReleaseRunRecord = {
      ...existing,
      status: nextStatus,
      platforms: updatedPlatforms,
      ...(lastError !== undefined ? { lastError } : {}),
      updatedAt: nowIso,
    }

    this.#runs = [
      ...this.#runs.slice(0, index),
      updated,
      ...this.#runs.slice(index + 1),
    ]
    await this.#persist()
    return updated
  }

  async transitionRun(input: TransitionRunInput): Promise<ReleaseRunRecord> {
    await this.#ensureLoaded()
    const index = this.#runs.findIndex((run) => run.id === input.runId)
    if (index < 0) {
      throw new ReleaseOrchestratorError(`Release run "${input.runId}" not found`, 404, 'run_not_found')
    }
    const existing = this.#runs[index]
    const targetStatus = input.status ?? existing.status

    if (targetStatus !== existing.status) {
      const allowed = ALLOWED_TRANSITIONS[existing.status]
      if (!allowed.includes(targetStatus)) {
        throw new ReleaseOrchestratorError(
          `Invalid transition from "${existing.status}" to "${targetStatus}"`,
          409,
          'invalid_transition',
        )
      }
    }

    const requireApproval = this.#config.requireHumanApproval ?? true
    if (
      requireApproval &&
      (targetStatus === 'publishing' || targetStatus === 'released') &&
      existing.status === 'awaiting_human_approval' &&
      input.humanApproved !== true
    ) {
      throw new ReleaseOrchestratorError(
        'Human operator approval (humanApproved: true) is required before publishing or releasing.',
        403,
        'human_approval_required',
      )
    }

    const nowIso = this.#now().toISOString()
    const updated: ReleaseRunRecord = {
      ...existing,
      status: targetStatus,
      ...(input.distributionPrUrl !== undefined
        ? { distributionPrUrl: input.distributionPrUrl }
        : {}),
      ...(input.complianceNotes !== undefined
        ? { complianceNotes: [...input.complianceNotes] }
        : {}),
      ...(input.lastError !== undefined ? { lastError: input.lastError } : {}),
      updatedAt: nowIso,
    }

    this.#runs = [
      ...this.#runs.slice(0, index),
      updated,
      ...this.#runs.slice(index + 1),
    ]
    await this.#persist()
    return updated
  }

  async writeReleaseReport(input: WriteReleaseReportInput): Promise<{
    readonly reportPath: string
    readonly markdown: string
  }> {
    await this.#ensureLoaded()
    const run = this.#runs.find((r) => r.id === input.runId)
    if (!run) {
      throw new ReleaseOrchestratorError(`Release run "${input.runId}" not found`, 404, 'run_not_found')
    }

    const lines: string[] = [
      `# Release Report: ${run.appRepo} ${run.tag}`,
      '',
      `- **Run ID**: \`${run.id}\``,
      `- **Template**: \`${run.templateId}\``,
      `- **Version / Build**: \`${run.version}+${run.buildNumber}\``,
      `- **Status**: \`${run.status}\``,
      `- **Channels**: ${run.channels.join(', ')}`,
      ...(run.distributionPrUrl ? [`- **Distribution PR**: ${run.distributionPrUrl}`] : []),
      '',
      '## Summary',
      '',
      redactSecrets(input.summary.trim()),
      '',
      '## 5-Platform Build & Test Matrix',
      '',
      '| Platform | Node | Status | Targets | Artifacts (SHA256) |',
      '| --- | --- | --- | --- | --- |',
    ]

    for (const platform of ALL_PLATFORMS) {
      const state = run.platforms[platform]
      if (!state) continue
      const artifactText =
        state.artifacts.length > 0
          ? state.artifacts.map((a) => `${a.fileName} (${a.sha256.slice(0, 12)}…)`).join(', ')
          : '—'
      lines.push(
        `| ${platform} | ${state.node} | ${state.status} | ${state.targets.join(', ')} | ${redactSecrets(artifactText)} |`,
      )
    }

    if (run.complianceNotes.length > 0 || (input.extraNotes && input.extraNotes.length > 0)) {
      lines.push('', '## Compliance & Verification Notes', '')
      for (const note of [...run.complianceNotes, ...(input.extraNotes ?? [])]) {
        lines.push(`- ${redactSecrets(note)}`)
      }
    }

    const markdown = `${lines.join('\n')}\n`
    await mkdir(this.reportsDir, { recursive: true })
    const reportPath = join(this.reportsDir, `${run.id}.md`)
    await writeFile(reportPath, markdown, 'utf8')
    return { reportPath, markdown }
  }
}
