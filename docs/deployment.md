# Cloudflare release draft for pranavniyer.com

[PRA-33](https://linear.app/pranaviyer/issue/PRA-33/document-deployment-and-rollback-then-launch-after-approval) uses the Git-connected Worker `portfoliov2`. Confirm automatic deployment settings before merging. A push to the configured production branch can publish independently of GitHub checks. Keep production triggers disabled until Pranav approves release.

## Workers Builds

Use the repository root, Node from `.nvmrc`, build command `npm run build` and deploy command `npx --yes wrangler@4.173.1 deploy`. The [configuration](../wrangler.json) supplies the connected Worker name, compatibility date and static assets directory. For a local check after building, append `--dry-run` to the deploy command. A dry run cannot verify account access or DNS.

For PR builds, use `npx wrangler preview`. The empty `previews` object enables this command while keeping the asset directory and compatibility date at the top level. Verify the preview URL on the Cloudflare check for the current PR commit.

After approval, record the current production version and deploy the reviewed commit. Verify the workers.dev URL before adding `pranavniyer.com` and `www.pranavniyer.com` under Worker Settings → Domains & Routes → Custom Domain. Save existing DNS and redirects first. Resolve conflicts with the owner and preserve email records. Redirect www to the apex preserving path and query. Run the HTTPS checks below. For a failed update, restore the previous version from Worker Deployments and repeat verification. Restore DNS and redirects separately if changed.

## Activate chat on the existing Worker

Keep the static build and PR preview commands above. After owner approval, change
only the production deploy command for `portfoliov2` on `main` to the following.
Use a clean build with the locked dependencies. The production build sets
`CHATBOT_ENABLED=true` and bundles the approved snapshot. Never use this command
for a branch preview.

```sh
npm run build:production && npx wrangler deploy --config out/production/server/wrangler.json
```

Before switching, run `bash ci/production-chat.sh` with Chrome, both npm installs
and local ports 8890 and 8891 free. This checks the generated configuration, runs a dry
run and serves the built site with a fake AI binding. Confirm the private
[preview checks](knowledge-chat.md), active routes, existing bindings, Workers AI
access, available rate limit namespace 7602 and compatibility of the first
SQLite ChatBudget migration with the deployed Worker. Record the current version
and deploy command. No DNS change or browser key is needed.

After release, visit the ordinary domain without a query string. Check Home,
then open the avatar in Journey. Ask about Amazon, verify a cited response from
`POST /api/chat` and check Workers AI metrics for inference. Check an unknown
question and the selected paper in Publications. Avoid logging visitor text.

To stop inference, redeploy the generated config with
`--var CHATBOT_ENABLED:false` and suspend automatic releases until fixed.
For a full rollback, restore the prior static deployment and command. A Durable
Object migration can prevent version rollback. In that case serve the previous
static assets with the migrated class retained and chat disabled. Never delete
the namespace during rollback.

## Alternative for manual Pages uploads

The remaining Pages instructions apply only if switching to Direct Upload. Keep each hostname attached to one service at a time.

## Prepare one release

1. Select a successful **Portfolio** push run on main. Record the commit, run URL and previous production deployment ID. Download `portfolio-site-<sha>` from that run. Keep its ZIP unchanged. The avatar package and screenshots are separate artifacts.
2. Extract into an empty directory. Run the following from a trusted checkout with the downloaded ZIP path substituted. Keep the ZIP checksum with the release record. Compare it again before production upload.

```sh
zipfile="$HOME/Downloads/portfolio-site-<sha>.zip"
shasum -a 256 "$zipfile"
site=$(mktemp -d)
unzip -q "$zipfile" -d "$site" &&
  python3 ci/pages.py "$site" &&
  python3 -m http.server 4321 --bind 127.0.0.1 --directory "$site"
```

3. Inspect http://127.0.0.1:4321/ at phone and desktop widths. Check the portrait, navigation, Baking photos and Contact links. Stop on validation errors or unexpected content. The checker validates paths and sizes only. Review the source and passing run before trusting the files.

## Preview and rehearse

After preview approval, create a separate rehearsal project under Workers & Pages using [Pages Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/). Its pages.dev URL is public. Leave custom domains disconnected. Upload a previous passing ZIP and then the candidate as production deployments **on the rehearsal project only**. Check each URL. In Deployments, select the earlier successful production deployment and choose Rollback to this deployment. Verify the old build returns, then restore and recheck the candidate. Record both IDs and results. Preview deployments cannot be rollback targets.

## Cut over after release approval

1. Confirm the Cloudflare zone is active in the same account. Save the existing apex and www DNS records and redirect rules. Resolve conflicts with Pranav before replacing records. Preserve email and verification records.
2. Create a dedicated production Pages Direct Upload project or use its existing production deployment flow. Upload the identical verified ZIP. Check the production pages.dev URL first. Stop if any files fail to upload.
3. Under Pages → Custom domains, [attach](https://developers.cloudflare.com/pages/configuration/custom-domains/) `pranavniyer.com` and `www.pranavniyer.com`. Follow the DNS prompts and wait for both names to be active with valid HTTPS. Keep www proxied.
4. Add a [Single Redirect](https://developers.cloudflare.com/rules/url-forwarding/examples/redirect-www-to-root/) matching only hostname `www.pranavniyer.com`. Use dynamic target `concat("https://pranavniyer.com", http.request.uri.path)` and preserve the query string. Test with 302 before switching to 301. Verify HTTP upgrades to HTTPS on the apex.

## Verify and recover

```sh
curl -fsSI https://pranavniyer.com/
curl -fsSI 'https://www.pranavniyer.com/avatar/rest.webp?check=1'
curl -fsSI https://pranavniyer.com/avatar/rest.webp
curl -fsSI https://pranavniyer.com/avatar/pranav.glb
```

Expect 200 HTML with no-cache, a single redirect retaining the path and query on the apex, then 200 image/webp and model/gltf-binary for the direct asset checks. Repeat the browser checks over HTTPS, including reduced motion and a hard refresh. Record the deployment ID, SHA and results on PRA-33.

For a bad release, use the rehearsed [Pages rollback](https://developers.cloudflare.com/pages/configuration/rollbacks/) on production and repeat verification. Keep the last passing ZIP outside Git beyond the 14-day Actions retention period. If the deployment expired, upload that verified archive with approval. For a first launch with no previous deployment or a routing failure, disable the new redirect, detach the new custom domains and restore the saved records and rules with owner approval. Pages rollback leaves DNS and redirect rules unchanged.

## Optional Cloudflare account checks in Codex

Connect the [official Cloudflare MCP server](https://github.com/cloudflare/mcp) locally. Skip the add command if already configured. If prompted during setup, complete OAuth once in the browser.

```sh
codex mcp add cloudflare --url https://mcp.cloudflare.com/mcp
codex mcp login cloudflare
```

Select only read access for the relevant account, zone, DNS, Pages and redirect rules. Cancel if the offered permissions are broader than intended. Keep OAuth credentials outside Git and Actions. In a connected session, ask Codex to report zone activation, conflicting apex or www records, existing Workers and Pages custom domains, redirect targets and the current production deployment ID. Compare those results with the release record before and after cutover. Do not include unrelated DNS records in public issues. To disconnect, run `codex mcp logout cloudflare` then `codex mcp remove cloudflare`.
