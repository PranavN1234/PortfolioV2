# Portfolio V2

Pranav Iyer’s personal portfolio. The [avatar guide](assets/avatar/README.md) explains how to inspect the portrait, play the gestures and replace the two web assets.

## Run the website

Use Node 24.22.1 (`nvm install` and `nvm use` from this directory). Run `npm ci` and `npm run dev`, then open the local address Astro prints. `npm run check` checks Astro and TypeScript sources. `npm run build` writes the static site to `dist/`. `npm run preview` serves that build locally. See the [engineering guide](docs/engineering.md) for artifact review and rollback.

Read the [Home walkthrough](docs/home-walkthrough.md), or select **Home page** in CodeTour to follow the implementation in VS Code. Select **Journey** to trace the backpack transition and subway map. [Journey tour](.tours/journey.tour)

## Contributing

Start with the [project instructions](AGENTS.md) and [setup status](docs/engineering-setup.md). Follow the [review guide](docs/review.md) when preparing a draft.

## Checks and delivery

Run `bash ci/check.sh` from the repository root with Python 3.11+, Node.js 24.22.1, npm, Git and Google Chrome installed. The script installs the locked dependencies for the site and avatar tests. It builds the site and checks the static page in Chrome at phone and desktop widths.

Pull requests run `Portfolio / verify / Project checks` with read-only repository access. Python checks the tracked paths, asset inventory, hashes and animation data. The Khronos validator checks glTF structure. Chrome checks the rendered gestures, accessory changes, chat framing and reduced motion. Review the staged files before pushing. Checks on GitHub run after the branch becomes public.

Successful Portfolio checks retain the built site as `portfolio-site-<sha>` for 14 days. After verification on `main`, the Portfolio workflow packages only `public/avatar/pranav.glb`, `public/avatar/rest.webp` and `assets/avatar/manifest.json` for 14 days. Run the workflow manually on `main` to rebuild the artifact. The workflow has no deployment step.

## Reuse in another project

Once merged, pin the reviewed commit of this repository in a caller workflow. Supply a project-specific `ci/check.sh` that installs locked dependencies and runs that project's tests and build on Ubuntu. Keep deployment credentials out of this job.

```yaml
name: Project CI
on: [pull_request, push]
permissions:
  contents: read
jobs:
  verify:
    uses: PranavN1234/PortfolioV2/.github/workflows/verify.yml@REPLACE_WITH_REVIEWED_COMMIT_SHA
```

The reusable job checks out the caller's commit. The consuming project controls its release process.
