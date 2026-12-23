import { Context, Service } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'
import {
  ReleaseOrchestrator,
  type CreateReleaseRunInput,
  type ReleaseOrchestratorDeps,
  type TransitionRunInput,
  type UpdatePlatformInput,
  type WriteReleaseReportInput,
} from './orchestrator.js'
import { applyReleaseAgentLoopRoutes } from './routes.js'
import { applyReleaseAgentLoopTools } from './tools.js'
import type {
  OptionalReleaseCapabilities,
  ReleaseAgentLoopConfig,
  ReleaseLoopStatus,
  ReleaseRunCounts,
  ReleaseRunRecord,
  ReleaseRunStatus,
} from './types.js'

export * from './types.js'
export * from './templates.js'
export * from './orchestrator.js'
export * from './routes.js'
export * from './tools.js'

export const name = '@ai-workspace-lab/dsh-release-agent-loop'
export const inject: string[] = []

export const Config = z.object({
  dshHome: z.string().default(''),
  workspaceRoot: z.string().default(''),
  defaultDistributionRepo: z.string().default('ai-workspace-lab/distribution'),
  reportsDir: z.const('release-reports').default('release-reports'),
  requireHumanApproval: z.boolean().default(true),
  minPlatformsForFullRelease: z.number().default(5),
})

export class ReleaseAgentLoopService extends Service {
  readonly #orchestrator: ReleaseOrchestrator

  constructor(
    ctx: Context,
    config: ReleaseAgentLoopConfig = {},
    deps: ReleaseOrchestratorDeps = {},
  ) {
    super(ctx, 'releaseAgentLoop')
    this.#orchestrator = new ReleaseOrchestrator(ctx, config, deps)
  }

  get orchestrator(): ReleaseOrchestrator {
    return this.#orchestrator
  }

  discoverCapabilities(): OptionalReleaseCapabilities {
    return this.#orchestrator.discoverCapabilities()
  }

  getStatus(): Promise<ReleaseLoopStatus> {
    return this.#orchestrator.getStatus()
  }

  listRuns(filter?: {
    readonly status?: ReleaseRunStatus
    readonly appRepo?: string
  }): Promise<{ readonly runs: readonly ReleaseRunRecord[]; readonly counts: ReleaseRunCounts }> {
    return this.#orchestrator.listRuns(filter)
  }

  getRun(runId: string): Promise<ReleaseRunRecord | undefined> {
    return this.#orchestrator.getRun(runId)
  }

  createRun(input: CreateReleaseRunInput): Promise<ReleaseRunRecord> {
    return this.#orchestrator.createRun(input)
  }

  updatePlatform(input: UpdatePlatformInput): Promise<ReleaseRunRecord> {
    return this.#orchestrator.updatePlatform(input)
  }

  transitionRun(input: TransitionRunInput): Promise<ReleaseRunRecord> {
    return this.#orchestrator.transitionRun(input)
  }

  writeReleaseReport(input: WriteReleaseReportInput): Promise<{
    readonly reportPath: string
    readonly markdown: string
  }> {
    return this.#orchestrator.writeReleaseReport(input)
  }
}

export function apply(
  ctx: Context,
  config: ReleaseAgentLoopConfig = {},
  deps: ReleaseOrchestratorDeps = {},
): void {
  const service = new ReleaseAgentLoopService(ctx, config, deps)
  const injectFn = (
    ctx as unknown as {
      inject?: (deps: string[], cb: (c: Context) => void) => void
    }
  ).inject

  if (typeof injectFn === 'function') {
    injectFn.call(ctx, ['webServer'], (serverCtx: Context) => {
      const dispose = applyReleaseAgentLoopRoutes(serverCtx, service.orchestrator)
      serverCtx.effect(() => dispose, 'dsh-release-agent-loop: webServer')
    })

    injectFn.call(ctx, ['tools'], (toolsCtx: Context) => {
      const disposeTools = applyReleaseAgentLoopTools(toolsCtx, service.orchestrator)
      toolsCtx.effect(() => disposeTools, 'dsh-release-agent-loop: tools')
    })
  }
}
