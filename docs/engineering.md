# Architecture and verification

This repository currently ships a browser-ready portrait. Its runtime contract is the [manifest](../assets/avatar/manifest.json) and [playback guide](../assets/avatar/README.md). The website controller and live chat are future consumers.

## Trace a change

1. The artist exports one GLB and one transparent WebP. Follow the playback guide to regenerate the manifest when either changes. Stage the pair and manifest together.
2. [Python validation](../ci/check.py) checks the Git index, allowed public files, asset hashes, sizes, embedded resources and actual animation tracks. [Unit tests](../ci/test_check.py) cover broken bundles.
3. The [Chrome harness](../ci/preview.cjs) loads local files through Playwright, validates glTF and samples the model with Three.js. It exercises grip contact, framing, accessory transitions, chat poses and reduced motion. It does not test a deployed website.
4. [Portfolio](../.github/workflows/portfolio.yml) calls [reusable verification](../.github/workflows/verify.yml). After successful verification on main, packaging checks integrity again and retains just the GLB, WebP and manifest for 14 days. Roll back a bad export by restoring the last reviewed trio in a new PR and rerunning the checks.

## Local checks

From the repository root, run `bash ci/check.sh`. It performs the following asset checks with Python 3.11+, Git, Node 20+, npm and Chrome.

```sh
python3 -I .agents/skills/capture-knowledge/knowledge.py check
python3 -B -m unittest discover -s tests -v
python3 -m unittest discover -s ci -v
python3 ci/check.py
node --check ci/preview.cjs
npm ci --prefix ci --ignore-scripts --no-audit --no-fund
node ci/preview.cjs
```

Run the full script after staging. The index check cannot see untracked files. Review those with `git status --short`. Keep dependency versions and integrity hashes in [the lockfile](../ci/package-lock.json). There is no standalone site build, lint script or deployment job.
