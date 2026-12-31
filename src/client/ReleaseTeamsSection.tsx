import { useChinese } from './locale.js'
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
  const zh = useChinese()
  const [status, setStatus] = useState<ReleaseLoopStatus | null>(null)
  const [templates, setTemplates] = useState<readonly ReleaseScenarioTemplate[]>(
    RELEASE_SCENARIO_TEMPLATES,
  )
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | readonly [string, string] | null>(null)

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
    setNotice([`已选择模板 ${tpl.id} 并复制 /agent-teams 启动提示词。`, `Selected template "${tpl.id}" and copied /agent-teams starter prompt.`])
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
      setNotice([`已初始化五平台发布任务 ${run.id}（${run.tag}）。`, `Initialized 5-platform release run ${run.id} (${run.tag}).`])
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
            {zh ? `多平台发布与合规团队` : `AgentTeams Multi-Platform Release & Compliance Catalog`}
          </h3>
          <p className="dsh-release-loop-subtitle">
            {zh ? `协调 macOS、iOS、Android、Windows 和 Linux 构建、测试、商店合规及分发 PR 对账。` : `Orchestrate macOS, iOS, Android, Windows & Linux build, test, store compliance, and Distribution PR reconciliation.`}
          </p>
        </div>
        <button
          type="button"
          className="dsh-release-loop-btn"
          disabled={busy}
          onClick={() => void handleCreateDryRun()}
        >
          {busy ? (zh ? '创建中…' : 'Creating…') : (zh ? '初始化五平台发布任务' : 'Init 5-Platform Release Run')}
        </button>
      </div>

      <div className="dsh-release-loop-pills">
        <span className={`dsh-release-loop-pill ${caps?.subagentAcp ? 'is-ready' : ''}`}>
          {zh ? `ACP 子代理：` : `ACP Subagents:`} {caps?.subagentAcp ? (zh ? '就绪' : 'Ready') : (zh ? '可选' : 'Optional')}
        </span>
        <span className={`dsh-release-loop-pill ${caps?.workbenchAnalytics ? 'is-ready' : ''}`}>
          {zh ? `工作台看板：` : `Workbench Kanban:`} {caps?.workbenchAnalytics ? (zh ? '就绪' : 'Ready') : (zh ? '可选' : 'Optional')}
        </span>
        <span className="dsh-release-loop-pill is-ready">
          {zh ? `模板数：` : `Templates:`} {templates.length}
        </span>
        <span className="dsh-release-loop-pill">
          {zh ? `运行次数：` : `Runs:`} {status?.counts.total ?? 0}
        </span>
      </div>

      {notice ? <p className="dsh-release-loop-subtitle">{typeof notice === 'string' ? notice : notice[zh ? 0 : 1]}</p> : null}

      <div className="dsh-release-loop-grid">
        {templates.map((tpl) => (
          <div key={tpl.id} className="dsh-release-loop-tpl">
            <div className="dsh-release-loop-tpl-id">{tpl.id}</div>
            <strong>{zh ? tpl.titleZh : tpl.title}</strong>
            <div className="dsh-release-loop-subtitle">{zh ? tpl.summaryZh : tpl.summary}</div>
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
              {zh ? `使用 /agent-teams --profile ${tpl.id}` : `Use /agent-teams --profile ${tpl.id}`}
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
