# Keep Home readable before activating the portrait

**Applies to** src/pages/index.astro, src/components/Portrait.tsx, src/features/avatar/*, src/styles/home.css, ci/site.mjs

**Decision** Render the selected Home introduction and still in HTML. Play the matching rendered wave on mouse hover or through Wave. Reduced motion and graphics failure retain a still. Journey is a native fragment destination. Drive the B05 backpack frame sheet from scroll progress between Home and Journey, including reverse travel.

**Reason** Visitors can read the introduction before downloading the wave. The owner requested Home before other pages. Keeping the still and canvas together lets an active greeting travel with the portrait. The Home still and section-accessory GLB depict different revisions. Using the original wave frames keeps the face, crop and lighting consistent with the selected Home still.

**Evidence** The [Home walkthrough](../home-walkthrough.md) links the selected frames and implementation. [Browser checks](../../ci/site.mjs) exercise static rendering, keyboard, reduced motion, wave replay, backpack travel, station selection and asset failure.
