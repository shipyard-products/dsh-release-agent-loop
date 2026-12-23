import { Readable } from 'node:stream'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Context, Service } from '@deepseek-ai/cordis'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { apply } from '../src/index.js'

interface RegisteredTool {
  name: string
  execute: (input: Record<string, unknown>) => Promise<unknown>
}

interface RegisteredRoute {
  kind: 'exact'
  path: string
  handler: (req: IncomingMessage, res: ServerResponse) => Promise<void> | void
}

function createFakeReq(method: string, url: string, body?: unknown): IncomingMessage {
  const stream = Readable.from(
    body !== undefined ? [Buffer.from(JSON.stringify(body), 'utf8')] : [],
  )
  return Object.assign(stream, {
    method,
    url,
    headers: {},
  }) as unknown as IncomingMessage
}

function createFakeRes(): ServerResponse & { statusCode: number; bodyText: string } {
  const headers = new Map<string, string>()
  let bodyText = ''
  const res = {
    statusCode: 200,
    setHeader(name: string, value: string) {
      headers.set(name.toLowerCase(), value)
      return this
    },
    end(chunk?: unknown) {
      if (chunk !== undefined) {
        bodyText += String(chunk)
      }
      return this
    },
    get bodyText() {
      return bodyText
    },
  }
  return res as unknown as ServerResponse & { statusCode: number; bodyText: string }
}

describe('Cordis plugin apply(), tools, and routes', () => {
  let tempDir: string

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'dsh-release-plugin-'))
  })

  afterEach(async () => {
    await rm(tempDir, { recursive: true, force: true })
  })

  it('registers all 6 release_* tools and 4 HTTP routes on Cordis context', async () => {
    const ctx = new Context()
    const tools = new Map<string, RegisteredTool>()
    const routes = new Map<string, RegisteredRoute>()

    class MockWebServer extends Service {
      constructor(c: Context) {
        super(c, 'webServer')
      }
      register(route: RegisteredRoute) {
        routes.set(route.path, route)
        return () => routes.delete(route.path)
      }
    }

    class MockTools extends Service {
      constructor(c: Context) {
        super(c, 'tools')
      }
      register(def: RegisteredTool) {
        tools.set(def.name, def)
        return () => tools.delete(def.name)
      }
    }

    class MockSubagentAcp extends Service {
      constructor(c: Context) {
        super(c, 'subagentAcp')
      }
    }

    ctx.plugin(MockWebServer)
    ctx.plugin(MockTools)
    ctx.plugin(MockSubagentAcp)
    apply(ctx, { dshHome: tempDir })
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect([...tools.keys()].sort()).toEqual([
      'release_create_run',
      'release_get_status',
      'release_list_templates',
      'release_preflight_check',
      'release_update_platform',
      'release_write_report',
    ])

    expect([...routes.keys()].sort()).toEqual([
      '/api/release-agent-loop/runs',
      '/api/release-agent-loop/runs/transition',
      '/api/release-agent-loop/status',
      '/api/release-agent-loop/templates',
    ])

    const preflight = (await tools.get('release_preflight_check')!.execute({})) as {
      capabilities: { subagentAcp: boolean }
      templatesCount: number
    }
    expect(preflight.capabilities.subagentAcp).toBe(true)
    expect(preflight.templatesCount).toBe(6)

    const templatesRoute = routes.get('/api/release-agent-loop/templates')!
    const tplRes = createFakeRes()
    await templatesRoute.handler(
      createFakeReq('GET', '/api/release-agent-loop/templates?category=build'),
      tplRes,
    )
    expect(tplRes.statusCode).toBe(200)
    const parsed = JSON.parse(tplRes.bodyText) as { count: number }
    expect(parsed.count).toBe(1)

    const runsRoute = routes.get('/api/release-agent-loop/runs')!
    const createRes = createFakeRes()
    await runsRoute.handler(
      createFakeReq('POST', '/api/release-agent-loop/runs', {
        templateId: 'release-closed-loop',
        appRepo: 'ai-workspace-xstream/xconnect-app',
        version: '1.1.5',
        buildNumber: 24,
      }),
      createRes,
    )
    expect(createRes.statusCode).toBe(201)
  })
})
