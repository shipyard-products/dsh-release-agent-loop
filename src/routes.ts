import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Context } from '@deepseek-ai/cordis'
import { ReleaseOrchestratorError, type ReleaseOrchestrator } from './orchestrator.js'
import { listScenarioTemplates, RELEASE_TOOL_POLICIES } from './templates.js'
import type { ReleasePlatform, ReleaseRunStatus } from './types.js'

interface WebRouteLike {
  readonly kind: 'exact'
  readonly path: string
  readonly handler: (req: IncomingMessage, res: ServerResponse) => Promise<void> | void
}

interface WebServerLike {
  register?(route: WebRouteLike): () => void
}

const MAX_BODY_BYTES = 256 * 1024

function sendJson(res: ServerResponse, statusCode: number, body: unknown): void {
  res.statusCode = statusCode
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.end(JSON.stringify(body))
}

function sendError(res: ServerResponse, error: unknown): void {
  if (error instanceof ReleaseOrchestratorError) {
    sendJson(res, error.statusCode, { error: error.message, code: error.code })
    return
  }
  sendJson(res, 500, {
    error: error instanceof Error ? error.message : String(error),
  })
}

function parseQuery(rawUrl: string | undefined): URLSearchParams {
  if (!rawUrl) return new URLSearchParams()
  try {
    return new URL(rawUrl, 'http://127.0.0.1').searchParams
  } catch {
    return new URLSearchParams()
  }
}

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = []
  let total = 0
  for await (const chunk of req) {
    const buf = typeof chunk === 'string' ? Buffer.from(chunk, 'utf8') : (chunk as Buffer)
    total += buf.length
    if (total > MAX_BODY_BYTES) {
      throw new ReleaseOrchestratorError('Request payload exceeds 256 KB limit', 413, 'payload_too_large')
    }
    chunks.push(buf)
  }
  const text = Buffer.concat(chunks).toString('utf8').trim()
  if (!text) return {}
  try {
    const parsed = JSON.parse(text) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new ReleaseOrchestratorError('Request body must be a JSON object', 400, 'invalid_json')
    }
    return parsed as Record<string, unknown>
  } catch (err) {
    if (err instanceof ReleaseOrchestratorError) throw err
    throw new ReleaseOrchestratorError('Invalid JSON payload', 400, 'invalid_json')
  }
}

export function applyReleaseAgentLoopRoutes(
  ctx: Context,
  orchestrator: ReleaseOrchestrator,
): () => void {
  const webServer = (ctx as unknown as { get?: (k: string) => unknown }).get?.('webServer') as
    | WebServerLike
    | undefined
  if (!webServer || typeof webServer.register !== 'function') {
    return () => {}
  }

  const disposers: Array<() => void> = []

  disposers.push(
    webServer.register({
      kind: 'exact',
      path: '/api/release-agent-loop/status',
      handler: async (req, res) => {
        if ((req.method ?? 'GET').toUpperCase() !== 'GET') {
          sendJson(res, 405, { error: 'Method not allowed' })
          return
        }
        try {
          sendJson(res, 200, await orchestrator.getStatus())
        } catch (err) {
          sendError(res, err)
        }
      },
    }),
  )

  disposers.push(
    webServer.register({
      kind: 'exact',
      path: '/api/release-agent-loop/templates',
      handler: async (req, res) => {
        if ((req.method ?? 'GET').toUpperCase() !== 'GET') {
          sendJson(res, 405, { error: 'Method not allowed' })
          return
        }
        const query = parseQuery(req.url)
        const category = query.get('category') ?? undefined
        const platform = (query.get('platform') as ReleasePlatform | null) ?? undefined
        const templates = listScenarioTemplates({
          category: category as
            | 'full-loop'
            | 'build'
            | 'compliance'
            | 'distribution'
            | 'hotfix'
            | undefined,
          platform,
        })
        sendJson(res, 200, {
          count: templates.length,
          templates,
          toolPolicies: RELEASE_TOOL_POLICIES,
        })
      },
    }),
  )

  disposers.push(
    webServer.register({
      kind: 'exact',
      path: '/api/release-agent-loop/runs',
      handler: async (req, res) => {
        const method = (req.method ?? 'GET').toUpperCase()
        try {
          if (method === 'GET') {
            const query = parseQuery(req.url)
            const status = (query.get('status') as ReleaseRunStatus | null) ?? undefined
            const appRepo = query.get('appRepo') ?? undefined
            sendJson(res, 200, await orchestrator.listRuns({ status, appRepo }))
            return
          }
          if (method === 'POST') {
            const body = await readJsonBody(req)
            const run = await orchestrator.createRun({
              templateId: typeof body.templateId === 'string' ? body.templateId : undefined,
              appRepo: typeof body.appRepo === 'string' ? body.appRepo : '',
              version: typeof body.version === 'string' ? body.version : '',
              buildNumber: Number(body.buildNumber),
              tag: typeof body.tag === 'string' ? body.tag : undefined,
              platforms: Array.isArray(body.platforms)
                ? (body.platforms as ReleasePlatform[])
                : undefined,
            })
            sendJson(res, 201, { run })
            return
          }
          sendJson(res, 405, { error: 'Method not allowed' })
        } catch (err) {
          sendError(res, err)
        }
      },
    }),
  )

  disposers.push(
    webServer.register({
      kind: 'exact',
      path: '/api/release-agent-loop/runs/transition',
      handler: async (req, res) => {
        if ((req.method ?? 'GET').toUpperCase() !== 'POST') {
          sendJson(res, 405, { error: 'Method not allowed' })
          return
        }
        try {
          const body = await readJsonBody(req)
          const run = await orchestrator.transitionRun({
            runId: typeof body.runId === 'string' ? body.runId : '',
            status: typeof body.status === 'string' ? (body.status as ReleaseRunStatus) : undefined,
            humanApproved: body.humanApproved === true,
            distributionPrUrl:
              typeof body.distributionPrUrl === 'string' ? body.distributionPrUrl : undefined,
            lastError: typeof body.lastError === 'string' ? body.lastError : undefined,
          })
          sendJson(res, 200, { run })
        } catch (err) {
          sendError(res, err)
        }
      },
    }),
  )

  return () => {
    for (const dispose of disposers) {
      dispose()
    }
  }
}
