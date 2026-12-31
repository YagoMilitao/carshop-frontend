---
name: carshop-plan
description: Starts the CarShop planning chat for a CARSHOP-XX task - task-reader, spec-writer, optional knowledge-reader, the Plan Mode gate, architect decisions inside Plan Mode, and plan promotion by plan-writer into specs/CARSHOP-XX/.
argument-hint: CARSHOP-XX
disable-model-invocation: true
---

# CarShop planning chat

Task: `$ARGUMENTS`

You are the **main session** of the planning chat. Follow
[docs/agents/workflow.md](../../../docs/agents/workflow.md) and `CLAUDE.md`.
All messages to the user are in pt-BR. Never commit or push.

## Timing

For every phase below, run `date -u +%Y-%m-%dT%H:%M:%SZ` at its real start
and end and append one row to `specs/CARSHOP-XX/timeline.md`
(`| planning | <phase> | <start> | <end> | <duration> | <source> |`).
Create the file with its header table if it does not exist. Never invent a
time; if one was not captured, write `—` and say so in `Source`.
Append only this chat's rows; never edit, reorder or delete rows or totals
written by another chat (see
[Timing across chats](../../../docs/agents/workflow.md#timing-across-chats)).

## Steps

1. **Validate the argument.** It must match `CARSHOP-<number>`. If not, ask
   the user for the task ID and stop.
2. **task-reader.** Invoke the `task-reader` agent with the task ID.
3. **Branch.** Following [branching.md](../../../docs/rules/branching.md):
   - find the task branch with `git branch --list '*/CARSHOP-XX-*'`: if
     exactly one exists, check it out; if more than one exists, stop and
     ask the user which one to use;
   - otherwise present to the user, in pt-BR, the suggested name
     `<type>/CARSHOP-XX-<short-description>` and the justification of the
     prefix; once the user confirms the name, create it from `master`
     (`git switch -c <branch> master`) with a clean working tree;
   - never work on `master`; never commit or push.
4. **spec-writer.** Invoke `spec-writer` to write
   `specs/CARSHOP-XX/spec.md` with the size classification. If the spec
   already exists, ask the user whether to keep it or rewrite it.
5. **knowledge-reader (when needed).** Invoke it when the spec flags it or
   when related past tasks may exist in the vault (`CarShop/Tasks/`).
6. **TRIVIAL?** Skip the gate and the plan. Go to step 10.
7. **Plan Mode gate (SMALL and NON-TRIVIAL).** You, the main session, run
   it — never delegate it to a subagent:
   1. Ask the user in pt-BR to enter Plan Mode: call `EnterPlanMode` (the
      user must approve it) or tell them to use Shift+Tab. Template:
      `A especificação de CARSHOP-XX está pronta (tamanho: <SIZE>). Antes de planejar, entre no Plan Mode: aprove o pedido do EnterPlanMode ou use Shift+Tab. Se preferir seguir sem Plan Mode, diga explicitamente "seguir sem Plan Mode".`
   2. Plan Mode is active **only** when you see the harness system reminder
      saying Plan Mode is active. Never assume it.
   3. If it is not active, show this warning and **stop** — do not start
      architectural work or invoke `architect`/`plan-writer`:
      `Atenção: o Plan Mode não está ativo. O planejamento de CARSHOP-XX está parado. Ative o Plan Mode (Shift+Tab) ou diga explicitamente "seguir sem Plan Mode" para continuar.`
   4. Continue only when Plan Mode is confirmed active, or the user
      explicitly says to continue without it. Silence, ambiguity or an
      unrelated reply keeps the gate closed: repeat the warning.
8. **Architect decisions.**
   - In Plan Mode: read `.claude/agents/architect.md` and apply it yourself
     (optionally via the `Plan` subagent instructed to follow that file).
     Write the proposed plan in Claude's plan file, including the steps
     mapped to `AC-n` in TDD order, expected files, risks and the line
     `Planning mode: Plan Mode used`. Then call `ExitPlanMode` for the
     user's approval.
   - Override (explicit "continue without Plan Mode"): invoke the
     `architect` agent normally.
9. **plan-writer (promotion).** After approval (or after the override),
   invoke `plan-writer` with the approved plan content and the source plan
   file path, to write `specs/CARSHOP-XX/plan.md`. Mandatory for
   NON-TRIVIAL; for SMALL, required when planning produced a decision or the
   gate was overridden (record `Planning mode: skipped by explicit user
   choice`). Then walk the
   [promotion checklist](../../../docs/agents/workflow.md#promotion-checklist).
10. **Close the chat.** Confirm the artifacts exist (`ls specs/CARSHOP-XX/`)
    and end with a pt-BR message listing them, the branch, and the next
    step: open a **new chat** in this same repository and run
    `/carshop-implement CARSHOP-XX`.
