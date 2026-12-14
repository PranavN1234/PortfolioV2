# Separate test execution from review credentials

**Applies to** .github/*, .agents/*, .codex/*, ENGINEERING-ADOPTION.json, docs/actions.md, docs/review.md, docs/engineering-setup.md, ci/check.sh, tests/*

**Decision** Run proposed code in read-only CI without review or tracker credentials. Use only trusted base code to review patch data. Build inspection packets on trusted main using fresh GitHub metadata. Preserve every changed path, retain text changes and label structural summaries and coverage gaps. Compile the complete Claude input in a read-only job without reviewer credentials. Bind the ordered parts to both commits, task and trusted context. A separate publisher must validate the part receipts, task, sources and commits before posting. Only a verified matching ticket may receive verdict metadata.

**Reason** An incoming patch must never control a process with access to credentials. A single byte cutoff also discards useful evidence from large changes. Rebuilding the bounded parts in the same run avoids trusting an earlier artifact when a PR changes. A receipt per part catches missing acknowledgments. Reviewers still need to verify the evidence and visual results.

**Evidence** [Packet regressions](../../tests/test_review_packet.py), [verdict regressions](../../tests/test_review.py), [verification job](../../.github/workflows/verify.yml), [trusted review](../../.github/workflows/claude-review.yml) and [activation checks](../actions.md).
