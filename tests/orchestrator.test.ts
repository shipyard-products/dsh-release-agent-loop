import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { redactSecrets, ReleaseOrchestrator, ReleaseOrchestratorError } from '../src/orchestrator.js'

const VALID_SHA256 =
  '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'

describe('ReleaseOrchestrator', () => {
  let tempDir: string

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'dsh-release-loop-'))
  })

  afterEach(async () => {
    await rm(tempDir, { recursive: true, force: true })
  })

  it('tracks 5-platform build/test completion, enforces human approval gate, and blocks duplicate immutable release', async () => {
    const orchestrator = new ReleaseOrchestrator({} as Context, { dshHome: tempDir })
    const run = await orchestrator.createRun({
      templateId: 'release-closed-loop',
      appRepo: 'ai-workspace-xstream/xconnect-app',
      version: '1.1.5',
      buildNumber: 24,
    })

    expect(run.tag).toBe('v1.1.5-24')
    expect(run.platforms.macos?.node).toBe('local-macos')
    expect(run.platforms.ios?.node).toBe('local-macos')
    expect(run.platforms.android?.node).toBe('remote-linux')
    expect(run.platforms.linux?.node).toBe('remote-linux')
    expect(run.platforms.windows?.node).toBe('remote-windows')

    for (const platform of ['macos', 'ios', 'android', 'windows', 'linux'] as const) {
      await orchestrator.updatePlatform({
        runId: run.id,
        platform,
        status: 'passed',
        storeCompliancePassed: true,
        artifacts: [
          {
            platform,
            target: 'pkg',
            fileName: `xconnect-${platform}-1.1.5-24`,
            sha256: VALID_SHA256,
          },
        ],
      })
    }

    const ready = await orchestrator.getRun(run.id)
    expect(ready?.status).toBe('awaiting_human_approval')

    await expect(
      orchestrator.transitionRun({
        runId: run.id,
        status: 'publishing',
        humanApproved: false,
      }),
    ).rejects.toMatchObject({ code: 'human_approval_required' })

    const publishing = await orchestrator.transitionRun({
      runId: run.id,
      status: 'publishing',
      humanApproved: true,
      distributionPrUrl: 'https://github.com/ai-workspace-lab/distribution/pull/99',
    })
    expect(publishing.status).toBe('publishing')

    const released = await orchestrator.transitionRun({
      runId: run.id,
      status: 'released',
    })
    expect(released.status).toBe('released')

    await expect(
      orchestrator.createRun({
        templateId: 'release-closed-loop',
        appRepo: 'ai-workspace-xstream/xconnect-app',
        version: '1.1.5',
        buildNumber: 24,
      }),
    ).rejects.toThrow(ReleaseOrchestratorError)
  })

  it('rejects invalid SHA256 digests and redacts secrets in Markdown release reports', async () => {
    const orchestrator = new ReleaseOrchestrator({} as Context, { dshHome: tempDir })
    const run = await orchestrator.createRun({
      templateId: 'fastforge-5platform-build',
      appRepo: 'ai-workspace-xstream/xconnect-app',
      version: '1.1.5',
      buildNumber: 25,
    })

    await expect(
      orchestrator.updatePlatform({
        runId: run.id,
        platform: 'macos',
        status: 'passed',
        artifacts: [
          {
            platform: 'macos',
            target: 'dmg',
            fileName: 'xconnect.dmg',
            sha256: 'not-a-valid-sha256',
          },
        ],
      }),
    ).rejects.toMatchObject({ code: 'invalid_sha256' })

    const rawSecretText =
      'Bearer secretToken123456 gho_abcdefghijklmnop hvs.CAESIQ1234567890 password=mysecret'
    expect(redactSecrets(rawSecretText)).not.toContain('secretToken123456')
    expect(redactSecrets(rawSecretText)).not.toContain('gho_abcdefghijklmnop')
    expect(redactSecrets(rawSecretText)).not.toContain('hvs.CAESIQ1234567890')
    expect(redactSecrets(rawSecretText)).not.toContain('mysecret')

    const { reportPath, markdown } = await orchestrator.writeReleaseReport({
      runId: run.id,
      summary: `Release verification complete with ${rawSecretText}`,
    })
    const persisted = await readFile(reportPath, 'utf8')
    expect(persisted).toBe(markdown)
    expect(persisted).toContain('[REDACTED]')
    expect(persisted).not.toContain('secretToken123456')
  })
})
