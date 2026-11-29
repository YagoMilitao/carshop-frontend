# CarShop Frontend Workflow

Authoritative guide for how a `CARSHOP-XX` task moves through the official
agents across separate chats.

This document is **not** an agent registry. The executable agents live only
in `.claude/agents/`; shared behavior lives in
[shared-rules.md](./shared-rules.md). This guide defines the phase order,
the chat each phase runs in, the per-task artifacts used as the handoff
contract between chats, and the Plan Mode gate.

All user-facing messages produced while following this guide are in
Brazilian Portuguese (`pt-BR`), including the Plan Mode gate question and
warning. This document itself stays in English.

---

## Why separate chats

Planning, implementation, testing and review run in **independent chats** so
that each phase starts from persisted artifacts instead of the previous
phase's reasoning. A new chat has no access to earlier conversation history
or to the user's auto-memory as a handoff channel: **only files in the
repository working tree are a valid handoff channel**.

Every chat must run in the **same repository working tree** (same path on
disk), because `specs/` is local and gitignored (see
[Persistence and Git policy](#persistence-and-git-policy)).

---

## The four chats

Each chat is started by the user with a project skill that receives only the
task ID.

| Chat | Start with | Agents (in order) | Must exist at the end |
| --- | --- | --- | --- |
| Planning | `/carshop-plan CARSHOP-XX` | `task-reader` → `spec-writer` → (`knowledge-reader`) → **Plan Mode gate** → `architect` decisions → `plan-writer` | `spec.md`, `plan.md` (see [Phases](#phases)), `timeline.md`, task branch |
| Implementation | `/carshop-implement CARSHOP-XX` | `developer` (TDD) | code changes, `dev-report.md`, `timeline.md` entry |
| Testing | `/carshop-test CARSHOP-XX` | `tester` | `test-report.md` (new dated run), `timeline.md` entry |
| Review | `/carshop-review CARSHOP-XX` | `reviewer` → `task-manager` (only on approval) → `knowledge-manager` (only on approval) | `review-report.md`, `timeline.md` entry, Obsidian task note on approval |

The skills live in `.claude/skills/<name>/SKILL.md`. They are executed by
the **main session** of each chat, which is what allows them to invoke the
agents and to run the Plan Mode gate.

If a skill is not available in the client, the user can paste the
equivalent starter prompt instead, for example:

```text
Run the CarShop planning chat for CARSHOP-XX following docs/agents/workflow.md.
```

Replace "planning" with "implementation", "testing" or "review" for the
other chats. The task ID is the only task-specific input.

---

## Phases

| # | Phase | Chat | Inputs | Outputs | Exit condition |
| --- | --- | --- | --- | --- | --- |
| 1 | `task-reader` | Planning | Task ID, Notion Task Tracker | Task summary (chat) | Task identified with confidence; otherwise ask the user. |
| 2 | Branch | Planning | Task summary, [branching.md](../rules/branching.md) | `<type>/CARSHOP-XX-<short-description>` checked out | Branch exists and is checked out; never `master`. |
| 3 | `spec-writer` | Planning | Task summary, repository | `specs/CARSHOP-XX/spec.md` (with size) | Spec persisted with numbered ACs and size. |
| 4 | `knowledge-reader` (when needed) | Planning | `spec.md`, Obsidian vault (including `CarShop/Tasks/`) | Context summary (chat; relevant points go into the plan) | Vault searched or reported unavailable. |
| 5 | **Plan Mode gate** | Planning (main session only) | `spec.md` size | Plan Mode confirmed active, or explicit override | See [Plan Mode gate](#plan-mode-gate). TRIVIAL skips it. |
| 6 | `architect` decisions | Planning (inside Plan Mode) | `spec.md`, repository, `docs/rules/`, `docs/design/` | Decisions in Claude's plan file | User approves the plan (`ExitPlanMode`). |
| 7 | `plan-writer` (promotion) | Planning (after Plan Mode) | Approved plan, `spec.md` | `specs/CARSHOP-XX/plan.md` | [Promotion checklist](#promotion-checklist) complete. |
| 8 | `developer` | Implementation | `spec.md`, `plan.md`, repository | Code, tests, `specs/CARSHOP-XX/dev-report.md` | Every AC covered by a passing test or a justified exception; checks green. |
| 9 | `tester` | Testing | `spec.md`, `plan.md`, `dev-report.md` (reported), code, branch diff | `specs/CARSHOP-XX/test-report.md` | Run section written; failures returned to the developer. |
| 10 | `reviewer` (read-only) | Review | All task artifacts, code, diff | Review section returned to the main session, which appends it to `specs/CARSHOP-XX/review-report.md` | Verdict (`APPROVED` / `CHANGES REQUESTED`) written with observed/reported labels and timing. |
| 11 | `task-manager` | Review | Reviewer verdict | Notion status `Review` (never `Done`) | Only when `APPROVED` (no `BLOCKER` and no `HIGH`). |
| 12 | `knowledge-manager` | Review | All task artifacts | `CarShop/Tasks/CARSHOP-XX.md` in the vault (+ ADR/Learnings/… when relevant) | Only when approved; the task note is always written. |

Plan requirements by size:

- **TRIVIAL** — no gate, no `plan.md`. The planning chat ends after the spec.
- **SMALL** — the gate runs. `plan.md` is written when planning produced any
  decision or when the gate was overridden (so the override is recorded);
  otherwise the planning chat states that no plan was needed.
- **NON-TRIVIAL** — the gate runs and `plan.md` is mandatory.

When the tester or reviewer finds failures, the user goes back to
`/carshop-implement CARSHOP-XX` in a new chat; the developer reads the
latest `test-report.md` / `review-report.md` section as additional input.

---

## Task artifacts

All artifacts of a task live in one directory, found from the task ID alone:

```text
specs/CARSHOP-XX/
  spec.md            spec-writer        planning chat
  plan.md            plan-writer        planning chat (see sizes above)
  timeline.md        main session       every chat appends
  dev-report.md      developer          implementation chat
  test-report.md     tester             testing chat (one section per run)
  review-report.md   main session       review chat (reviewer output, one section per run)
```

To locate everything for a task: `ls specs/CARSHOP-XX/`, the task branch
(`git branch --list '*/CARSHOP-XX-*'`; exactly one must match, see
[branching.md](../rules/branching.md#branches-in-the-four-chat-workflow)), and, after approval, the vault note
`CarShop/Tasks/CARSHOP-XX.md`.

### `spec.md` and `plan.md` required content

Between them, the two files must contain:

| Content | Where |
| --- | --- |
| Task identifier, title, branch, size | `spec.md` — Task |
| Context (Notion summary, repository facts) | `spec.md` — Context |
| Scope / out of scope | `spec.md` |
| Numbered acceptance criteria (`AC-n`) | `spec.md` |
| Real contracts and constraints | `spec.md` — Contracts and constraints |
| Dependencies (packages, backend, other tasks) | `spec.md` — Contracts and constraints |
| Risks | `spec.md` (known at spec time) and `plan.md` (architectural) |
| Open conflicts / blockers | `spec.md` |
| Test strategy | `spec.md` (per-AC intent) and `plan.md` (TDD order) |
| Decisions (architecture, UI strategy) | `plan.md` |
| Expected files | `spec.md` (known areas) and `plan.md` (final list) |
| Steps mapped to `AC-n` in TDD order | `plan.md` |
| `Planning mode` field | `plan.md` |

The `Planning mode` field has exactly one of these values:

- `Planning mode: Plan Mode used`
- `Planning mode: skipped by explicit user choice`

### `timeline.md`

Phase timing across chats (see [Timing across chats](#timing-across-chats)).
A Markdown table, one row per phase:

```text
| Chat | Phase | Start | End | Duration | Source |
```

Times are UTC, taken from `date -u +%Y-%m-%dT%H:%M:%SZ` at the real start and
end of the phase. Rows are only appended, never rewritten; each chat appends
only its own rows (see [Timing across chats](#timing-across-chats)).

### `dev-report.md`

Written by the `developer` before ending the implementation chat:

- date, branch, `git rev-parse HEAD`, and whether the changes are
  uncommitted (`git status --short` summary);
- the [working-tree fingerprint](#working-tree-fingerprint), computed
  last, after every code and documentation edit of the run;
- per-AC table: `AC-n` → test file and test name, or exception;
- TDD evidence: for each test-first AC, the observed red reason and the
  green result;
- exceptions: each "not testable first" AC with its exception category from
  [testing.md](../rules/testing.md#tdd-exceptions) and a justification;
- commands run (`test`, `typecheck`, `lint`, and others used) with
  pass/fail;
- dev server validation (port used, what was checked) or why it was not
  applicable;
- files created/modified.

The tester and reviewer treat its content as **reported** evidence.

### Working-tree fingerprint

Branch and `git rev-parse HEAD` do not identify uncommitted changes, and
in this workflow the implementation is usually uncommitted when it is
tested. The developer therefore records a working-tree fingerprint in
`dev-report.md`, and the tester recomputes it before testing. The canonical
command (macOS and Linux, run from the repository root) is:

```bash
{ git rev-parse HEAD; git status --porcelain; git diff HEAD --binary --no-color --no-ext-diff; git ls-files --others --exclude-standard -z | xargs -0 shasum -a 256; } | shasum -a 256 | cut -c1-64
```

- It covers HEAD, staged and unstaged changes to tracked files, and the
  content of untracked files that are not ignored.
- `specs/` is gitignored, so writing `dev-report.md`, `test-report.md` or
  `timeline.md` does not change the fingerprint.
- The developer computes it **last**, after every edit of the run, and
  records the 64-character value in the run section of `dev-report.md`.
- The tester computes it **before** adding its own tests and compares it
  with the latest `dev-report.md` section. A mismatch means the version
  under test is not the one the developer reported: stop and report
  instead of testing. The tester records the value it observed in its run
  section.
- The tester's own tests change the fingerprint, so the tester also
  records an **end-of-run fingerprint**, computed after its last test edit
  and just before writing its run section. If, besides the tests it added
  or changed, any other file changed during the run, the tester halts
  without a verdict (see [One chat at a time](#one-chat-at-a-time)).
- The review chat recomputes it before invoking the `reviewer` and
  requires: the observed fingerprint of the latest `test-report.md` run
  equals the one in the latest `dev-report.md` run (the tester tested the
  version the developer handed off), and the recomputed value equals that
  test run's end-of-run fingerprint (nothing changed after testing). On any
  divergence it warns the user in pt-BR and stops, continuing only with the
  user's explicit confirmation.
- Missing fingerprint (legacy or earlier `dev-report.md`): say so and fall
  back to branch + HEAD, continuing only after the user confirms.

### `test-report.md`

Written by the `tester`. Each run appends a new section
`## Run N — <UTC date>` without deleting earlier runs. Each section contains:

- date, branch, commit SHA, the observed
  [working-tree fingerprint](#working-tree-fingerprint) (before the
  tester's tests) and the end-of-run fingerprint (after them);
- prerequisite check result (branch/commit/fingerprint vs. `dev-report.md`);
- per-AC table: covered / failing / uncovered, with test references;
- commands executed with outcome: `npm run test`, `npm run typecheck`,
  `npm run lint`, `npm run test:coverage`;
- coverage of new/changed code vs. the 80% target, or why not applicable;
- tests added by the tester;
- failures returned to the developer.

### `review-report.md`

Produced by the read-only `reviewer` and appended by the main session of
the review chat, one section per review run, containing the verdict
(`APPROVED` only with no `BLOCKER` and no `HIGH` findings, otherwise
`CHANGES REQUESTED`), findings by severity, the DoD/AC checklist, timing and
PERFORMANCE HOTSPOT result, and an **observed** or **reported** label on
every evidence claim (see `.claude/agents/reviewer.md`).

### Legacy artifacts

Existing `specs/CARSHOP-XX/` directories created before this workflow remain
valid without migration. Agents must tolerate missing `plan.md` (TRIVIAL or
legacy), `timeline.md`, `dev-report.md`, `test-report.md` and
`review-report.md`, and legacy report names such as `validation-report.md`
or `audit-report.md`: read what exists, state what is missing, and do not
fabricate it.

---

## Persistence and Git policy

- `specs/` is **local and gitignored**. Nothing under `specs/` is committed.
- `specs/CARSHOP-XX/` is the **persistent** handoff directory for the task.
  No artifact required by a later chat may exist only in `/tmp`, in chat
  memory, in the user's auto-memory, or anywhere outside the repository
  working tree.
- When a tool produces content outside the repository (for example Plan
  Mode's plan file under `~/.claude/plans/`), it must be **promoted** into
  `specs/CARSHOP-XX/` before the chat ends (see
  [Promotion checklist](#promotion-checklist)).
- A task directory may be deleted only **after** the `knowledge-manager` has
  written the Obsidian task note `CarShop/Tasks/CARSHOP-XX.md`. The vault is
  the permanent, searchable record; `specs/` is the working copy.
- [spec-security.md](../rules/spec-security.md) applies to every artifact
  and to the Obsidian note: no secrets, tokens, passwords or real `.env`
  values.

---

## Plan Mode

Plan Mode is an **interactive Claude Code mode controlled by the user**. It
is never assumed to be active and never assumed to be activated
automatically.

Behavior observed while planning CARSHOP-175 (2026-11-08):

- **Observed** — the `EnterPlanMode` tool only *requests* entry; the user
  must approve it. The user can also toggle the mode manually (Shift+Tab).
- **Observed** — while Plan Mode is active, the harness signals it to the
  main session through a system reminder ("Plan mode is active").
- **Observed** — while Plan Mode is active, the only writable file is
  Claude's own plan file under `~/.claude/plans/`, outside the repository.
  Files in `specs/` cannot be written.
- **Observed** — the harness steers the main session toward the built-in
  `Explore`/`Plan` subagents while Plan Mode is active.
- **Observed** — leaving Plan Mode goes through `ExitPlanMode`, which shows
  the plan to the user for approval.
- **Inferred, unverified** — subagents cannot reliably observe the Plan
  Mode state. For this reason subagents never perform or claim the gate
  check.
- **Unverified** — whether a project subagent such as `plan-writer` can
  write files while the main session is in Plan Mode. The workflow does not
  depend on it: promotion happens after `ExitPlanMode`.

Consequences for the workflow:

- Inside Plan Mode: read/explore the repository and the spec, take the
  architectural decisions, and write the proposed plan in Claude's plan
  file. Because custom agents are not the supported path there, the main
  session applies `.claude/agents/architect.md` itself (optionally through
  the `Plan` subagent instructed to follow that file).
- After the user approves via `ExitPlanMode`: `plan-writer` promotes the
  approved plan into `specs/CARSHOP-XX/plan.md`.
- `spec.md` is written **before** the gate, so it never depends on Plan
  Mode write permissions.

### Plan Mode gate

The gate is a **main-session responsibility**, run inside `/carshop-plan`
after `spec.md` exists and before any architectural/planning work. The
short normative version is in `CLAUDE.md`; the details are:

1. **Skip for TRIVIAL.** No plan, no gate.
2. **Ask.** For SMALL and NON-TRIVIAL, explicitly ask the user (pt-BR) to
   enter Plan Mode, either by calling `EnterPlanMode` (which needs the
   user's approval) or by telling the user to toggle it with Shift+Tab.
3. **Confirm, never assume.** Plan Mode counts as active only when the main
   session sees the harness Plan Mode system reminder, or the user approved
   `EnterPlanMode` and that reminder follows.
4. **Warn and stop.** If Plan Mode is not confirmed active, show a clear
   warning in pt-BR and do not start architectural/planning work (do not
   invoke `architect` or `plan-writer`).
5. **Continue only on a clear signal.** Planning continues only when
   (a) Plan Mode is confirmed active, or (b) the user explicitly says to
   continue without Plan Mode. Silence, an ambiguous answer, or an
   unrelated reply keeps the gate closed.
6. **Record the override.** On (b), `plan.md` records
   `Planning mode: skipped by explicit user choice`, and `architect` runs as
   a normal read-only subagent.
7. **Subagents never check.** No subagent performs or claims the gate check;
   `spec-writer` hands back to the gate, and `architect`/`plan-writer` are
   invoked only after the gate passed or was explicitly overridden.

Message templates (pt-BR, user-facing):

- Ask: `A especificação de CARSHOP-XX está pronta (tamanho: <SIZE>). Antes de planejar, entre no Plan Mode: aprove o pedido do EnterPlanMode ou use Shift+Tab. Se preferir seguir sem Plan Mode, diga explicitamente "seguir sem Plan Mode".`
- Warning: `Atenção: o Plan Mode não está ativo. O planejamento de CARSHOP-XX está parado. Ative o Plan Mode (Shift+Tab) ou diga explicitamente "seguir sem Plan Mode" para continuar.`

### Promotion checklist

Before closing the planning chat (SMALL with a plan, and NON-TRIVIAL):

- [ ] The user approved the plan through `ExitPlanMode` (or the gate was
      explicitly overridden).
- [ ] `plan-writer` wrote `specs/CARSHOP-XX/plan.md` from the **approved**
      plan, without adding new decisions.
- [ ] `plan.md` contains the `Planning mode` field and the name of the
      source plan file when Plan Mode was used.
- [ ] `plan.md` maps steps to `AC-n` in TDD order and lists expected files.
- [ ] [spec-security.md](../rules/spec-security.md) checked.
- [ ] `timeline.md` has the planning-chat rows.
- [ ] Nothing needed by the next chat exists only in `~/.claude/plans/`,
      `/tmp` or the conversation.

---

## Starting each chat

Common prerequisites for every chat:

- same repository path as the previous chats (artifacts are local);
- the task branch is checked out (`git branch --show-current`), never
  `master`; after planning, chats find it by the `CARSHOP-<number>` segment
  and stop if none or more than one branch matches (see
  [branching.md](../rules/branching.md#branches-in-the-four-chat-workflow));
- the artifacts listed below exist.

| Chat | Starter prompt | Extra prerequisites | Agents | Artifacts at the end |
| --- | --- | --- | --- | --- |
| Planning | `/carshop-plan CARSHOP-XX` | Clean enough working tree to switch/create the branch | `task-reader`, `spec-writer`, (`knowledge-reader`), gate, `architect`, `plan-writer` | `spec.md`, `plan.md` (by size), `timeline.md`, branch |
| Implementation | `/carshop-implement CARSHOP-XX` | `spec.md`; `plan.md` when NON-TRIVIAL | `developer` | code, `dev-report.md` |
| Testing | `/carshop-test CARSHOP-XX` | `spec.md`; branch, HEAD and [working-tree fingerprint](#working-tree-fingerprint) match `dev-report.md`; no other chat editing the branch | `tester` | `test-report.md` |
| Review | `/carshop-review CARSHOP-XX` | `spec.md`, `dev-report.md`, `test-report.md`; latest test run's observed [working-tree fingerprint](#working-tree-fingerprint) matches the latest `dev-report.md` run and its end-of-run fingerprint matches the recomputed value (otherwise warn and stop, or continue only with explicit user confirmation) | `reviewer`, `task-manager`, `knowledge-manager` | `review-report.md`, Notion `Review`, vault note |

Every chat ends with a pt-BR message naming the next chat and its starter
prompt. No chat commits or pushes unless the user explicitly asks.

### One chat at a time

Chats on the same task run **sequentially**, not in parallel. Observed on
CARSHOP-175: a tester run halted because the implementation chat was still
applying fixes to the same working tree during the run.

- Do not start the testing chat while another chat is still editing the
  same branch; wait for the implementation chat to finish and write
  `dev-report.md` (with its fingerprint) first.
- The same applies to the review chat: start it only after the testing chat
  has written its run section. The review precheck enforces this with the
  [working-tree fingerprint](#working-tree-fingerprint) comparison.
- If the tester sees the working tree change during its run (any change
  other than the tests it added or changed), it halts without a verdict and
  records the run as halted.

---

## Timing across chats

`CLAUDE.md` requires timing every phase and reporting a
`PERFORMANCE HOTSPOT` when one phase exceeds 50% of the total. Across chats:

1. Each skill appends one row per phase to `specs/CARSHOP-XX/timeline.md`,
   using the real `date -u` output at the phase start and end. A subagent's
   harness-reported duration may be used and is labeled as such in the
   `Source` column.
2. Each chat appends only its own rows and never reorders, edits or deletes
   rows written by another chat, and never rewrites totals written by
   another chat. Running chats one at a time (see
   [One chat at a time](#one-chat-at-a-time)) keeps the table in order; a
   chat may add a dated note but never a recomputed total.
3. Time spent waiting for the user is part of the wall-clock window; when a
   phase includes it, the `Source` column says so.
4. The `reviewer` recomputes the totals: it sums the recorded phases,
   computes each phase's share, and reports the hotspot in its review section (appended to
   `review-report.md` by the main session). Missing rows are listed as
   missing; durations are never estimated or invented. The review phase
   itself is still running at that point, so the review skill reports the
   final percentages (including the review) in its closing message.

---

## Tests: TDD vs independent validation

The `developer` writes TDD tests (red → green → refactor) per AC in the
implementation chat. The `tester` writes independent acceptance/regression
tests derived from the spec in the testing chat. The policy, exception
categories and coverage target live in
[testing.md](../rules/testing.md).

---

## Obsidian task note

After the reviewer approves a task (no `BLOCKER` and no `HIGH`), the
`knowledge-manager` always writes `CarShop/Tasks/CARSHOP-XX.md` in the
vault — including TRIVIAL tasks. The note format and vault rules are in
[obsidian.md](../context/obsidian.md#task-notes). `knowledge-reader`
searches `CarShop/Tasks/` to find related past tasks.
