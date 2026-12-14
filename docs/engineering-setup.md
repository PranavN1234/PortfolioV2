# PortfolioV2 engineering setup

Pranav Iyer (GitHub `PranavN1234`) owns this public repository. The tracker is Linear **Portfolio V2** in **PranavIyer** (PRA). The setup task is PRA-8. Review task scope in the ticket and the public PR snapshot. [Requirements](requirements.md), [architecture and commands](engineering.md), [review rules](review.md) and [integration checks](actions.md) live here.

Baseline inspected on 2026-12-07 at `PranavN1234/engineering-sandbox` main `b55afb6dccbffbf7f430b62f6c443327ce1cd40e`. Excluded open proposals. Its decision validation and 23 tests passed in an isolated local checkout. Inspected the context helper, hook digests, trusted review workflow and publisher dependencies. No shared standards repository was found in the owner search.

| Capability | Host and status | Evidence or next check |
| --- | --- | --- |
| Agent guidance | Repository · configured | [AGENTS.md](../AGENTS.md), [CLAUDE.md](../CLAUDE.md) and [PR template](../.github/pull_request_template.md). Verify each host reads the entry point. |
| Asset checks | Local Mac · verified | `bash ci/check.sh` on main 2772691 ran seven asset tests, integrity checks, glTF validation, 1440 and 390 px playback and reduced motion. |
| Verification and packaging | GitHub Actions · live-verified on main | [Run 47726970111](https://github.com/PranavN1234/PortfolioV2/actions/runs/47726970111). Check the draft head separately. |
| Issue tracking | Linear · live-verified for project and issue | PRA-8 is in Foundation. [Draft #3](https://github.com/PranavN1234/PortfolioV2/pull/3) attached automatically with the expected URL. Handoff and post-merge status remain untested. |
| Cloud | Pending | No matching PortfolioV2 repository mapping was visible. Verify dependencies, execution, identity and reporting on a cloud task. |
| Repair loop | Pending | No tested persistent coordinator. Use the [manual limits](review.md). |
| Website build and deployment | Intentionally omitted | Current delivery packages verified assets only. |
| Independent Claude review | Pending | Workflow configured in this draft. PR #3 author and [event actor](https://github.com/PranavN1234/PortfolioV2/actions/runs/47757365909) matched the owner. Verify the repository secret and run a fresh owner draft after merge. No verdict on this bootstrap change. |
| Linear notification | Pending | Publisher configured and simulated. Verify the repository-specific team-restricted credential and live clean and blocked delivery. Desktop access is separate. |
| Capture and hooks | Configured and tested locally | See [step 4](../AGENTS.md). Both hook commands verify helper SHA-256 `1813c05a04336398eb54315f1a8617516d138570b08ee009ce0a628d7b878673`. Tests exercise event payloads and tamper rejection. Actual host approval and execution remain pending. |

The draft adapts these paths from the pinned pilot, including `.agents/skills/capture-knowledge/`, `.codex/hooks.json`, `.github/workflows/claude-review.yml`, `.github/scripts/{pr_context,review,linear_summary}.py` and their tests. Project changes cover the asset and CI paths, owner reruns, trusted base reporting and matching only Portfolio V2 issues. The existing CI also runs decision validation and 23 review and hook tests. The new `ci/test_guides.py` check runs through normal unittest discovery. The pilot fixture and credentials are intentionally excluded.

## Review packet preparation

[The adoption record](../ENGINEERING-ADOPTION.json) pins the shared setup contract and records the offline review reference at `6641324e6995c538f4ad23845ba081a0fa078bef`. The Portfolio adapter is local to this repository. It uses the Portfolio workflow identity and [trusted project guidance](actions.md#prepare-a-compact-review-packet). No private repository access is required by Actions.

Local packet regression tests and read-only replay cover owner admission, Git objects, compact review data and stale inputs. Hosted preparation awaits a default-branch run. Live v2 model calls, credential changes, publishing and Linear delivery are outside this integration. A separate activation requires owner approval and verified model budgets, durable receipts, publication freshness and isolation of service credentials.
