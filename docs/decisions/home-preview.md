# Keep Home readable before activating the portrait

**Applies to** src/pages/index.astro, src/components/Portrait.tsx, src/features/avatar/*, src/styles/home.css, ci/site.mjs

**Decision** Render the selected Home introduction and still in HTML. Activate the existing Greet clip on mouse hover or through Wave. Reduced motion and graphics failure retain a still. Future section destinations are inactive for this preview. Move the same portrait with scroll progress and keep the timing labelled as proposed.

**Reason** Visitors can read the introduction before animation or model downloads. The owner requested Home before other pages. Keeping the still and canvas together lets an active greeting travel with the portrait. The Figma fallback and existing GLB come from different avatar revisions, so the change between them needs visual acceptance.

**Evidence** The [Home walkthrough](../home-walkthrough.md) links the selected frames and implementation. [Browser checks](../../ci/site.mjs) exercise static rendering, keyboard, reduced motion, replay and model failure.
