# Publish one reversible avatar

**Applies to** public/avatar/*, assets/avatar/*, ci/check.py, ci/preview.cjs, ci/test_check.py

**Decision** Ship the GLB, still and manifest as one versioned bundle. Return to the common rest pose between accessories.

**Reason** Shared framing and a single rig keep the portrait continuous through section changes. The three files must change together when an export changes.

**Evidence** [Avatar PR](https://github.com/PranavN1234/PortfolioV2/pull/2), [playback checks](../../ci/preview.cjs) and [manifest](../../assets/avatar/manifest.json).
