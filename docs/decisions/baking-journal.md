# Keep the journal readable during a page turn

**Applies to** src/components/Baking.astro, src/features/baking/*, src/assets/baking/*, src/styles/baking.css, ci/baking.mjs

**Decision** Render the opening spread in Astro. Keep one live set of controls and project temporary, inert copies of the page around the binding during a turn. When the layout or motion preference changes, discard those copies and show the last requested entry.

**Reason** The photo crop and caption height change with the screen and the entry. Projecting the current HTML lets the fold follow both layouts while preserving keyboard focus. The extra elements cost work during the turn, so the journal creates them only for motion and removes them as soon as it settles.

**Evidence** The [page controller](../../src/features/baking/pager.ts) manages reversal and cancellation for the [projected sheet](../../src/features/baking/leaf.ts). The [browser checks](../../ci/baking.mjs) exercise the static spread, rapid changes, reduced motion, touch and dialog focus.
