---
name: capture-knowledge
description: Use when finishing a project change, recording a durable engineering decision, or preserving a verified lesson from a review in this repository.
---

# Capture project knowledge

Save the smallest fact a future contributor needs to make the next decision. Work only in this project and respect the current task's write permissions.

| Evidence | Destination |
| --- | --- |
| Agreed observable behavior | Update `docs/requirements.md` |
| Repeatable failure | Add a regression test and update the relevant guide if needed |
| Lasting design or trust boundary with a tradeoff | Update the matching `docs/decisions/<topic>.md` or create it |
| Pending review, one-off status, speculation or no durable change | Leave it on the PR. No note |

Read the relevant existing notes first. A decision note uses an H1 followed by four single-line paragraphs separated by blank lines. Use the exact labels in [the example](../../../docs/decisions/review-boundary.md). **Applies to** lists comma-separated repository file globs. **Decision** states the rule. **Reason** explains the tradeoff. **Evidence** identifies a test, file or merged PR. Use a stable topic name. If changing an accepted decision, explain why the earlier approach no longer holds.

Don't import a journal, chat transcript, raw log, credentials or another project's material. Never promote an unmerged proposal to accepted policy. If the evidence is incomplete, identify the missing fact on the PR.

Run `python3 -I .agents/skills/capture-knowledge/knowledge.py check` and inspect the diff, including new files. Include reviewed notes in the same authorized feature commit or draft PR as the code. Stay on that branch. For read-only work, suggest the change in the response. Do not independently push, merge, create a second PR or touch unrelated files.
