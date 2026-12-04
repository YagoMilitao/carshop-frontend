# Rule: Testing

- `tester` uses the testing stack officially configured in `package.json`
  — check what is actually installed before writing tests. Today that is
  Vitest (with `@vitest/coverage-v8`), jsdom, `@testing-library/react`,
  `@testing-library/user-event` and `@testing-library/jest-dom`.
- If no testing stack is installed, this is a blocker/dependency to flag to
  the user, not a reason to invent a framework or fake test results.
- Goal: ≥80% coverage on new/changed code, when applicable (e.g., when the
  testing stack and coverage metric are configured).
- Tests cover the task's DoD, including relevant error paths (not just the
  happy path).
- Tests must pass before the task is considered ready for review.
- Strict TypeScript applies to test code exactly as to production code:
  no `any`, `as any`, `@ts-ignore`, `@ts-expect-error`, or casts used only
  to silence the compiler. Type test doubles and fixtures explicitly.

## TDD during implementation

- The `developer` implements test-first (red → green → refactor), driven by
  the numbered acceptance criteria in `specs/CARSHOP-XX/spec.md`.
- A test is written and seen failing **for the expected reason** (the
  missing behavior, not a typo, import error, or broken setup) before the
  production code that makes it pass.
- Minimal code makes it pass; refactoring happens with the suite green.
- The red/green evidence and every exception are recorded in
  `specs/CARSHOP-XX/dev-report.md` (see
  [docs/agents/workflow.md](../agents/workflow.md)).

### What "test first" means per artifact type

Tests describe observable behavior, at the level a user or caller sees it.

| Artifact | Test first means | Tools |
| --- | --- | --- |
| Components | Render the component and assert what the user perceives: accessible roles, names, text, states (loading/empty/error/success), and the result of interactions. Query by role/label/text, not by class names or DOM structure. | Testing Library, `user-event`, `jest-dom` matchers, jsdom |
| Hooks | Exercise the hook through its public API (returned values and callbacks) and assert state transitions and side effects visible to the caller. | `renderHook` from Testing Library |
| Services / API clients | Assert the request contract sent at the HTTP boundary (method, path, params, body, headers per the real API contract) and how responses and errors (validation, 401/403, 404, 409, network, 5xx) are mapped. Mock only the HTTP boundary, never the unit under test. | Vitest mocks at the HTTP layer |
| Validation schemas (Zod) | Valid inputs parse to the expected output; each invalid case fails with the expected field and message. | Vitest |
| UI flows | Drive the flow as a user would (fill fields, submit, navigate) and assert the end state: success feedback, field errors, disabled/submitting states, focus/error communication. | Testing Library, `user-event` |

### TDD exceptions

When an acceptance criterion cannot reasonably be tested first, the
developer records it in `dev-report.md` as "not testable first", naming one
of these categories and a concrete justification:

1. **Purely visual styling/layout** — colors, typography, spacing, visual
   treatment with no behavioral effect.
2. **Responsive/visual composition** — breakpoint-dependent layout or image
   crop that jsdom cannot render meaningfully.
3. **Animation/motion** — timing and transitions (reduced-motion behavior
   that changes what is rendered is still testable).
4. **Impractical to test first** — any other case (for example
   documentation-only criteria, or behavior that needs a real browser or
   backend), with an explicit explanation of why.

An exception never removes the criterion: it is verified another way (dev
server, visual review) and stated as such. Behavior around the exception
(semantics, accessibility, state) remains testable first.

### Forbidden in tests

- Asserting internal implementation details: private state, internal
  function calls, component instance internals, CSS class names used only
  for styling, or snapshot-only tests standing in for behavior.
- Mocking the unit under test.
- Removing or weakening a valid assertion to make a test pass.

## Independent validation

- The `tester` runs in a separate, fresh session started by the user, not
  in the implementation session, to avoid false positives from shared
  context.
- The `tester` derives its validation from the spec's acceptance criteria
  and the code, never from the developer's own report. `dev-report.md` is
  reported evidence used only to check the version under test.
- The `tester` doesn't change production code; failures go back to the
  `developer`.
- Results are recorded in `specs/CARSHOP-XX/test-report.md`, one section per
  run.

## TDD tests vs independent tests

- **Developer TDD tests** are written before the code, one or more per
  `AC-n`, to drive the implementation. They prove the developer's reading
  of the criterion.
- **Tester independent tests** are acceptance/regression tests derived from
  the spec after implementation, without relying on the developer's
  reasoning. They catch criteria that the TDD tests cover weakly, mirror the
  implementation, or miss (error paths, edge cases).
- Both kinds follow the same rules above and count toward coverage; neither
  replaces the other.
