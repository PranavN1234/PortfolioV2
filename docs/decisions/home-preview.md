# Keep Home readable before activating the portrait

**Applies to** src/pages/index.astro, src/components/Portrait.tsx, src/features/avatar/*, src/styles/home.css, ci/site.mjs

**Decision** Render the selected Home introduction and still in HTML. Activate the existing Greet clip only through Wave. Reduced motion and graphics failure retain a still. Future section destinations are inactive for this preview. Label the corner-still scroll behavior as proposed.

**Reason** Visitors can read the introduction before animation or model downloads. The owner requested Home before other pages. The first-scroll transition still needs review. The Figma fallback and existing GLB come from different avatar revisions, so the change between them needs visual acceptance.

**Evidence** The [Home walkthrough](../home-walkthrough.md) links the selected frames and implementation. [Browser checks](../../ci/site.mjs) exercise static rendering, keyboard, reduced motion, replay and model failure.
