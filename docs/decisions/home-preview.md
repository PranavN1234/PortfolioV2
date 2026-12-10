# Keep Home readable before activating the portrait

**Applies to** src/pages/index.astro, src/components/Portrait.tsx, src/features/avatar/*, src/styles/home.css, ci/site.mjs

**Decision** Render the selected Home introduction and still in HTML. Play the matching rendered wave on mouse hover or through Wave. Reduced motion and graphics failure retain a still. Journey is a native fragment destination. Show one fragment view at a time. Play the timed B05 backpack departure only when a visitor chooses Journey. Match a playing wave to the resting or raised-hand take.

**Reason** Visitors can read the introduction before downloading the wave. The owner requested Home before other pages. Scroll-driven travel let both sections appear together and placed the portrait over the route map. Explicit navigation keeps each destination distinct. The Home still and section-accessory GLB depict different revisions. Using the original wave frames keeps the face, crop and lighting consistent with the selected Home still.

**Evidence** The [Home walkthrough](../home-walkthrough.md) links the selected frames and implementation. [Browser checks](../../ci/site.mjs) exercise static rendering, keyboard, reduced motion, wave replay, backpack travel, station selection and asset failure.
