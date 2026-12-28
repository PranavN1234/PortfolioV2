# Review a website build

Download `portfolio-site-<sha>` from the passing Portfolio workflow and extract it into an empty directory. The SHA identifies the tested commit (the merge commit on a PR run). Run `python3 -m http.server 4321 --bind 127.0.0.1 --directory <extracted-directory>` and open `http://127.0.0.1:4321/`. Serve the extracted files together. Home uses the original preview’s system fonts, local Figma assets and a hydrated React Wave control. A separate `home-screenshots-<sha>` artifact contains the browser review captures.

For an approved HTTPS preview, upload the extracted directory as a single deployment to a Cloudflare Pages Direct Upload project and open its `pages.dev` address. The free plan covers this static build. The [header rules](../public/_headers) revalidate HTML and stable avatar URLs, set WebP and GLB media types, and allow long-lived caching for hashed Astro output. The local preview server does not apply the host's `_headers` file. [Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/) · [Static request pricing](https://developers.cloudflare.com/pages/functions/pricing/) · [Headers](https://developers.cloudflare.com/pages/configuration/headers/)

If a preview fails, compare the artifact SHA with the run, check response status and content type for the page and portrait, then run `bash ci/check.sh` at that commit. A missing portrait should fail the browser check. Restore a previous passing artifact as a unit, or rebuild its commit if the artifact expired. Production hosting and domain changes require owner approval.

For the proposed production process, see the [Cloudflare release guide](deployment.md). The last step of the local suite checks the static output against the Pages dashboard upload limits.
