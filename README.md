# Portfolio V2

Pranav Iyer’s personal portfolio. Changes are reviewed through pull requests.

## Checks and delivery

Run `bash ci/check.sh` at the repository root. The tooling branch uses Python 3.11+, Node.js 20+ and Git. With B02 present, the command also installs the locked Playwright Core dependency in `ci/` and runs the offline preview in Google Chrome. Install Chrome separately on a local machine. CI uses the browser on the GitHub-hosted Ubuntu image.

Pull requests run `Portfolio / verify / Project checks` with read-only repository access. The checks reject linked files, selected private paths, incomplete bundles, checksum mismatches and external GLB resources. They verify the Greet wrist track and exercise hover, keyboard, touch and reduced motion. Review new files before pushing. CI runs after a branch reaches GitHub and cannot prevent the initial disclosure of a file.

A successful build on `main` delivers the six named B02 package files as a GitHub Actions artifact for 14 days when the bundle exists. Run the Portfolio workflow manually on `main` to rebuild the artifact. This process does not deploy a website or change DNS.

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
