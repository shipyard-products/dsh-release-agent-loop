import { useCallback, useEffect, useState, type ReactElement } from 'react'
import { RELEASE_SCENARIO_TEMPLATES } from '../templates.js'
import type {
  ReleaseLoopStatus,
  ReleasePlatform,
  ReleaseScenarioTemplate,
} from '../types.js'
import {
  createDryRunRelease,
  fetchReleaseStatus,
  fetchScenarioTemplates,
} from './transport.js'

export interface ReleaseTeamsSectionProps {
  readonly onStartSession?: (prompt: string) => void
}

const PLATFORM_LABELS: Readonly<Record<ReleasePlatform, string>> = {
  macos: 'macOS',
  ios: 'iOS',
  android: 'Android',
  windows: 'Windows',
  linux: 'Linux',
}

export function ReleaseTeamsSection(props: ReleaseTeamsSectionProps): ReactElement {
  const [status, setStatus] = useState<ReleaseLoopStatus | null>(null)
  const [templates, setTemplates] = useState<readonly ReleaseScenarioTemplate[]>(
    RELEASE_SCENARIO_TEMPLATES,
  )
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    try {
      const [nextStatus, tplRes] = await Promise.all([
        fetchReleaseStatus(),
        fetchScenarioTemplates(),
      ])
      setStatus(nextStatus)
      if (tplRes.templates.length > 0) {
        setTemplates(tplRes.templates)
      }
    } catch {
      // Fall back to static template catalog when server routes are inactive.
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const handleLaunchTemplate = async (tpl: ReleaseScenarioTemplate): Promise<void> => {
    props.onStartSession?.(tpl.starterPrompt)
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(tpl.starterPrompt).catch(() => undefined)
    }
    setNotice(`Selected template "${tpl.id}" and copied /agent-teams starter prompt.`)
  }

  const handleCreateDryRun = async (): Promise<void> => {
    setBusy(true)
    setNotice(null)
    try {
      const run = await createDryRunRelease({
        templateId: 'release-closed-loop',
        appRepo: 'ai-workspace-xstream/xconnect-app',
        version: '1.1.5',
        buildNumber: Math.max(24, (status?.counts.total ?? 0) + 24),
      })
      setNotice(`Initialized 5-platform release run ${run.id} (${run.tag}).`)
      await refresh()
    } catch (err) {
      setNotice(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  const caps = status?.capabilities

  return (
    <section className="dsh-release-loop-card" data-testid="release-teams-section">
      <div className="dsh-release-loop-header">
        <div>
          <h3 className="dsh-release-loop-title">
            AgentTeams Multi-Platform Release &amp; Compliance Catalog
          </h3>
          <p className="dsh-release-loop-subtitle">
            Orchestrate macOS, iOS, Android, Windows &amp; Linux build, test, store compliance, and
            Distribution PR reconciliation.
          </p>
        </div>
        <button
          type="button"
          className="dsh-release-loop-btn"
          disabled={busy}
          onClick={() => void handleCreateDryRun()}
        >
          {busy ? 'Creating…' : 'Init 5-Platform Release Run'}
        </button>
      </div>

      <div className="dsh-release-loop-pills">
        <span className={`dsh-release-loop-pill ${caps?.subagentAcp ? 'is-ready' : ''}`}>
          ACP Subagents: {caps?.subagentAcp ? 'Ready' : 'Optional'}
        </span>
        <span className={`dsh-release-loop-pill ${caps?.workbenchAnalytics ? 'is-ready' : ''}`}>
          Workbench Kanban: {caps?.workbenchAnalytics ? 'Ready' : 'Optional'}
        </span>
        <span className="dsh-release-loop-pill is-ready">
          Templates: {templates.length}
        </span>
        <span className="dsh-release-loop-pill">
          Runs: {status?.counts.total ?? 0}
        </span>
      </div>

      {notice ? <p className="dsh-release-loop-subtitle">{notice}</p> : null}

      <div className="dsh-release-loop-grid">
        {templates.map((tpl) => (
          <div key={tpl.id} className="dsh-release-loop-tpl">
            <div className="dsh-release-loop-tpl-id">{tpl.id}</div>
            <strong>{tpl.titleZh}</strong>
            <div className="dsh-release-loop-subtitle">{tpl.summaryZh}</div>
            <div className="dsh-release-loop-pills">
              {tpl.supportedPlatforms.map((platform) => (
                <span key={platform} className="dsh-release-loop-pill">
                  {PLATFORM_LABELS[platform]}
                </span>
              ))}
            </div>
            <button
              type="button"
              className="dsh-release-loop-btn"
              onClick={() => void handleLaunchTemplate(tpl)}
            >
              Use /agent-teams --profile {tpl.id}
            </button>
          </div>
        ))}
      </div>

      {status && status.recentRuns.length > 0 ? (
        <div className="dsh-release-loop-runs">
          {status.recentRuns.slice(0, 3).map((run) => (
            <div key={run.id} className="dsh-release-loop-run">
              <div>
                <strong>{run.appRepo}</strong> · {run.tag} · <code>{run.status}</code>
              </div>
              <div className="dsh-release-loop-platforms">
                {(Object.keys(run.platforms) as ReleasePlatform[]).map((platform) => {
                  const pState = run.platforms[platform]
                  if (!pState) return null
                  return (
                    <span
                      key={platform}
                      className={`dsh-release-loop-pill ${pState.status === 'passed' ? 'is-ready' : ''}`}
                    >
                      {PLATFORM_LABELS[platform]}: {pState.status} ({pState.node})
                    </span>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  )
}
