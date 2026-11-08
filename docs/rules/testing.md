# Rule: Testing

- `tester` uses the testing stack officially configured in `package.json`
  — check what is actually installed before writing tests.
- If no testing stack is installed, this is a blocker/dependency to flag to
  the user, not a reason to invent a framework or fake test results.
- Goal: ≥80% coverage on new/changed code, when applicable (e.g., when the
  testing stack and coverage metric are configured).
- Tests cover the task's DoD, including relevant error paths (not just the
  happy path).
- Tests must pass before the task is considered ready for review.

## TDD during implementation

- The `developer` implements test-first (red → green → refactor), driven by
  the numbered acceptance criteria in `specs/CARSHOP-XX/spec.md`.
- A test is written and seen failing for the expected reason before the
  production code that makes it pass.
- When a criterion can't reasonably be tested first (e.g., purely visual
  styling), the developer states that explicitly in the handoff instead of
  skipping it silently.

## Independent validation

- The `tester` runs in a separate, fresh session started by the user, not
  in the implementation session, to avoid false positives from shared
  context.
- The `tester` derives its validation from the spec's acceptance criteria
  and the code, never from the developer's own report.
- The `tester` doesn't change production code; failures go back to the
  `developer`.
