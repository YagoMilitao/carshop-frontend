// @vitest-environment node
// Independent acceptance tests for CARSHOP-175 AC-2 / AC-27 (tester), covering
// validator error paths not exercised by the developer's TDD suite.
import { spawnSync } from 'node:child_process'
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'

const scriptsDir = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(scriptsDir, '..')
const validatorPath = path.join(scriptsDir, 'validate-agents.mjs')

const roots: string[] = []

// Copies the real workflow pieces into a temporary repository, so each test
// breaks exactly one piece of the real setup.
const copyRealSetup = (): string => {
  const root = mkdtempSync(path.join(tmpdir(), 'validate-agents-acceptance-'))
  roots.push(root)
  for (const entry of ['CLAUDE.md', '.claude/agents', '.claude/skills', 'docs/agents', 'docs/rules']) {
    cpSync(path.join(repoRoot, entry), path.join(root, entry), { recursive: true })
  }
  return root
}

const run = (root: string): { status: number | null; output: string } => {
  // The validator checks the repository it lives in, so run a copy of it.
  const fixtureValidator = path.join(root, 'scripts/validate-agents.mjs')
  cpSync(validatorPath, fixtureValidator)
  const result = spawnSync(process.execPath, [fixtureValidator], { encoding: 'utf8' })
  return { status: result.status, output: `${result.stdout}${result.stderr}` }
}

afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true })
  }
})

describe('validate-agents (tester acceptance)', () => {
  it('passes on an unmodified copy of the real setup', () => {
    expect(run(copyRealSetup()).status).toBe(0)
  })

  it('fails when CLAUDE.md is missing', () => {
    const root = copyRealSetup()
    rmSync(path.join(root, 'CLAUDE.md'))

    const result = run(root)

    expect(result.status).toBe(1)
    expect(result.output).toContain('CLAUDE.md')
  })

  it('fails when a required rule file is missing', () => {
    const root = copyRealSetup()
    rmSync(path.join(root, 'docs/rules/spec-security.md'))

    const result = run(root)

    expect(result.status).toBe(1)
    expect(result.output).toContain('docs/rules/spec-security.md')
  })

  it('fails when an agent file has no frontmatter block', () => {
    const root = copyRealSetup()
    writeFileSync(path.join(root, '.claude/agents/tester.md'), '# tester\n\nNo frontmatter.\n')

    const result = run(root)

    expect(result.status).toBe(1)
    expect(result.output).toContain('.claude/agents/tester.md')
  })

  it('fails when an agent frontmatter block is never closed', () => {
    const root = copyRealSetup()
    writeFileSync(
      path.join(root, '.claude/agents/developer.md'),
      ['---', 'name: developer', 'description: Unclosed.', '', 'Body without closing marker.', ''].join('\n'),
    )

    const result = run(root)

    expect(result.status).toBe(1)
    expect(result.output).toContain('.claude/agents/developer.md')
  })

  it('fails when the reviewer regains a Write tool (AC-21 read-only)', () => {
    const root = copyRealSetup()
    const reviewerPath = path.join(root, '.claude/agents/reviewer.md')
    writeFileSync(
      reviewerPath,
      ['---', 'name: reviewer', 'description: Reviewer.', 'tools: Read, Grep, Glob, Bash, Write', '---', ''].join('\n'),
    )

    const result = run(root)

    expect(result.status).toBe(1)
    expect(result.output).toContain('reviewer.md')
  })
  // Added by the tester (Run 3): AC-21 read-only boundary — NotebookEdit and
  // list forms of `tools` on the real setup (review finding L-4).
  it.each([
    ['inline', 'tools: Read, Grep, Glob, Bash, NotebookEdit'],
    ['flow list', 'tools: [Read, Grep, Glob, Bash, NotebookEdit]'],
    ['block list', 'tools:\n  - Read\n  - Grep\n  - NotebookEdit'],
  ])('fails when the reviewer declares NotebookEdit (%s form)', (_form, tools) => {
    const root = copyRealSetup()
    writeFileSync(
      path.join(root, '.claude/agents/reviewer.md'),
      ['---', 'name: reviewer', 'description: Reviewer.', tools, '---', ''].join('\n'),
    )

    const result = run(root)

    expect(result.status).toBe(1)
    expect(result.output).toContain('reviewer.md')
    expect(result.output).toContain('NotebookEdit')
  })

  it('still passes when a read-only agent declares only Bash besides read tools', () => {
    const root = copyRealSetup()
    writeFileSync(
      path.join(root, '.claude/agents/architect.md'),
      ['---', 'name: architect', 'description: Architect.', 'tools: Read, Grep, Glob, Bash', '---', ''].join('\n'),
    )

    expect(run(root).status).toBe(0)
  })
})
