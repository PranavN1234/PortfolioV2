# Keep Home readable before activating the portrait

**Applies to** src/pages/index.astro, src/components/Portrait.tsx, src/features/avatar/*, src/styles/home.css, ci/site.mjs

**Decision** Render the selected Home introduction and still in HTML. Play the matching rendered wave on mouse hover or through Wave. Reduced motion and graphics failure retain a still. Future section destinations are inactive for this preview. Move the same portrait with scroll progress and keep the timing labelled as proposed.

**Reason** Visitors can read the introduction before downloading the wave. The owner requested Home before other pages. Keeping the still and canvas together lets an active greeting travel with the portrait. The Home still and section-accessory GLB depict different revisions. Using the original wave frames keeps the face, crop and lighting consistent with the selected Home still.

**Evidence** The [Home walkthrough](../home-walkthrough.md) links the selected frames and implementation. [Browser checks](../../ci/site.mjs) exercise static rendering, keyboard, reduced motion, replay the miniature’s rest-to-wave appearance and wave-image failure.
