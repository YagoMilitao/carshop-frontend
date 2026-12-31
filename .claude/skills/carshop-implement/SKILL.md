---
name: carshop-implement
description: Starts the CarShop implementation chat for a CARSHOP-XX task - verifies prerequisites, runs the developer agent with TDD against specs/CARSHOP-XX/spec.md, and persists specs/CARSHOP-XX/dev-report.md.
argument-hint: CARSHOP-XX
disable-model-invocation: true
---

# CarShop implementation chat

Task: `$ARGUMENTS`

You are the **main session** of the implementation chat. Follow
[docs/agents/workflow.md](../../../docs/agents/workflow.md). This chat has no
access to the planning conversation: the only inputs are the files in
`specs/CARSHOP-XX/` and the repository. All messages to the user are in
pt-BR. Never commit or push unless the user explicitly asks.

## Timing

Run `date -u +%Y-%m-%dT%H:%M:%SZ` at the real start and end of the phase and
append `| implementation | developer | <start> | <end> | <duration> | <source> |`
to `specs/CARSHOP-XX/timeline.md` (create it with the header if missing).
Never invent a time.
Append only this chat's rows; never edit, reorder or delete rows or totals
written by another chat (see
[Timing across chats](../../../docs/agents/workflow.md#timing-across-chats)).

## Prechecks (stop and report in pt-BR if any fails)

1. The argument matches `CARSHOP-<number>`.
2. You are in this repository's working tree (`git rev-parse --show-toplevel`).
3. Exactly one branch matches `*/CARSHOP-XX-*`
   (`git branch --list '*/CARSHOP-XX-*'`), it is checked out, and it is not
   `master`. If none or more than one matches, stop; never create a branch
   here (see [branching.md](../../../docs/rules/branching.md)).
4. `specs/CARSHOP-XX/spec.md` exists. If it does not, stop: do not
   reconstruct it from Notion or memory; ask the user to run
   `/carshop-plan CARSHOP-XX`.
5. `specs/CARSHOP-XX/plan.md` exists when the spec size is NON-TRIVIAL.
6. If a previous `test-report.md` or `review-report.md` exists, its latest
   section lists the failures to fix in this run.

## Steps

1. Invoke the `developer` agent with the task ID. It implements test-first
   per `AC-n` (see [testing.md](../../../docs/rules/testing.md)) and writes
   `specs/CARSHOP-XX/dev-report.md`.
2. **Dev server validation** when the task changes application behavior or
   UI: start `next dev` on a free port of your own (for example
   `npx next dev -p 3100`), capture **its** PID, check the affected
   routes, then stop only that PID. Never kill the user's dev server and
   never use `pkill`/`killall` on `next dev`. Record the port and result in
   `dev-report.md`, or why it was not applicable.
3. Confirm `dev-report.md` exists and contains branch, `git rev-parse HEAD`,
   the working-tree fingerprint (computed last, see
   [workflow.md](../../../docs/agents/workflow.md#working-tree-fingerprint)),
   the AC table, exceptions and command results.
4. End with a pt-BR message summarizing the result and the next step: open
   a **new chat** in this same repository and run `/carshop-test CARSHOP-XX`.
