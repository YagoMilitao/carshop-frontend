// @vitest-environment node
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'

const scriptsDir = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(scriptsDir, '..')
const validatorPath = path.join(scriptsDir, 'validate-agents.mjs')

const agents = [
  'task-reader',
  'spec-writer',
  'knowledge-reader',
  'architect',
  'plan-writer',
  'developer',
  'tester',
  'reviewer',
  'task-manager',
  'knowledge-manager',
] as const

const rules = [
  'architecture',
  'nextjs',
  'react',
  'typescript',
  'routing',
  'rendering',
  'api',
  'auth',
  'state-query',
  'forms',
  'ui-design-system',
  'accessibility',
  'responsive',
  'seo',
  'testing',
  'security',
  'branching',
  'spec-security',
] as const

const skills = [
  'carshop-plan',
  'carshop-implement',
  'carshop-test',
  'carshop-review',
] as const

const claudeMdWithGate = [
  '# CLAUDE.md',
  '',
  '## Plan Mode gate',
  '',
  'Ask the user to enter Plan Mode before planning.',
  '',
].join('\n')

const frontmatter = (name: string, tools?: string): string =>
  [
    '---',
    `name: ${name}`,
    `description: Fixture for ${name}.`,
    ...(tools === undefined ? [] : [`tools: ${tools}`]),
    '---',
    '',
    'Body.',
    '',
  ].join('\n')

const readOnlyAgents = ['architect', 'reviewer', 'task-reader', 'knowledge-reader'] as const

interface ValidatorResult {
  status: number | null
  output: string
}

const runValidator = (root: string): ValidatorResult => {
  const result = spawnSync(process.execPath, [validatorPath, root], {
    encoding: 'utf8',
  })
  return { status: result.status, output: `${result.stdout}${result.stderr}` }
}

const writeFile = (root: string, relativePath: string, content: string): void => {
  const filePath = path.join(root, relativePath)
  mkdirSync(path.dirname(filePath), { recursive: true })
  writeFileSync(filePath, content)
}

const fixtureRoots: string[] = []

// Builds a minimal repository that satisfies every validator check.
// Each test then removes or breaks exactly one piece.
const createValidFixture = (): string => {
  const root = mkdtempSync(path.join(tmpdir(), 'validate-agents-'))
  fixtureRoots.push(root)

  writeFile(root, 'CLAUDE.md', claudeMdWithGate)
  writeFile(root, 'docs/agents/workflow.md', '# Workflow\n')
  for (const agent of agents) {
    writeFile(root, `.claude/agents/${agent}.md`, frontmatter(agent))
  }
  for (const rule of rules) {
    writeFile(root, `docs/rules/${rule}.md`, `# ${rule}\n`)
  }
  for (const skill of skills) {
    writeFile(root, `.claude/skills/${skill}/SKILL.md`, frontmatter(skill))
  }

  return root
}

afterEach(() => {
  for (const root of fixtureRoots.splice(0)) {
    rmSync(root, { recursive: true, force: true })
  }
})

describe('validate-agents', () => {
  it('passes on a fixture repository that has every required piece', () => {
    const result = runValidator(createValidFixture())

    expect(result.status).toBe(0)
  })

  it('fails when docs/agents/workflow.md is missing', () => {
    const root = createValidFixture()
    rmSync(path.join(root, 'docs/agents/workflow.md'))

    const result = runValidator(root)

    expect(result.status).toBe(1)
    expect(result.output).toContain('docs/agents/workflow.md')
  })

  it.each(skills)('fails when the %s skill is missing', (skill) => {
    const root = createValidFixture()
    rmSync(path.join(root, `.claude/skills/${skill}`), { recursive: true })

    const result = runValidator(root)

    expect(result.status).toBe(1)
    expect(result.output).toContain(`.claude/skills/${skill}/SKILL.md`)
  })

  it('fails when a skill has no name in its frontmatter', () => {
    const root = createValidFixture()
    writeFile(
      root,
      '.claude/skills/carshop-test/SKILL.md',
      ['---', 'description: Missing name.', '---', ''].join('\n'),
    )

    const result = runValidator(root)

    expect(result.status).toBe(1)
    expect(result.output).toContain('.claude/skills/carshop-test/SKILL.md')
  })

  it('fails when a skill has no description in its frontmatter', () => {
    const root = createValidFixture()
    writeFile(
      root,
      '.claude/skills/carshop-review/SKILL.md',
      ['---', 'name: carshop-review', '---', ''].join('\n'),
    )

    const result = runValidator(root)

    expect(result.status).toBe(1)
    expect(result.output).toContain('.claude/skills/carshop-review/SKILL.md')
  })

  it('fails when CLAUDE.md has no Plan Mode gate section', () => {
    const root = createValidFixture()
    writeFile(root, 'CLAUDE.md', '# CLAUDE.md\n\nNo gate here.\n')

    const result = runValidator(root)

    expect(result.status).toBe(1)
    expect(result.output).toContain('Plan Mode gate')
  })

  it('still fails when one of the 10 agents is missing', () => {
    const root = createValidFixture()
    rmSync(path.join(root, '.claude/agents/reviewer.md'))

    const result = runValidator(root)

    expect(result.status).toBe(1)
    expect(result.output).toContain('.claude/agents/reviewer.md')
  })

  it.each(readOnlyAgents)('fails when the read-only %s agent declares Write', (agent) => {
    const root = createValidFixture()
    writeFile(root, `.claude/agents/${agent}.md`, frontmatter(agent, 'Read, Write, Grep'))

    const result = runValidator(root)

    expect(result.status).toBe(1)
    expect(result.output).toContain(`.claude/agents/${agent}.md`)
    expect(result.output).toContain('Write')
  })

  it.each(readOnlyAgents)('fails when the read-only %s agent declares Edit', (agent) => {
    const root = createValidFixture()
    writeFile(root, `.claude/agents/${agent}.md`, frontmatter(agent, 'Read, Edit, Grep, Bash'))

    const result = runValidator(root)

    expect(result.status).toBe(1)
    expect(result.output).toContain(`.claude/agents/${agent}.md`)
    expect(result.output).toContain('Edit')
  })

  // Added by the developer (implementation Run 3) for review-report.md
  // Review 1 finding L-4: NotebookEdit also writes files.
  it.each(readOnlyAgents)('fails when the read-only %s agent declares NotebookEdit', (agent) => {
    const root = createValidFixture()
    writeFile(root, `.claude/agents/${agent}.md`, frontmatter(agent, 'Read, NotebookEdit, Grep'))

    const result = runValidator(root)

    expect(result.status).toBe(1)
    expect(result.output).toContain(`.claude/agents/${agent}.md`)
    expect(result.output).toContain('NotebookEdit')
  })

  // `tools` written as a YAML block list or flow list must not bypass the
  // read-only check (test-report.md Run 2, item 6).
  const listFrontmatter = (name: string, tools: readonly string[]): string =>
    [
      '---',
      `name: ${name}`,
      `description: Fixture for ${name}.`,
      'tools:',
      ...tools.map((tool) => `  - ${tool}`),
      '---',
      '',
      'Body.',
      '',
    ].join('\n')

  it.each(readOnlyAgents)('fails when the read-only %s agent declares Write in a YAML block list', (agent) => {
    const root = createValidFixture()
    writeFile(root, `.claude/agents/${agent}.md`, listFrontmatter(agent, ['Read', 'Write', 'Grep']))

    const result = runValidator(root)

    expect(result.status).toBe(1)
    expect(result.output).toContain(`.claude/agents/${agent}.md`)
    expect(result.output).toContain('Write')
  })

  it('fails when a read-only agent declares a quoted Edit in a YAML block list', () => {
    const root = createValidFixture()
    writeFile(root, '.claude/agents/reviewer.md', listFrontmatter('reviewer', ['Read', '"Edit"', 'Bash']))

    const result = runValidator(root)

    expect(result.status).toBe(1)
    expect(result.output).toContain('.claude/agents/reviewer.md')
    expect(result.output).toContain('Edit')
  })

  it('fails when a read-only agent declares Write in a YAML flow list', () => {
    const root = createValidFixture()
    writeFile(root, '.claude/agents/architect.md', frontmatter('architect', '[Read, Write, Grep]'))

    const result = runValidator(root)

    expect(result.status).toBe(1)
    expect(result.output).toContain('.claude/agents/architect.md')
    expect(result.output).toContain('Write')
  })

  it('passes when read-only agents declare only read tools in a YAML block list', () => {
    const root = createValidFixture()
    for (const agent of readOnlyAgents) {
      writeFile(root, `.claude/agents/${agent}.md`, listFrontmatter(agent, ['Read', 'Grep', 'Glob', 'Bash']))
    }

    const result = runValidator(root)

    expect(result.status).toBe(0)
  })

  it('passes when read-only agents declare only read tools and Bash', () => {
    const root = createValidFixture()
    for (const agent of readOnlyAgents) {
      writeFile(root, `.claude/agents/${agent}.md`, frontmatter(agent, 'Read, Grep, Glob, Bash'))
    }

    const result = runValidator(root)

    expect(result.status).toBe(0)
  })

  it('passes when a writer agent declares Write and Edit', () => {
    const root = createValidFixture()
    writeFile(
      root,
      '.claude/agents/developer.md',
      frontmatter('developer', 'Read, Write, Edit, Grep, Glob, Bash'),
    )

    const result = runValidator(root)

    expect(result.status).toBe(0)
  })

  it('passes on the real repository', () => {
    const result = runValidator(repoRoot)

    expect(result.output).not.toContain('falhou')
    expect(result.status).toBe(0)
  })
})
