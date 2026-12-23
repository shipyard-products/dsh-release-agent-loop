import type { Context } from '@deepseek-ai/cordis'
import type { ReleaseOrchestrator } from './orchestrator.js'
import { listScenarioTemplates } from './templates.js'
import type {
  PlatformArtifact,
  PlatformBuildStatus,
  ReleaseChannel,
  ReleasePlatform,
} from './types.js'

interface ToolOutputBlock {
  type: string
  [key: string]: unknown
}

interface ToolDefinitionLike {
  name: string
  description: string
  parameters: Record<string, unknown>
  output: {
    schema: Record<string, unknown>
    render: (args: Record<string, unknown>, value: unknown) => ToolOutputBlock[]
  }
  execute: (input: Record<string, unknown>, execution?: unknown) => Promise<unknown>
}

interface ToolRegistryLike {
  register?(definition: ToolDefinitionLike): () => void
}

function createJsonToolOutput() {
  return {
    schema: {},
    render: (_args: Record<string, unknown>, value: unknown): ToolOutputBlock[] => {
      const text =
        typeof value === 'string'
          ? value
          : value === null || value === undefined
            ? ''
            : JSON.stringify(value, null, 2)
      return [{ type: 'text', text }]
    },
  }
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value
    .filter((entry): entry is string => typeof entry === 'string')
    .map((entry) => entry.trim())
    .filter(Boolean)
}

export function applyReleaseAgentLoopTools(
  ctx: Context,
  orchestrator: ReleaseOrchestrator,
): () => void {
  const registry = (ctx as unknown as { get?: (k: string) => unknown }).get?.('tools') as
    | ToolRegistryLike
    | undefined
  if (!registry || typeof registry.register !== 'function') {
    return () => {}
  }

  const disposers: Array<() => void> = []

  disposers.push(
    registry.register({
      name: 'release_preflight_check',
      description:
        'Inspect host capability readiness (subagentAcp, workbenchAnalytics, connectorOwl, schedule), active release counts, and available AgentTeams release templates.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {},
      },
      output: createJsonToolOutput(),
      execute: async () => {
        const status = await orchestrator.getStatus()
        const templates = listScenarioTemplates()
        return {
          ...status,
          templateIds: templates.map((t) => t.id),
          platformsCovered: ['macos', 'ios', 'android', 'windows', 'linux'],
        }
      },
    }),
  )

  disposers.push(
    registry.register({
      name: 'release_list_templates',
      description:
        'List the AgentTeams Scenario Template Catalog for multi-platform build, test, store compliance, distribution reconciliation, and hotfix regression.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          category: {
            type: 'string',
            enum: ['full-loop', 'build', 'compliance', 'distribution', 'hotfix'],
          },
          platform: {
            type: 'string',
            enum: ['macos', 'ios', 'android', 'windows', 'linux'],
          },
        },
      },
      output: createJsonToolOutput(),
      execute: async (input) => {
        const category = typeof input.category === 'string' ? input.category : undefined
        const platform = typeof input.platform === 'string' ? input.platform : undefined
        const templates = listScenarioTemplates({
          category: category as
            | 'full-loop'
            | 'build'
            | 'compliance'
            | 'distribution'
            | 'hotfix'
            | undefined,
          platform: platform as ReleasePlatform | undefined,
        })
        return {
          count: templates.length,
          templates,
        }
      },
    }),
  )

  disposers.push(
    registry.register({
      name: 'release_create_run',
      description:
        'Create a new tracked multi-platform build/test/release run from an AgentTeams scenario template, enforcing immutable version+build+tag guards.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        required: ['appRepo', 'version', 'buildNumber'],
        properties: {
          templateId: { type: 'string' },
          appRepo: { type: 'string' },
          version: { type: 'string' },
          buildNumber: { type: 'number' },
          tag: { type: 'string' },
          platforms: { type: 'array', items: { type: 'string' } },
          channels: { type: 'array', items: { type: 'string' } },
          complianceNotes: { type: 'array', items: { type: 'string' } },
        },
      },
      output: createJsonToolOutput(),
      execute: async (input) => {
        return orchestrator.createRun({
          templateId: typeof input.templateId === 'string' ? input.templateId : undefined,
          appRepo: String(input.appRepo ?? ''),
          version: String(input.version ?? ''),
          buildNumber: Number(input.buildNumber),
          tag: typeof input.tag === 'string' ? input.tag : undefined,
          platforms: toStringArray(input.platforms) as ReleasePlatform[],
          channels: toStringArray(input.channels) as ReleaseChannel[],
          complianceNotes: toStringArray(input.complianceNotes),
        })
      },
    }),
  )

  disposers.push(
    registry.register({
      name: 'release_update_platform',
      description:
        'Record build/test progress, artifact SHA256 digests, and store compliance verification for a single platform (macos, ios, android, windows, linux) in a release run.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        required: ['runId', 'platform', 'status'],
        properties: {
          runId: { type: 'string' },
          platform: {
            type: 'string',
            enum: ['macos', 'ios', 'android', 'windows', 'linux'],
          },
          status: {
            type: 'string',
            enum: ['pending', 'building', 'testing', 'passed', 'failed', 'skipped'],
          },
          artifacts: { type: 'array', items: { type: 'object' } },
          testSummary: { type: 'string' },
          storeCompliancePassed: { type: 'boolean' },
          lastError: { type: 'string' },
        },
      },
      output: createJsonToolOutput(),
      execute: async (input) => {
        const rawArtifacts = Array.isArray(input.artifacts)
          ? (input.artifacts as PlatformArtifact[])
          : undefined
        return orchestrator.updatePlatform({
          runId: String(input.runId ?? ''),
          platform: input.platform as ReleasePlatform,
          status: input.status as PlatformBuildStatus,
          artifacts: rawArtifacts,
          testSummary: typeof input.testSummary === 'string' ? input.testSummary : undefined,
          storeCompliancePassed:
            typeof input.storeCompliancePassed === 'boolean'
              ? input.storeCompliancePassed
              : undefined,
          lastError: typeof input.lastError === 'string' ? input.lastError : undefined,
        })
      },
    }),
  )

  disposers.push(
    registry.register({
      name: 'release_write_report',
      description:
        'Generate and persist a secret-redacted Markdown release & verification report summarizing the 5-platform build/test matrix and SHA256 digests.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        required: ['runId', 'summary'],
        properties: {
          runId: { type: 'string' },
          summary: { type: 'string' },
          extraNotes: { type: 'array', items: { type: 'string' } },
        },
      },
      output: createJsonToolOutput(),
      execute: async (input) => {
        return orchestrator.writeReleaseReport({
          runId: String(input.runId ?? ''),
          summary: String(input.summary ?? ''),
          extraNotes: toStringArray(input.extraNotes),
        })
      },
    }),
  )

  disposers.push(
    registry.register({
      name: 'release_get_status',
      description:
        'Read the current multi-platform release orchestrator status, recent runs, or a single run record by runId.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          runId: { type: 'string' },
        },
      },
      output: createJsonToolOutput(),
      execute: async (input) => {
        if (typeof input.runId === 'string' && input.runId.trim()) {
          return {
            run: await orchestrator.getRun(input.runId.trim()),
          }
        }
        return orchestrator.getStatus()
      },
    }),
  )

  return () => {
    for (const dispose of disposers) {
      dispose()
    }
  }
}
