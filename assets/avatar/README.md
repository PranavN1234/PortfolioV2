# Avatar playback

[The manifest](manifest.json) maps each section to a named group and clip in [one GLB](../../public/avatar/pranav.glb). Paths are relative to the repository root. Durations are in seconds. Keep the [transparent still](../../public/avatar/rest.webp) in the same 4:5 frame while loading, when reduced motion is requested or if graphics fail.

![Pranav in the shared resting pose](../../public/avatar/rest.webp)

| Section | Group | Clip | Seconds | Final pose |
| --- | --- | --- | ---: | --- |
| Home | `Avatar` | `Greet` | 2.5 | Back at rest after the wave |
| Projects | `Headphones` | `EquipHeadphones` | 2 | Hands released, cups over ears |
| Publications | `Glasses` | `EquipGlasses` | 2 | Frames on nose, eyes clear |
| Baking | `ChefHat` | `EquipChefHat` | 2 | Toque over hair |
| Résumé | `TieAndCollar` | `EquipTie` | 2 | Pre-tied knot at the collar |
| Contact | `Phone` | `AnswerPhone` | 1⅓ | Right hand holds the phone to the ear |

The static Journey backpack is a child of `Body`. Its `Backpack` root starts at zero scale to preserve the bare portrait. Set its local scale to (1, 1, 1) to inspect the fitted pose. `Backpack.Grip.L` marks the strap for future animation.

## Inspect the export

Run [the repository checks](../../README.md#checks-and-delivery). To inspect a specific frame after that, run this from the repository root. It writes a local screenshot to the ignored `out/` folder.

```sh
mkdir -p out
node <<'JS'
const { review } = require('./ci/preview.cjs');
review('public/avatar/pranav.glb', async page => {
  await page.evaluate(() => avatar.sample('EquipGlasses', 0.625));
  await page.locator('canvas').screenshot({path: 'out/glasses.png', omitBackground: true});
});
JS
```

The second argument to `sample` is the fraction of the clip. Try 0 for rest, 0.25 for the pickup, 0.625 for contact with the face and 1 for the final hold. Sample in descending order to inspect removal. In Blender, import the GLB into an empty 24 fps scene and switch the multi-object action for the whole animation, including its accessory group.

## Follow the glasses through a section change

1. Hide all five accessory groups before the first draw. Leave `Avatar` visible. The shared neutral stance needs no idle clip.
2. Show only `Glasses` at time zero. Play `EquipGlasses` once with the last frame clamped. The frames scale into view at pickup. Both hands carry them to the face between 0.50 and 1.25 seconds, then return to the pockets.
3. On departure, unpause the held action and set its time scale to −1. Keep the glasses visible as the hands lift them off. At zero, stop the action and hide the group. Start the next clip only after that reset. Use the same rule for every section with `reverse: true`.
4. On a click, finish removal before moving the camera closer. All five routes lead to the same bare pose. The review harness demonstrates the sequence with a fixed clock. The site controller and live chat are separate work.

The controls are parented transforms with baked animation. The same arms, wrists and fingers move throughout. `Grip.R` and `Grip.L` identify positions on the hands. Matching points such as `Glasses.R` let the checks measure contact in world space. Three.js sanitizes punctuation in node names. See the lookup in [the Chrome harness](../../ci/preview.cjs).

The harness uses a transparent orthographic frame 7.6 units high, centered at Y = 3.88 and viewed from +Z. It leaves space for the hat and crops the trousers at the bottom. Use its lighting and tone mapping to match the 800 × 1000 fallback.

## Replace a reviewed export

Review both files locally first. Put only the GLB and WebP in `public/avatar/`. Regenerate the manifest from their bytes with the following command at the repository root.

```sh
python3 -B - <<'PY'
import json, sys
from pathlib import Path
sys.path.insert(0, 'ci')
from check import MANIFEST, build_manifest
MANIFEST.write_text(json.dumps(build_manifest(Path('.')), indent=2) + '\n')
PY
```

Stage the two files and manifest together. Run `bash ci/check.sh` and inspect `git diff --cached --name-status`. Check crop, hand contact and reverse playback again whenever the animation changes. Keep source scenes, references and review recordings private.
