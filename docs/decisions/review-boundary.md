# Separate test execution from review credentials

**Applies to** .github/*, .agents/*, .codex/*, docs/actions.md, docs/review.md, ci/check.sh, tests/*

**Decision** Run proposed code in read-only CI without review or tracker credentials. Use only trusted base code to review patch data. A separate publisher must validate the task, sources and commits before posting. Only a verified matching ticket may receive verdict metadata.

**Reason** An incoming patch must never control a process with access to credentials. This separation means the initial setup needs owner review and live testing on a subsequent draft.

**Evidence** [Verification job](../../.github/workflows/verify.yml), [trusted review](../../.github/workflows/claude-review.yml) and [activation checks](../actions.md).
