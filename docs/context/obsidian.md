# Knowledge Context in Obsidian

This document defines how agents in this repository should read from and
write to the CarShop personal knowledge base maintained in Obsidian.

## Nature of the integration

- Obsidian is **not** accessed via a proprietary API. The vault is made up
  of local Markdown files — the integration is done by reading those files
  directly from the file system, or from a folder synced with the
  workspace, when available in the environment.
- If no vault or synced folder is available in the current environment, the
  agent must explicitly warn the user and proceed without consulting
  Obsidian, instead of assuming or inventing vault content.

## Vault structure

Within the personal vault, CarShop knowledge must be isolated in a
dedicated folder, with the following subfolder convention:

- `CarShop/Architecture` — current architecture decisions and diagrams.
- `CarShop/ADRs` — Architecture Decision Records (one decision per file,
  with context, alternatives considered, and consequences).
- `CarShop/Studies` — study notes, library comparisons, POCs, and learnings
  that have not yet become a decision.
- `CarShop/Decisions` — product/process decisions that are not strictly
  architectural (e.g., branch conventions, review flow).
- `CarShop/Tasks` — one note per approved task (`CARSHOP-XX.md`), the
  permanent searchable record of the task's local `specs/CARSHOP-XX/`
  artifacts (see [Task notes](#task-notes)).

## Source precedence

When reconciling conflicting information between sources, agents must
follow this order (from most to least authoritative):

1. **Current code** in the repository — the source of truth for what is
   actually implemented.
2. **Approved architecture decisions** (`CarShop/Architecture`,
   `CarShop/ADRs` in Obsidian).
3. **Current task in Notion** (Task Tracker) — see
   [docs/context/notion.md](./notion.md).
4. **Obsidian study notes** (`CarShop/Studies`) — exploratory material,
   non-binding until it becomes an ADR or a decision.

In other words: Obsidian complements Notion and the repository, but never
replaces them — study notes in particular are the least authoritative
source and must not guide implementation on their own.

## Reading rules

- Reading the vault is optional and should only happen when the task at
  hand clearly benefits from historical/architectural context (e.g., a
  question about a decision already made, an ADR relevant to the area being
  touched).
- When reading, search `CarShop/Tasks/` for related past tasks (same area,
  component, or files) in addition to `Architecture`, `ADRs`, `Studies` and
  `Decisions`. Task notes record what was done; they are not decisions by
  themselves.
- **The `CarShop/` vault folder is shared across multiple CarShop
  repositories** (at least `carshop-frontend` and `carshop-backend`), not
  scoped to this repository alone. Before treating an ADR/note found in the
  vault as applicable here, check its "Related Code"/"Related Tasks"
  section: if it references paths, agent names, or a workflow shape that do
  not match this repository (e.g. `.claude/rules/*` instead of this repo's
  `docs/rules/*`, or a `coordinator` agent that does not exist in
  `.claude/agents/` here), treat it as historical context from the sibling
  repository, not as a decision binding on `carshop-frontend`. Never assume
  "no relevant note in Obsidian" without actually searching the vault first
  — an agent skipping `knowledge-reader` must say the vault was checked (or
  unavailable), not merely assert relevance is unlikely.
- Never duplicate vault content in repository files (`AGENTS.md`, `docs/`,
  etc.) — only reference the note's path/name when relevant, as is already
  done for Notion.

## Writing rules

- **Automatic writing (explicit and permanent user instruction):** whenever
  a CarShop task is completed/approved (the `reviewer` approves it with no
  blocking points), the `knowledge-manager` automatically records a note in
  the vault, without needing to ask for confirmation each time. Choose the
  subfolder based on the type of content:
  - `CarShop/ADR` — when the task involved a real architectural decision
    (framework/library swap, structural change, relevant trade-off). Follow
    the existing format (`ADR-XXX-short-title.md`: Status, Context,
    Decision, Alternatives Considered, Trade-offs, Consequences, Related
    Tasks, Related Code). Check the next available number before creating
    one.
  - `CarShop/Learnings` — a general learning that is not a standalone
    architectural decision (e.g., a coverage gap, a lesson about the
    process).
  - `CarShop/Troubleshooting` — a concrete problem found and resolved
    during the task (symptom, root cause, fix).
  - `CarShop/Patterns` — a reusable code pattern that emerged from the
    task.
  - `CarShop/Architecture` — an update to an already-existing architecture
    document (not a new one-off decision).
  Not every task requires a note in every subfolder — write only what is
  genuinely relevant. The exception is `CarShop/Tasks`: the task note is
  **always** written for an approved task, including TRIVIAL tasks (see
  [Task notes](#task-notes)).
- Outside this exception, agents must not write to or edit vault files as
  an unrequested side effect (e.g., mid-implementation, before the
  `reviewer`'s approval).
- **Never store secrets, tokens, passwords, or `.env` content** in the
  vault, in any note.
- Local vault paths (or a folder synced within this repository) must be
  added to `.gitignore` whenever they exist in this working directory, to
  avoid accidentally committing personal/private content.

## Task notes

`CarShop/Tasks/CARSHOP-XX.md` is written by the `knowledge-manager` after
the `reviewer` approves the task with no blocking findings (no `BLOCKER` and
no `HIGH`). It is the
permanent record that allows the local `specs/CARSHOP-XX/` directory to be
deleted (see [docs/agents/workflow.md](../agents/workflow.md)). If the note
already exists (re-review), update it instead of creating a duplicate.

The vault is local and outside this repository. Its location comes from the
optional, non-secret `OBSIDIAN_VAULT_ID` environment variable defined in
`CLAUDE.md`; task notes go to the `Tasks/` folder of the CarShop vault it
points to. Never write a machine-specific vault path in versioned files. If
the variable or the vault is unavailable, the responsible agent reports the
missing context and continues when the task can safely proceed; the
`knowledge-manager` reports that the task note could not be written, and
`specs/CARSHOP-XX/` must be kept.

Template:

```markdown
# CARSHOP-XX — <title>

- Repository: carshop-frontend
- Branch / PR: <branch> / <PR link or "not opened">
- Size: TRIVIAL | SMALL | NON-TRIVIAL
- Planning mode: Plan Mode used | skipped by explicit user choice | not applicable
- Review: approved on <UTC date>

## Objective

## Acceptance criteria
<AC-n list with final status>

## Decisions
<key decisions and links to ADR/Decisions notes, if any>

## Files changed

## Tests
<tester result summary: commands, coverage vs 80%, failures fixed>

## Timing
<phase shares from timeline.md and PERFORMANCE HOTSPOT, if any>

## Related
<related tasks and notes>
```

Never copy secrets, tokens, passwords, `.env` content, or customer personal
data into the note — [docs/rules/spec-security.md](../rules/spec-security.md)
applies.

## Quick summary (agent checklist)

- [ ] Confirmed whether a vault/synced folder is available in the
      environment before attempting to read or write
- [ ] Precedence respected: code > approved decisions > Notion task >
      Obsidian study notes
- [ ] At the end of a task approved by the `reviewer`, the task note
      `CarShop/Tasks/CARSHOP-XX.md` always recorded, plus a note in the
      correct vault subfolder (ADR/Learnings/Troubleshooting/Patterns/
      Architecture) when genuinely relevant
- [ ] No secrets, tokens, passwords, or `.env` content referenced or copied
      into the vault
- [ ] Local vault paths in `.gitignore`, when applicable
