# Architecture and verification

Astro builds the introduction in `src/pages/index.astro` and renders its React portrait into HTML. The browser loads the WebP from a relative URL. The GLB remains available for a later interactive component. The [site runtime decision](decisions/site-runtime.md) records the future server boundary.

The repository also ships a browser-ready portrait. Its runtime contract is the [manifest](../assets/avatar/manifest.json) and [playback guide](../assets/avatar/README.md). The website controller and live chat are future consumers.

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

Download `portfolio-site-<sha>` from the passing Portfolio workflow and extract it into an empty directory. The SHA identifies the tested commit (the merge commit on a PR run). Run `python3 -m http.server 4321 --bind 127.0.0.1 --directory <extracted-directory>` and open `http://127.0.0.1:4321/`. Serve the extracted files together. The foundation uses browser fonts and default styles. Astro emits a hashed React client bundle for the integration. This page has no hydration directive and makes no request for that bundle.

For an approved HTTPS preview, upload the extracted directory as a single deployment to a Cloudflare Pages Direct Upload project and open its `pages.dev` address. The free plan covers this static build. The [header rules](../public/_headers) revalidate HTML and stable avatar URLs, set WebP and GLB media types, and allow long-lived caching for hashed Astro output. The local preview server does not apply the host's `_headers` file. [Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/) · [Static request pricing](https://developers.cloudflare.com/pages/functions/pricing/) · [Headers](https://developers.cloudflare.com/pages/configuration/headers/)

If a preview fails, compare the artifact SHA with the run, check response status and content type for the page and portrait, then run `bash ci/check.sh` at that commit. A missing portrait should fail the browser check. Restore a previous passing artifact as a unit, or rebuild its commit if the artifact expired. Production hosting and domain changes require owner approval.
