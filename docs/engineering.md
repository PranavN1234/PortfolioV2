# Architecture and verification

Astro builds Home in `src/pages/index.astro`. The page displays the selected Figma still while its React portrait control hydrates. Wave loads a sheet of transparent frames from the matching Blender render on first activation. The [Home walkthrough](home-walkthrough.md) explains responsive styles, failure handling and proposed scroll behavior. The [site runtime decision](decisions/site-runtime.md) records the future server boundary.

The [Baking journal](../src/components/Baking.astro) and its client controls share [one ordered list](../src/features/baking/bakes.ts) of entries and local WebP images. Keep the original photos outside the repository. The [page turn](decisions/baking-journal.md) uses the browser layout and the portrait reuses the chef’s hat sheet from Engineering.

The repository also ships a browser-ready portrait. Its runtime contract is the [manifest](../assets/avatar/manifest.json) and [playback guide](../assets/avatar/README.md). The site plays rendered frames without loading the GLB. Live chat remains separate.

The [hover controller](../src/features/avatar/hover.ts) measures proximity to the unscaled portrait. Only Home plays a greeting. The [section controller](../src/features/avatar/catalogue.ts) handles accessory changes. The [head tracker](../src/features/avatar/tracking.ts) smooths pointer motion and the [head renderer](../src/features/avatar/head.ts) aligns the four nearest views using the shape of the face. The [tracking decision](decisions/portrait-tracking.md) explains loading and fallback.

To regenerate the six `src/assets/greetings/look-*.webp` sheets after a rig change, install the locked root and `ci/` dependencies and run `node ci/render-greetings.mjs` with Chrome. The normal Astro build uses the checked-in sheets. Home starts with six rows of wave frames. Each corner sheet starts with one resting body. Nine rows of head angles follow, with fourteen columns per row or ten for Contact. Check the hairline and ears during a slow pointer sweep, the phone against the ear and the glossy highlights against the Home still. Scroll in both directions during the wave to verify alignment.

[Contact](../src/components/Contact.astro) renders the postcard and links at build time. A small script enables copying. The [section portrait](decisions/section-portrait.md) shares the phone animation with the Engineering viewer. The [postcard styles](../src/styles/contact.css) keep the phone below the card on smaller screens.

## Trace a change

1. The artist exports one GLB and one transparent WebP. Follow the playback guide to regenerate the manifest when either changes. Stage the pair and manifest together.
2. [Python validation](../ci/check.py) checks the Git index, allowed public files, asset hashes, sizes, embedded resources and actual animation tracks. [Unit tests](../ci/test_check.py) cover broken bundles.
3. The [Chrome harness](../ci/preview.cjs) loads local files through Playwright, validates glTF and samples the model with Three.js. It exercises grip contact, framing, accessory transitions, chat poses and reduced motion. It does not test a deployed website.
4. [Portfolio](../.github/workflows/portfolio.yml) calls [reusable verification](../.github/workflows/verify.yml). After successful verification on main, packaging checks integrity again and retains just the GLB, WebP and manifest for 14 days. Roll back a bad export by restoring the last reviewed trio in a new PR and rerunning the checks.

## Local checks

From the repository root, run `bash ci/check.sh`. It runs the following asset checks with Python 3.11+, Git, the Node version in `.nvmrc`, npm and Chrome.

```sh
python3 -I .agents/skills/capture-knowledge/knowledge.py check
python3 -B -m unittest discover -s tests -v
python3 -m unittest discover -s ci -v
python3 ci/check.py
node --check ci/preview.cjs
npm ci --prefix ci --ignore-scripts --no-audit --no-fund
node ci/preview.cjs
```

Run the full script after staging. The index check cannot see untracked files. Review those with `git status --short`. Keep dependency versions and integrity hashes in [the lockfile](../ci/package-lock.json). The script then runs the root npm clean install, strict `astro check`, static build and [website smoke test](../ci/site.mjs). The root lockfile covers the website. The `ci/` lockfile covers the existing browser and glTF tools.

## Review a website build

Download `portfolio-site-<sha>` from the passing Portfolio workflow and extract it into an empty directory. The SHA identifies the tested commit (the merge commit on a PR run). Run `python3 -m http.server 4321 --bind 127.0.0.1 --directory <extracted-directory>` and open `http://127.0.0.1:4321/`. Serve the extracted files together. Home uses the original preview’s system fonts, local Figma assets and a hydrated React Wave control. A separate `home-screenshots-<sha>` artifact contains the browser review captures.

For an approved HTTPS preview, upload the extracted directory as a single deployment to a Cloudflare Pages Direct Upload project and open its `pages.dev` address. The free plan covers this static build. The [header rules](../public/_headers) revalidate HTML and stable avatar URLs, set WebP and GLB media types, and allow long-lived caching for hashed Astro output. The local preview server does not apply the host's `_headers` file. [Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/) · [Static request pricing](https://developers.cloudflare.com/pages/functions/pricing/) · [Headers](https://developers.cloudflare.com/pages/configuration/headers/)

If a preview fails, compare the artifact SHA with the run, check response status and content type for the page and portrait, then run `bash ci/check.sh` at that commit. A missing portrait should fail the browser check. Restore a previous passing artifact as a unit, or rebuild its commit if the artifact expired. Production hosting and domain changes require owner approval.

For the proposed production process, see the [Cloudflare release guide](deployment.md). The last step of the local suite checks the static output against the Pages dashboard upload limits.

## Local chat scaffold

Run `node --test tests/chat.test.mjs` with the locked dependencies. For manual testing, start
`CHAT_MOCK=1 npm run dev` and use the local port printed by Astro.

```sh
curl -i http://localhost:4321/api/chat -H 'Content-Type: application/json' \
  -d '{"question":"What color is the demo?","history":[]}'
```

Expect `{"answer":"The demo is teal.","sources":["fixture-1"]}`. Other questions get an
unknown answer and no sources. Restart without the flag for 503 (disabled). The route
exists only in development. The handler stores and logs no messages.

The local limits are 8192 bytes of JSON, six optional history entries with a user or
assistant role and content, and 1000 UTF-16 units per nonblank question, turn or answer.
Responses include at most four source IDs. Errors use `{"error":"code"}` with 400 for
invalid input, 413 for size, 415 for media type and 502 for service or output failure.
Lookup and generation share a three-second deadline (504) and receive the abort signal.
Request cancellation maps to 499 if a response can still be delivered.

Before live use, verify adapter disconnect handling and upload deadlines, agree on retention
and latency, enforce rate, token and cost limits, and validate citations against approved sources.

### Try cited answers offline

Run `node scripts/ask.mjs "Tell me about Leya"` from the repository root with Node 24.
Each quoted argument is a turn. This calls the handler in memory. No server, credentials,
network, model, transcript file or changes to the Astro endpoint are involved. Use public
test questions since shell history can retain command arguments.

The [reader](../src/chat/retrieval.ts) reloads the five [knowledge files](../knowledge/README.md)
on each turn. Until the owner approves a record, expect the Contact fallback. Run
`node --test tests/chat.test.mjs tests/retrieval.test.mjs` to exercise positive cases with
synthetic records and check the real files without changing their status.

Each short record is one passage. All significant question words must occur in the same
approved title or summary. A unique match returns that text with the record ID, revision
and first source URL. Multiple matches prompt clarification. Missing matches return no links.
“Who wrote it?” and “When was it published?” use the last user topic to look up the
current authors or year. “Tell me more” repeats the current summary. Assistant history
is ignored. This baseline cannot infer synonyms, resolve factual contradictions or check
whether a cited page still supports the claim.

Bump the revision on every change, including approval or withdrawal. Keep revoked records
as tombstones. Invalid links, conflicting duplicate IDs or stale revisions cause a 502
instead of serving a previous answer. Repair the source at a higher revision and retry.
Revision checks last for one process. Before deployment, preserve revocations across
restarts and Git rollbacks, review the real benchmark with the owner and agree on cost,
quality, latency and retention limits. The synthetic timing excludes disk and network I/O.

[Corner Avatar preview](chat-preview.md) · Development only.
