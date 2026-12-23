import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  AGENT_TEAMS_CAPTAIN_TOOLS,
  FORBIDDEN_READONLY_TOOLS,
  getScenarioTemplate,
  listScenarioTemplates,
  RELEASE_SCENARIO_TEMPLATES,
} from '../src/templates.js'

describe('AgentTeams Scenario Template Catalog', () => {
  it('provides all 6 core scenario templates covering 5 platforms', () => {
    expect(RELEASE_SCENARIO_TEMPLATES).toHaveLength(6)
    const ids = RELEASE_SCENARIO_TEMPLATES.map((t) => t.id)
    expect(ids).toEqual([
      'release-closed-loop',
      'fastforge-5platform-build',
      'store-compliance-review',
      'distribution-gitops-sync',
      'hotfix-regression-loop',
      'app-store-review-and-submission',
    ])

    const fullLoop = getScenarioTemplate('release-closed-loop')
    expect(fullLoop?.supportedPlatforms).toEqual([
      'macos',
      'ios',
      'android',
      'windows',
      'linux',
    ])
    expect(listScenarioTemplates({ platform: 'linux' })).toHaveLength(4)
    expect(listScenarioTemplates({ category: 'compliance' })).toHaveLength(2)
  })

  it('enforces least-privilege tool policies and valid DAG dependencies', () => {
    for (const tpl of RELEASE_SCENARIO_TEMPLATES) {
      const memberNames = new Set(tpl.members.map((m) => m.name))
      const taskIds = new Set(tpl.tasks.map((t) => t.id))

      for (const member of tpl.members) {
        for (const captainTool of AGENT_TEAMS_CAPTAIN_TOOLS) {
          expect(member.toolPolicy.allow).not.toContain(captainTool)
        }
        if (member.executionMode === 'acp_readonly') {
          for (const forbidden of FORBIDDEN_READONLY_TOOLS) {
            expect(member.toolPolicy.allow).not.toContain(forbidden)
            expect(member.toolPolicy.deny).toContain(forbidden)
          }
        }
      }

      for (const task of tpl.tasks) {
        if (task.assignee !== tpl.captainPersona) {
          expect(memberNames.has(task.assignee)).toBe(true)
        }
        for (const dep of task.dependsOn) {
          expect(taskIds.has(dep)).toBe(true)
          expect(dep).not.toBe(task.id)
        }
      }
    }
  })

  it('keeps templates/catalog.json and template docs in sync with src/templates.ts', async () => {
    const root = process.cwd()
    const rawCatalog = await readFile(join(root, 'templates', 'catalog.json'), 'utf8')
    const catalog = JSON.parse(rawCatalog) as {
      templates: Array<{ id: string; doc: string; supportedPlatforms: string[] }>
    }

    expect(catalog.templates.map((t) => t.id)).toEqual(
      RELEASE_SCENARIO_TEMPLATES.map((t) => t.id),
    )

    for (const entry of catalog.templates) {
      const tpl = getScenarioTemplate(entry.id)
      expect(tpl).toBeDefined()
      expect(entry.supportedPlatforms).toEqual(tpl?.supportedPlatforms)
      const docContent = await readFile(join(root, entry.doc), 'utf8')
      expect(docContent).toContain(entry.id)
    }
  })
})
