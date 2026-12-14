# How to review a change

Begin with the linked task and the observable outcome. Walk the owner through the change in execution order. Explain what each important file contributes, which existing behavior it depends on and how to reproduce a failure. For example, follow a glasses change from its manifest entry to the wrist tracks, the hold and reverse sequence, then the phone-size playback check.

## Evidence and verdict

- Compare the PR snapshot against [requirements](requirements.md), [architecture](engineering.md) and applicable [decisions](decisions/). Inspect a counterexample, data exposure, permissions and rollback. Identify anything CI cannot prove.
- Cover summary, correctness, architecture, security and tests inspected even when clean. Keep optional improvements separate. A blocker needs a stable ID, file and line, impact and exact reproduction. Critical security or irreversible data risks go directly to Pranav.
- Validate the actual Actions result for the head SHA separately. Confirm the trusted review matches the current head, base and PR title and description. A changed task requires an updated PR snapshot and a new review even when code is unchanged. A missing, skipped, failed, stale or incomplete review remains unverified.

## Resolve findings

One coordinator tracks completed reviews on the issue. Reproduce a blocker and fix it with a regression test, or supply counterevidence. Run the full checks again and obtain a fresh review. Stop for the owner at a critical finding, a second rejection of the same dispute following one evidence-backed response, or five completed rounds including the first. These are manual limits until a persistent coordinator is verified.

Handoff requires current passing checks and a matching explicit CLEAN verdict with no blockers. Link the review on the issue. A comment never authorizes merge. Move to In Review at the agreed owner handoff and verify Done only after merge and acceptance. Only Pranav marks a draft ready, merges or authorizes release.

## Review packet coverage

Use the [packet guide](actions.md#prepare-a-compact-review-packet) to inspect a large proposal. Confirm the exact PR, base, head, task and packet hashes. Read all parts, check any missing coverage against the original objects and inspect visual evidence separately. For a [Claude review](actions.md#claude-input-and-coverage), match the acknowledged part count to the preparation log for the same run. Missing or reordered receipts invalidate the result. COMPLETE describes the available packet data only. INCOMPLETE requires separate examination of the listed gaps. Neither status satisfies the CLEAN handoff requirement.
