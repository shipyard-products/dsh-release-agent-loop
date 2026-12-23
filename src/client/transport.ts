import type {
  ReleaseLoopStatus,
  ReleaseRunRecord,
  ReleaseScenarioTemplate,
} from '../types.js'

export interface TemplatesResponse {
  readonly count: number
  readonly templates: readonly ReleaseScenarioTemplate[]
}

export async function fetchReleaseStatus(): Promise<ReleaseLoopStatus> {
  const res = await fetch('/api/release-agent-loop/status', {
    credentials: 'same-origin',
  })
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`)
  }
  return (await res.json()) as ReleaseLoopStatus
}

export async function fetchScenarioTemplates(): Promise<TemplatesResponse> {
  const res = await fetch('/api/release-agent-loop/templates', {
    credentials: 'same-origin',
  })
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`)
  }
  return (await res.json()) as TemplatesResponse
}

export async function createDryRunRelease(input: {
  readonly templateId: string
  readonly appRepo: string
  readonly version: string
  readonly buildNumber: number
}): Promise<ReleaseRunRecord> {
  const res = await fetch('/api/release-agent-loop/runs', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  })
  const data = (await res.json()) as { run?: ReleaseRunRecord; error?: string }
  if (!res.ok || !data.run) {
    throw new Error(data.error ?? `HTTP ${res.status}`)
  }
  return data.run
}
