// @vitest-environment node
// Independent acceptance/regression tests for CARSHOP-175 (tester), derived
// from specs/CARSHOP-175/spec.md — not from the implementation. They check
// the real repository documents and agent files.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const read = (relativePath: string): string =>
  readFileSync(path.join(repoRoot, relativePath), 'utf8')

const expectedAgents = [
  'architect.md',
  'developer.md',
  'knowledge-manager.md',
  'knowledge-reader.md',
  'plan-writer.md',
  'reviewer.md',
  'spec-writer.md',
  'task-manager.md',
  'task-reader.md',
  'tester.md',
]

const skills = ['carshop-plan', 'carshop-implement', 'carshop-test', 'carshop-review']

// "Workflow docs" as defined in spec §4, plus the new skills.
const workflowDocs = [
  'CLAUDE.md',
  'docs/agents/shared-rules.md',
  'docs/agents/workflow.md',
  'docs/rules/testing.md',
  'docs/rules/spec-security.md',
  'docs/rules/branching.md',
  'docs/context/obsidian.md',
  ...expectedAgents.map((file) => `.claude/agents/${file}`),
  ...skills.map((skill) => `.claude/skills/${skill}/SKILL.md`),
]

// Extracts the "### Plan Mode gate" section of CLAUDE.md (up to the next
// heading of level 1-3).
const claudeGateSection = (): string => {
  const content = read('CLAUDE.md')
  const start = content.search(/^### Plan Mode gate\s*$/m)
  if (start === -1) {
    return ''
  }
  const rest = content.slice(content.indexOf('\n', start) + 1)
  const next = rest.search(/^#{1,3} /m)
  return next === -1 ? rest : rest.slice(0, next)
}

// GitHub-style heading slug.
const slugify = (heading: string): string =>
  heading
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s/g, '-')

const anchorsOf = (content: string): Set<string> => {
  const withoutFences = content.replace(/```[\s\S]*?```/g, '')
  const anchors = new Set<string>()
  for (const match of withoutFences.matchAll(/^#{1,6} (.+)$/gm)) {
    anchors.add(slugify(match[1]))
  }
  return anchors
}

interface BrokenLink {
  file: string
  link: string
  reason: string
}

const brokenRelativeLinks = (file: string): BrokenLink[] => {
  const content = read(file).replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '')
  const broken: BrokenLink[] = []
  for (const match of content.matchAll(/\]\(([^)\s]+)\)/g)) {
    const link = match[1]
    if (/^[a-z]+:/i.test(link)) {
      continue
    }
    const [target, anchor] = link.split('#')
    const targetPath =
      target === '' ? path.join(repoRoot, file) : path.resolve(path.dirname(path.join(repoRoot, file)), target)
    if (!existsSync(targetPath)) {
      broken.push({ file, link, reason: 'missing file' })
      continue
    }
    if (anchor !== undefined && targetPath.endsWith('.md')) {
      if (!anchorsOf(readFileSync(targetPath, 'utf8')).has(anchor)) {
        broken.push({ file, link, reason: 'missing anchor' })
      }
    }
  }
  return broken
}

describe('CARSHOP-175 AC-2 — agent set preserved', () => {
  it('.claude/agents contains exactly the 10 official agent files and nothing else', () => {
    const files = readdirSync(path.join(repoRoot, '.claude/agents')).sort()

    expect(files).toEqual(expectedAgents)
  })

  it('no .claude/commands directory or .claude/settings*.json was added', () => {
    expect(existsSync(path.join(repoRoot, '.claude/commands'))).toBe(false)
    const settings = readdirSync(path.join(repoRoot, '.claude')).filter((name) =>
      name.startsWith('settings'),
    )
    expect(settings).toEqual([])
  })
})

describe('CARSHOP-175 AC-4 / AC-8 — consistent specs/ Git policy', () => {
  it.each(workflowDocs)('%s does not describe specs/ as temporary or deletable once approved', (file) => {
    const content = read(file)

    expect(content).not.toMatch(/specs\/[^\n]*\btemporary\b/i)
    expect(content).not.toMatch(/deleted once (the task is )?approved/i)
  })

  it.each(['CLAUDE.md', 'docs/rules/spec-security.md', '.claude/agents/spec-writer.md', 'docs/agents/workflow.md'])(
    '%s states specs/ is gitignored and deletable only after the Obsidian task note',
    (file) => {
      const content = read(file).replace(/\s+/g, ' ')

      expect(content).toMatch(/gitignored/)
      expect(content).toMatch(/only (\*\*)?after/)
      expect(content).toContain('CarShop/Tasks/CARSHOP-XX.md')
    },
  )

  it('.gitignore still ignores specs/', () => {
    expect(read('.gitignore')).toMatch(/^specs\/$/m)
  })
})

describe('CARSHOP-175 AC-10 to AC-13 — Plan Mode gate in CLAUDE.md', () => {
  it('asks the user to enter Plan Mode via EnterPlanMode or a manual toggle', () => {
    const gate = claudeGateSection()

    expect(gate).toContain('EnterPlanMode')
    expect(gate).toMatch(/approval/)
    expect(gate).toMatch(/Shift\+Tab|toggle/)
    expect(gate).toMatch(/pt-BR/)
  })

  it('requires confirmation via the harness signal and never assumes it', () => {
    const gate = claudeGateSection().replace(/\s+/g, ' ')

    expect(gate).toMatch(/system reminder/)
    expect(gate).toMatch(/Never assume/i)
  })

  it('warns and blocks architect/plan-writer until confirmed or explicitly overridden', () => {
    const gate = claudeGateSection().replace(/\s+/g, ' ')

    expect(gate).toMatch(/warn/i)
    expect(gate).toMatch(/do not invoke `architect`\/`plan-writer`/)
    expect(gate).toMatch(/explicitly chooses to continue without it/)
    expect(gate).toMatch(/Silence, ambiguity or an unrelated reply keeps the gate closed/)
  })

  it('records an explicit override in plan.md', () => {
    expect(claudeGateSection()).toContain('Planning mode: skipped by explicit user choice')
  })

  it('places the check in the main session, never in a subagent', () => {
    const gate = claudeGateSection().replace(/\s+/g, ' ')

    expect(gate).toMatch(/Main-session responsibility/)
    expect(gate).toMatch(/Subagents cannot reliably observe Plan Mode/)
  })

  it.each(['spec-writer', 'architect', 'plan-writer'])(
    '%s.md points to the gate instead of performing the check',
    (agent) => {
      const content = read(`.claude/agents/${agent}.md`)

      expect(content).toContain('workflow.md#plan-mode-gate')
      expect(content.replace(/\s+/g, ' ')).toMatch(/never (perform or )?(check|claim)/i)
    },
  )
})

describe('CARSHOP-175 AC-28 — relative Markdown links resolve', () => {
  it.each(workflowDocs)('%s has no broken relative links or anchors', (file) => {
    expect(brokenRelativeLinks(file)).toEqual([])
  })
})

describe('CARSHOP-175 AC-29 — no secrets or machine-specific paths', () => {
  it.each(workflowDocs)('%s contains no secret-looking values or absolute home paths', (file) => {
    const content = read(file)

    expect(content).not.toMatch(/\/Users\/[a-z]/i)
    expect(content).not.toMatch(/(sk|pk)_(live|test)_[A-Za-z0-9]{8,}/)
    expect(content).not.toMatch(/ntn_[A-Za-z0-9]{20,}|secret_[A-Za-z0-9]{20,}/)
    expect(content).not.toMatch(/^[A-Z][A-Z0-9_]*(SECRET|TOKEN|PASSWORD|KEY)[A-Z0-9_]*=\S+/m)
  })
})

// Added by the developer (implementation Run 2) for the failures returned in
// test-report.md Run 2, items 2, 4 and 5.

// Extracts a `## <title>` / `### <title>` section of a Markdown document, up
// to the next heading of the same or a higher level.
const sectionOf = (content: string, title: string): string => {
  const match = new RegExp(`^(#{2,3}) ${title.replace(/[.*+?^${}()|[\]\\`]/g, '\\$&')}\\s*$`, 'm').exec(content)
  if (match === null) {
    return ''
  }
  const level = match[1].length
  const rest = content.slice(match.index + match[0].length)
  const next = rest.search(new RegExp(`^#{1,${level}} `, 'm'))
  return (next === -1 ? rest : rest.slice(0, next)).replace(/\s+/g, ' ')
}

// Canonical working-tree fingerprint command (defined in workflow.md).
const fingerprintCommand =
  '{ git rev-parse HEAD; git status --porcelain; git diff HEAD --binary --no-color --no-ext-diff; git ls-files --others --exclude-standard -z | xargs -0 shasum -a 256; } | shasum -a 256 | cut -c1-64'

describe('CARSHOP-175 AC-25 — pilot lessons reflected in workflow.md', () => {
  it('does not run the tester chat while another chat is still editing the branch', () => {
    const content = sectionOf(read('docs/agents/workflow.md'), 'One chat at a time')

    expect(content).toMatch(/not (start|run) the testing chat while another chat is still editing/i)
    expect(content).toMatch(/wait for the implementation chat to finish/i)
  })

  it('each chat appends only its own timeline.md rows and the reviewer recomputes totals', () => {
    const content = sectionOf(read('docs/agents/workflow.md'), 'Timing across chats')

    expect(content).toMatch(/appends only its own rows/i)
    expect(content).toMatch(/never rewrites? (the )?totals/i)
    expect(content).toMatch(/`reviewer` recomputes the totals/)
  })
})

describe('CARSHOP-175 AC-4 — approval wording is consistent', () => {
  it('the Obsidian task note is written only with no BLOCKER and no HIGH', () => {
    const content = sectionOf(read('docs/agents/workflow.md'), 'Obsidian task note')

    expect(content).toContain('no `BLOCKER` and no `HIGH`')
  })
})

describe('CARSHOP-175 AC-16 / AC-17 — working-tree fingerprint handoff', () => {
  it.each([
    'docs/agents/workflow.md',
    '.claude/agents/developer.md',
    '.claude/agents/tester.md',
    '.claude/skills/carshop-test/SKILL.md',
  ])('%s uses the canonical working-tree fingerprint', (file) => {
    const content = read(file)

    expect(content).toMatch(/working-tree fingerprint/i)
    expect(content.includes(fingerprintCommand) || content.includes('workflow.md#working-tree-fingerprint')).toBe(true)
  })

  it('workflow.md defines the command once, in its own section', () => {
    const content = read('docs/agents/workflow.md')

    expect(sectionOf(content, 'Working-tree fingerprint')).toContain(fingerprintCommand)
  })

  it('the tester stops when the fingerprint differs from dev-report.md', () => {
    const content = sectionOf(read('.claude/agents/tester.md'), 'Prerequisites')

    expect(content).toMatch(/fingerprint/)
    expect(content).toMatch(/stop and report/)
  })
})

// Added by the developer (implementation Run 3) for review-report.md
// Review 1 findings M-2, L-1, L-2 and L-3.

describe('CARSHOP-175 review M-2 — review chat checks the tested version', () => {
  it('the carshop-review precheck compares test-report, dev-report and the recomputed fingerprint', () => {
    const content = sectionOf(read('.claude/skills/carshop-review/SKILL.md'), 'Prechecks (stop and report in pt-BR if any fails)')

    expect(content).toContain('workflow.md#working-tree-fingerprint')
    expect(content).toMatch(/latest `test-report\.md` (run|section)/)
    expect(content).toMatch(/latest `dev-report\.md` (run|section)/)
    expect(content).toMatch(/recompute/i)
    expect(content).toMatch(/explicit(ly)? (user )?confirm/i)
  })

  it('the tester records the fingerprint at the end of its run, after its own tests', () => {
    const workflowFormat = sectionOf(read('docs/agents/workflow.md'), '`test-report.md`')
    const tester = sectionOf(read('.claude/agents/tester.md'), '`test-report.md`')

    expect(workflowFormat).toMatch(/end-of-run fingerprint/i)
    expect(tester).toMatch(/end-of-run fingerprint/i)
  })

  it('the Review row of "Starting each chat" requires matching fingerprints', () => {
    const content = sectionOf(read('docs/agents/workflow.md'), 'Starting each chat')
    const reviewRow = content.split('|').join(' ').match(/`\/carshop-review CARSHOP-XX`.*?`review-report\.md`/)

    expect(reviewRow).not.toBeNull()
    expect(reviewRow?.[0]).toMatch(/working-tree fingerprint/)
    expect(reviewRow?.[0]).toMatch(/end-of-run fingerprint/)
  })
})

describe('CARSHOP-175 review L-1 — artifact writers in spec-security.md', () => {
  it('names the review chat main session, not the read-only reviewer, as the review-report.md writer', () => {
    const content = read('docs/rules/spec-security.md').replace(/\s+/g, ' ')
    const writers = /Each agent that writes an artifact.*?\)\.(?: |$)/.exec(content)

    expect(writers).not.toBeNull()
    expect(writers?.[0]).toContain("the review chat's main session (`review-report.md`)")
    expect(writers?.[0]).not.toContain('`reviewer`')
  })
})

describe('CARSHOP-175 review L-2 — fingerprint command defined only in workflow.md', () => {
  it('developer.md links to the canonical command instead of duplicating it', () => {
    const content = read('.claude/agents/developer.md')
    // developer.md uses level-1 headings, which sectionOf does not match.
    const start = content.indexOf('# Persisted Handoff Evidence')
    const end = content.indexOf('\n# ', start + 1)
    const handoff = start === -1 ? '' : content.slice(start, end === -1 ? undefined : end)

    expect(content).not.toContain(fingerprintCommand)
    expect(handoff).toContain('workflow.md#working-tree-fingerprint')
  })
})

describe('CARSHOP-175 review L-3 — "no blocking findings" means no BLOCKER and no HIGH', () => {
  it.each([
    'CLAUDE.md',
    'docs/agents/shared-rules.md',
    'docs/context/obsidian.md',
    '.claude/agents/knowledge-manager.md',
  ])('%s qualifies every "no blocking findings"', (file) => {
    const content = read(file).replace(/\s+/g, ' ')
    const occurrences = [...content.matchAll(/no blocking findings/g)]

    expect(occurrences.length).toBeGreaterThan(0)
    for (const occurrence of occurrences) {
      const after = content.slice(occurrence.index, occurrence.index + 60)
      expect(after).toContain('no blocking findings (no `BLOCKER` and no `HIGH`)')
    }
  })
})

// Added by the tester (Run 3), derived from spec AC-4, AC-17, AC-18 and the
// review chat precheck — independent of the developer's Run 3 tests.

describe('CARSHOP-175 AC-4 — approval wording across every workflow doc (tester Run 3)', () => {
  it.each(workflowDocs)('%s never says "no blocking findings" without "no BLOCKER and no HIGH"', (file) => {
    const content = read(file).replace(/\s+/g, ' ')
    for (const occurrence of content.matchAll(/no blocking findings/gi)) {
      const after = content.slice(occurrence.index, occurrence.index + 80)
      expect(after).toMatch(/no blocking findings \(no `BLOCKER` and no `HIGH`\)/i)
    }
  })
})

describe('CARSHOP-175 AC-17 / AC-18 — tester fingerprints (tester Run 3)', () => {
  it('tester.md prerequisites compute the fingerprint before adding tests and again at the end', () => {
    const prerequisites = sectionOf(read('.claude/agents/tester.md'), 'Prerequisites')

    expect(prerequisites).toContain('workflow.md#working-tree-fingerprint')
    expect(prerequisites).toMatch(/\*{0,2}before\*{0,2} you add any test/i)
    expect(prerequisites).toMatch(/end-of-run fingerprint/i)
  })

  it('tester.md halts without a verdict only when files other than its own tests change', () => {
    const prerequisites = sectionOf(read('.claude/agents/tester.md'), 'Prerequisites')

    expect(prerequisites).toMatch(/other than the tests you added or changed/i)
    expect(prerequisites).toMatch(/halt without a verdict/i)
  })

  it('tester.md test-report.md format requires both the observed and the end-of-run fingerprint', () => {
    const format = sectionOf(read('.claude/agents/tester.md'), '`test-report.md`')

    expect(format).toMatch(/fingerprint you observed before adding tests/i)
    expect(format).toMatch(/end-of-run fingerprint/i)
    expect(format).toMatch(/never delete or rewrite earlier runs/i)
  })
})

describe('CARSHOP-175 review precheck — divergence stops the review (tester Run 3)', () => {
  const precheck = (): string =>
    sectionOf(read('.claude/skills/carshop-review/SKILL.md'), 'Prechecks (stop and report in pt-BR if any fails)')

  it('compares the end-of-run fingerprint with the recomputed value', () => {
    expect(precheck()).toMatch(/recomputed value with the end-of-run fingerprint/i)
  })

  it('treats a halted or missing latest test run as a failed check', () => {
    expect(precheck()).toMatch(/halted latest test run also fails this check/i)
    expect(precheck()).toMatch(/diverges or is missing/i)
  })

  it('warns in pt-BR, stops, and points to a new /carshop-test run', () => {
    const content = precheck()

    expect(content).toMatch(/warn the user in pt-BR/i)
    expect(content).toMatch(/and stop/i)
    expect(content).toContain('/carshop-test CARSHOP-XX')
  })
})
