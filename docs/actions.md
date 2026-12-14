# Running and verifying integrations

## PR and issue handoff

Use one Portfolio V2 issue in the **PranavIyer** team (PRA). Start with outcome, criteria, constraints, edge case and verification. Use the actual issue URL and a plain `Refs` line with its ID in [the PR template](../.github/pull_request_template.md). Use `Closes` only when merging completes that issue. Check the exact PR URL in the ticket attachments separately from its status. See [Linear’s GitHub integration](https://linear.app/docs/github).

Keep In Progress while implementing. Move to In Review at owner handoff after checking the verdict and CI. Verify Done after acceptance and merge. Preserve a direct review permalink on the issue. If the scope changes, confirm it with Pranav and update both the ticket and PR. Editing a ticket alone does not refresh the review.

## Verify the boundary

Keep the [Portfolio checks](../.github/workflows/portfolio.yml) independent of credentials. For any trusted review workflow, require the same repository, base main, owner author and owner actor. Confirm both identities in the run. Exclude fork and bot events. Check out the exact trusted base, use read-only tools on patch data, and never execute proposed code in a credentialed job. See [GitHub’s event guidance](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#pull_request_target).

After owner merge use a fresh owner-authored draft with a synthetic task. Ask for two synthetic malformed-asset cases and initially include one. Expect a detailed BLOCKED finding and failing publisher. Add the missing case without changing the criteria. Expect passing CI and a CLEAN review on the new head. Confirm that changing the description invalidates the old task reference and a changed base invalidates publication. Confirm the exact ticket attachment and review permalink for both verdicts. Keep automation off for unverified identities.

## Host checks

Use repository instructions on any host. Before trusting project hooks, inspect the commands and exact helper digest in a trusted checkout. Check actual SessionStart and Stop behavior after approval using the [Codex hook instructions](https://learn.chatgpt.com/docs/hooks). Do not rely on the presence of a file as evidence.

For [cloud execution](https://learn.chatgpt.com/docs/environments/cloud-environment), first verify the repository mapping, locked packages, Chrome availability and how results reach the issue. Run the same checks on a disposable branch there. Avoid parallel coordinators for one task. Disable a failing integration, cancel its active runs and revoke exposed credentials. Keep CI running separately.

## Activate the trusted review

1. In [PortfolioV2 Actions secrets](https://github.com/PranavN1234/PortfolioV2/settings/secrets/actions), verify `CLAUDE_CODE_OAUTH_TOKEN` for the [pinned Claude action](https://github.com/anthropics/claude-code-action/blob/d305b0f28abc435c6c13fb5a49abec683fbfc74f/docs/setup.md). Create a dedicated token locally with `claude setup-token` when needed. Keep it out of chat, Git, issue text and logs.
2. For issue summaries, verify `LINEAR_API_KEY` in that repository. Use a [restricted key](https://linear.app/docs/api-and-webhooks) with only Read and Create comments for PRA. Do not transfer secrets from other projects. Only the notification step receives this key.
3. The [workflow](../.github/workflows/claude-review.yml) runs from main when eligible PRs open, reopen, change head or are edited. The bootstrap PR cannot activate its own review. Run the synthetic test above after owner merge. Inspect the latest bot comment in the PR conversation. Verify the full head, trusted base, source list and task reference. A green Portfolio check alone does not establish review.
4. [Task verification](../.github/scripts/pr_context.py) fingerprints the exact title and description and checks the live PR before Claude runs and again before commenting. [Verdict validation](../.github/scripts/review.py) rejects malformed reports, incorrect sources and missing or out-of-order part receipts. Empty comparisons, incomplete coverage, more than three parts or task JSON above 32,000 bytes require manual attention. After a workflow change lands on main, trigger a fresh event on an open draft, for example by editing its description. Retrying an old run uses the old workflow.
5. [Linear delivery](../.github/scripts/linear_summary.py) requires one attachment for the exact PR URL, one matching PRA reference and the Portfolio V2 project ID. It sends verdict, counts, short commit, PR number and a link to the GitHub comment. Missing keys or ambiguous links skip delivery. API errors fail visibly. Repeating the same run reuses its Linear comment ID. Check for a previous GitHub comment before retrying. Blocking findings still fail publication after notification.

Only review [project hooks](../.codex/hooks.json) from a trusted checkout. Use `/hooks` in Codex CLI. Before changing either pin, inspect the [helper](../.agents/skills/capture-knowledge/knowledge.py), run `shasum -a 256 .agents/skills/capture-knowledge/knowledge.py`, update both digests and recheck host trust. To disable reviews, disable Claude review in Actions and cancel running jobs. Removing only the Linear secret stops summaries independently.

## Claude input and coverage

The [Claude adapter](../.github/scripts/claude_packet.py) compiles the exact event comparison with the same compiler as the inspection workflow. It runs on a separate runner with read-only repository access, the trusted base installation of Sharp and no review or tracker credentials. It requires COMPLETE coverage of every changed path. The inspection workflow stays independent so edits can trigger a fresh review without waiting for a CI artifact.

The preparation job sends up to three raw 60,000-byte parts through same-run [job outputs](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#jobsjob_idoutputs). Each is base64 encoded separately. Only the unpack step receives these values through environment variables. A digest binds the ordered part hashes to both commits, the task and trusted guidance. The review runner independently reconstructs that context and verifies the digest before writing fixed filenames. Missing outputs fail the review.

To keep long lines readable, the adapter displays the untrusted description as a JSON array of strings. Join them with no separator to recover the original. Inside a part, a line starting with a pipe continues the preceding line. Remove the inserted newline and pipe to reconstruct it. Task and packet digests use the original data.

One existing read-only Claude session receives the ordered filenames and must return the random receipt at the end of each part. Check the acknowledged count in the comment. Receipts confirm access to the markers. They cannot establish comprehension, visual correctness or token usage. The existing ten-turn limit and twelve-minute review timeout apply to the whole session. If a read is truncated or the session runs out of budget, require a complete new review. Never count a partial response as CLEAN.

Run `python3 -B -m unittest discover -s tests -p 'test_review*.py' -v` to test packet transfer and publication offline. After owner merge, use an eligible multi-part draft to check the preparation count, the posted count and the matching task and commits. Verify CI separately. To roll back this integration, revert the Claude adapter, workflow and corresponding validator together. The inspection workflow can continue to run.

## Prepare a compact review packet

[Prepare review packet](../.github/workflows/review-packet.yml) runs on the default branch after a successful Portfolio pull request run. For a description change or an older open draft, run the same workflow on main with the PR number. Manual preparation records no upstream CI run. Always verify CI separately. This workflow produces a downloadable artifact for manual inspection only.

1. [Admission](../.github/scripts/prepare_review.py) checks the owner, triggering actor, current main, repository and PR association against fresh GitHub metadata. Automatic runs also verify the exact upstream workflow, run attempt and head. The job grants read access to contents, actions and pull requests. It checks out trusted main and fetches the proposed commit as public Git objects. It never checks out the proposed tree or consumes upstream artifacts.
2. The [compiler](../.github/scripts/review_packet.py) inventories additions, modifications and deletions from the unique merge base. It keeps unified text diffs with one context line. Changed npm records accompany the lockfile diff when small. For the two Home grids only, long numeric path data can become lengths and hashes. [Image decoding](../.github/scripts/review_assets.mjs) uses the trusted base's locked Sharp installation and records dimensions and a pixel digest for supported static site WebPs and PNGs. Inspect visual results separately.
3. The job repeats admission before upload. A changed title, description, head, base or run invalidates the snapshot. A packet describes the snapshot when it was made. Check current inputs again before using it.

Download the one-day review packet artifact from the run. Read trusted guidance.md separately from task.json and proposed content. Check manifest.json for commit IDs, reference version, coverage gaps and SHA-256 values. Concatenate part files in numeric order before interpreting byte offsets. Each file's offset and length identify its exact bytes in that stream. A single long hunk can span parts. No path from a proposal becomes an output filename.

The transport allows up to three 60,000-byte parts. Guidance, task and inventory are separate. Byte limits do not establish provider token usage. Missing blobs, unsupported binaries, symlinks or an oversized dependency diff require manual inspection. An ambiguous comparison, missing inventory, excessive part count or stale snapshot stops delivery. A packet cannot issue a verdict, post a comment or notify Linear. No provider runs here.

Run the regression suite with `python3 -B -m unittest discover -s tests -p test_review_packet.py -v`. Use the same version of the setup-project adoption helper to audit [the record](../ENGINEERING-ADOPTION.json). A profile reconstructed from the record must give an empty plan. The pinned v2 reference identifies the tested offline baseline. The Portfolio reviewer uses the local unified patch representation. The shared v2 orchestrator and its provider budgets remain separate.

To roll back preparation, disable the packet workflow and cancel outstanding runs, or revert its scoped change. The website, Portfolio verification, packaging and existing reviewer are independent.
