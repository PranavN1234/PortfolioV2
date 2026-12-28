# Regenerate and verify portrait assets

To regenerate the six `src/assets/greetings/look-*.webp` sheets after a rig change, install the locked root and `ci/` dependencies and run `node ci/render-greetings.mjs` with Chrome. The normal Astro build uses the checked-in sheets. Home starts with six rows of wave frames. Each corner sheet starts with one resting body. Nine rows of head angles follow, with fourteen columns per row or ten for Contact. Check the hairline and ears during a slow pointer sweep, the phone against the ear and the glossy highlights against the Home still. Scroll in both directions during the wave to verify alignment.

## Trace a change

1. The artist exports one GLB and one transparent WebP. Follow the [playback guide](../assets/avatar/README.md) to regenerate the manifest when either changes. Stage the pair and manifest together.
2. [Python validation](../ci/check.py) checks the Git index, allowed public files, asset hashes, sizes, embedded resources and actual animation tracks. [Unit tests](../ci/test_check.py) cover broken bundles.
3. The [Chrome harness](../ci/preview.cjs) loads local files through Playwright, validates glTF and samples the model with Three.js. It exercises grip contact, framing, accessory transitions, chat poses and reduced motion. It does not test a deployed website.
4. [Portfolio](../.github/workflows/portfolio.yml) calls [reusable verification](../.github/workflows/verify.yml). After successful verification on main, packaging checks integrity again and retains just the GLB, WebP and manifest for 14 days. Roll back a bad export by restoring the last reviewed trio in a new PR and rerunning the checks.
