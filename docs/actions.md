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
