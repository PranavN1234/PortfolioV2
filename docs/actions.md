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
4. [Task verification](../.github/scripts/pr_context.py) fingerprints the exact title and description and checks the live PR before commenting. [Verdict validation](../.github/scripts/review.py) rejects malformed reports and incorrect sources. Empty patches, patches above 60,000 bytes or task JSON above 32,000 bytes require manual attention. Refresh a stale base by updating the branch or reopening the draft.
5. [Linear delivery](../.github/scripts/linear_summary.py) requires one attachment for the exact PR URL, one matching PRA reference and the Portfolio V2 project ID. It sends verdict, counts, short commit, PR number and a link to the GitHub comment. Missing keys or ambiguous links skip delivery. API errors fail visibly. Repeating the same run reuses its Linear comment ID. Check for a previous GitHub comment before retrying. Blocking findings still fail publication after notification.

Only review [project hooks](../.codex/hooks.json) from a trusted checkout. Use `/hooks` in Codex CLI. Before changing either pin, inspect the [helper](../.agents/skills/capture-knowledge/knowledge.py), run `shasum -a 256 .agents/skills/capture-knowledge/knowledge.py`, update both digests and recheck host trust. To disable reviews, disable Claude review in Actions and cancel running jobs. Removing only the Linear secret stops summaries independently.
