# Check the static artifact before upload

**Applies to** ci/pages.py, ci/test_pages.py, ci/check.sh, docs/deployment.md

**Decision** Validate the built site against the Pages dashboard limits in credential-free CI. Keep the release operation separate from verification.

**Reason** Reusing the tested artifact avoids a second build and keeps account access out of PR jobs. New public asset types and routes require an explicit update to the upload checks.

**Evidence** [Upload tests](../../ci/test_pages.py) exercise unexpected paths and file limits documented for [Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/).
