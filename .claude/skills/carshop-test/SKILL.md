---
name: carshop-test
description: Starts the CarShop testing chat for a CARSHOP-XX task - verifies branch and commit against the developer evidence, runs the tester agent independently from the spec, and appends a run to specs/CARSHOP-XX/test-report.md.
argument-hint: CARSHOP-XX
disable-model-invocation: true
---

# CarShop testing chat

Task: `$ARGUMENTS`

You are the **main session** of the testing chat. Follow
[docs/agents/workflow.md](../../../docs/agents/workflow.md). This chat must not
rely on the implementation conversation: the inputs are the files in
`specs/CARSHOP-XX/`, the code and the branch diff. All messages to the user
are in pt-BR. Never commit or push.

## Timing

Run `date -u +%Y-%m-%dT%H:%M:%SZ` at the real start and end of the phase and
append `| testing | tester | <start> | <end> | <duration> | <source> |` to
`specs/CARSHOP-XX/timeline.md` (create it with the header if missing).
Never invent a time.
Append only this chat's rows; never edit, reorder or delete rows or totals
written by another chat (see
[Timing across chats](../../../docs/agents/workflow.md#timing-across-chats)).

## Prechecks (stop and report in pt-BR if any fails)

1. The argument matches `CARSHOP-<number>`.
2. You are in this repository's working tree, and exactly one branch
   matches `*/CARSHOP-XX-*` (`git branch --list '*/CARSHOP-XX-*'`), checked
   out and not `master`. If none or more than one matches, stop; never
   create a branch here (see [branching.md](../../../docs/rules/branching.md)).
3. `specs/CARSHOP-XX/spec.md` exists. If not, stop; do not reconstruct it.
4. The checked-out branch and `git rev-parse HEAD` match the branch and
   commit recorded in `specs/CARSHOP-XX/dev-report.md`. If they differ,
   stop and ask the user to confirm the correct version.
5. The working-tree fingerprint, computed with the canonical command in
   [workflow.md](../../../docs/agents/workflow.md#working-tree-fingerprint)
   before the tester adds any test, matches the one in the latest
   `dev-report.md` section. If it differs, the implementation chat may
   still be editing: stop and ask the user to wait for it to finish. If the
   section has no fingerprint, say so and continue only after the user
   confirms.
6. If `dev-report.md` does not exist (legacy task), say so, show the
   current branch and HEAD, and continue only after the user confirms.

## Steps

1. Invoke the `tester` agent with the task ID. It validates every `AC-n`
   from the spec, treats `dev-report.md` as **reported** evidence, and
   appends a new dated run section to `specs/CARSHOP-XX/test-report.md`.
2. Confirm the new section exists in `test-report.md` and records both the
   observed and the end-of-run working-tree fingerprint (the review chat
   compares them; see
   [workflow.md](../../../docs/agents/workflow.md#working-tree-fingerprint)).
3. End with a pt-BR message summarizing the result and the next step:
   - all ACs covered and checks green: open a **new chat** and run
     `/carshop-review CARSHOP-XX`;
   - failures: open a **new chat** and run `/carshop-implement CARSHOP-XX`
     so the developer fixes the failures listed in `test-report.md`.
