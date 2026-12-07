# PortfolioV2 engineering setup

Pranav Iyer (GitHub `PranavN1234`) owns this public repository. The tracker is Linear **Portfolio V2** in **PranavIyer** (PRA). The setup task is PRA-8. Review task scope in the ticket and the public PR snapshot. [Requirements](requirements.md), [architecture and commands](engineering.md), [review rules](review.md) and [integration checks](actions.md) live here.

Baseline inspected on 2026-12-07 at private pilot main `b55afb6dccbffbf7f430b62f6c443327ce1cd40e`. Excluded open proposals. Its decision validation and 23 tests passed in an isolated local checkout. Inspected the context helper, hook digests, trusted review workflow and publisher dependencies. No shared standards repository was found in the owner search.

| Capability | Host and status | Evidence or next check |
| --- | --- | --- |
| Agent guidance | Repository · configured | [AGENTS.md](../AGENTS.md), [CLAUDE.md](../CLAUDE.md) and [PR template](../.github/pull_request_template.md). Verify each host reads the entry point. |
| Asset checks | Local Mac · verified | `bash ci/check.sh` on main 2772691 ran seven asset tests, integrity checks, glTF validation, 1440 and 390 px playback and reduced motion. |
| Verification and packaging | GitHub Actions · live-verified on main | [Run 47726970111](https://github.com/PranavN1234/PortfolioV2/actions/runs/47726970111). Check the draft head separately. |
| Issue tracking | Linear · live-verified for project and issue | PRA-8 is in Foundation. Confirm native attachment, handoff and post-merge status separately. |
| Cloud | Pending | No matching PortfolioV2 repository mapping was visible. Verify dependencies, execution, identity and reporting on a cloud task. |
| Repair loop | Pending | No tested persistent coordinator. Use the [manual limits](review.md). |
| Website build and deployment | Intentionally omitted | Current delivery packages verified assets only. |
| Independent Claude review | Pending | Private pilot automation awaits publication approval. Confirm repository Actions credentials and test a fresh owner draft after merge. No current review verdict. |
| Linear notification | Pending | Requires trusted publisher, repository-specific team-restricted credential, and verified clean and blocked delivery. Desktop access is separate. |
| Capture and hooks | Manual procedure configured | See [step 4](../AGENTS.md). Private helper and hooks excluded pending authorization. Runtime trust remains unverified. |

Source paths inspected in the pilot include `.agents/skills/capture-knowledge/`, `.codex/hooks.json`, `.github/workflows/claude-review.yml`, `.github/scripts/{pr_context,review,linear_summary}.py` and their tests. The project uses its own instructions and existing CI. The new `ci/test_guides.py` check runs through normal unittest discovery. The pilot fixture and credentials are intentionally excluded.
