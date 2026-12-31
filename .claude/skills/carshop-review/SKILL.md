---
name: carshop-review
description: Starts the CarShop review chat for a CARSHOP-XX task - runs the read-only reviewer and writes its report to specs/CARSHOP-XX/review-report.md, then on APPROVED (no BLOCKER/HIGH) moves the Notion task to Review and has knowledge-manager write the Obsidian task note.
argument-hint: CARSHOP-XX
disable-model-invocation: true
---

# CarShop review chat

Task: `$ARGUMENTS`

You are the **main session** of the review chat. Follow
[docs/agents/workflow.md](../../../docs/agents/workflow.md). The inputs are
the files in `specs/CARSHOP-XX/`, the code and the branch diff. All messages
to the user are in pt-BR. Never commit or push.

## Timing

Run `date -u +%Y-%m-%dT%H:%M:%SZ` at the real start and end of each phase
(`reviewer`, `task-manager`, `knowledge-manager`) and append one row per
phase to `specs/CARSHOP-XX/timeline.md` with chat `review`. Never invent a
time.
Append only this chat's rows; never edit, reorder or delete rows or totals
written by another chat (see
[Timing across chats](../../../docs/agents/workflow.md#timing-across-chats)).

## Prechecks (stop and report in pt-BR if any fails)

1. The argument matches `CARSHOP-<number>`.
2. You are in this repository's working tree, and exactly one branch
   matches `*/CARSHOP-XX-*` (`git branch --list '*/CARSHOP-XX-*'`), checked
   out and not `master`. If none or more than one matches, stop; never
   create a branch here (see [branching.md](../../../docs/rules/branching.md)).
3. `specs/CARSHOP-XX/spec.md` exists.
4. `dev-report.md` and `test-report.md` exist. For legacy tasks without
   them, say what is missing and continue only after the user confirms;
   the reviewer then has fewer **reported** sources.
5. The reviewed version is the tested version. Recompute the working-tree
   fingerprint with the canonical command in
   [workflow.md](../../../docs/agents/workflow.md#working-tree-fingerprint)
   and compare:
   - the observed fingerprint of the latest `test-report.md` run with the
     fingerprint of the latest `dev-report.md` run (the tester tested the
     version the developer handed off; a halted latest test run also
     fails this check);
   - the recomputed value with the end-of-run fingerprint of the latest
     `test-report.md` run (nothing changed after testing).

   If any value diverges or is missing, warn the user in pt-BR, showing the
   values and which pair diverges (for example, developer fixes not yet
   re-tested: run `/carshop-test CARSHOP-XX` in a new chat), and stop.
   Continue only if the user explicitly confirms; then pass the divergence
   to the `reviewer` so it is recorded in the review report.

## Steps

1. Invoke the `reviewer` agent with the task ID. It is read-only (no
   `Write`/`Edit`) and returns a `## Review N — <UTC date>` section with the
   verdict (`APPROVED` or `CHANGES REQUESTED`), findings by severity,
   observed/reported labels, and the timing/PERFORMANCE HOTSPOT analysis
   from `timeline.md`.
2. **You (the main session) append that section** to
   `specs/CARSHOP-XX/review-report.md` (create the file if missing; never
   delete earlier sections). Write it as returned; do not alter the verdict
   or findings.
3. **`APPROVED` (no `BLOCKER` and no `HIGH`):**
   1. invoke `task-manager` to move the Notion task to `Review` (never
      `Done`);
   2. invoke `knowledge-manager` to write `CarShop/Tasks/CARSHOP-XX.md` in
      the vault (always), plus ADR/Learnings/Troubleshooting/Patterns notes
      only when genuinely reusable knowledge exists.
4. **`CHANGES REQUESTED`:** do not touch Notion or the vault.
5. Record the end of the review phases in `timeline.md`, then compute the
   final share of each recorded phase (including the review) and report a
   `PERFORMANCE HOTSPOT` when one phase exceeds 50% of the total. Missing
   rows are reported as missing, never estimated.
6. End with a pt-BR message with the verdict and the next step:
   - approved: the task is in `Review` in Notion; merging and `Done` are the
     user's decision; `specs/CARSHOP-XX/` may be deleted only now that the
     vault note exists;
   - not approved: open a **new chat** and run
     `/carshop-implement CARSHOP-XX` to address the findings in
     `review-report.md`.
