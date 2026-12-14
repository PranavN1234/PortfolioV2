# Separate test execution from review credentials

**Applies to** .github/*, .agents/*, .codex/*, ENGINEERING-ADOPTION.json, docs/actions.md, docs/review.md, docs/engineering-setup.md, ci/check.sh, tests/*

**Decision** Run proposed code in read-only CI without review or tracker credentials. Use only trusted base code to review patch data. Build inspection packets on trusted main using fresh GitHub metadata. Preserve every changed path, retain text changes and label structural summaries and coverage gaps. A separate publisher must validate the task, sources and commits before posting. Only a verified matching ticket may receive verdict metadata.

**Reason** An incoming patch must never control a process with access to credentials. A single byte cutoff also discards useful evidence from large changes. Separate packet parts make that evidence inspectable while leaving model budgets and review decisions independent. This separation means the initial setup needs owner review and live testing on a subsequent draft.

**Evidence** [Packet regressions](../../tests/test_review_packet.py), [verification job](../../.github/workflows/verify.yml), [trusted review](../../.github/workflows/claude-review.yml) and [activation checks](../actions.md).
