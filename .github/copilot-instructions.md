PROJECT GOVERNANCE

This repository maintains an existing B2B/B2C
construction services platform.

NON-NEGOTIABLE RULES:

- No new product features.
- No unnecessary redesign.
- No speculative refactoring.
- Preserve existing business rules.
- Preserve French/Arabic parity.
- Preserve RTL behavior.
- Maintain backward compatibility.
- Never fabricate business data or certifications.
- Never expose secrets or production data.
- Prefer minimal, reversible changes.

ENGINEERING WORKFLOW:

- Every implementation must reference a GitHub Issue.
- Use a dedicated branch for each issue.
- Explain the proposed solution before editing.
- Identify affected files.
- Add or update regression tests.
- Run lint, tests and production build.
- Report actual results.
- Document significant architectural decisions.
- Open a Pull Request for human review.

DEFINITION OF DONE:

An issue is complete only when:
- Acceptance criteria are satisfied.
- Relevant tests pass.
- No unexplained regression exists.
- Documentation is updated when necessary.
- Changes are reviewed and traceable.
