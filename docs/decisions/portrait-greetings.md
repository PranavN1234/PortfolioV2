# Reserve the wave for Home

**Applies to** src/features/avatar/hover.ts, src/features/avatar/catalogue.ts, src/features/avatar/journey.ts, src/components/Portrait.tsx, src/pages/index.astro, src/styles/home.css, src/styles/publications.css, ci/greetings.mjs, ci/site.mjs

**Decision** Measure mouse distance from the fixed portrait frame. Scale its contents from the bottom center. Play one greeting on entering the Home radius or tapping the Home portrait. Finish travel on the last backpack frame and check the current pointer whenever a corner pose settles. The smaller portrait only turns its head and zooms slightly.

**Reason** Measuring a growing image changes the hover boundary. A separate frame also keeps the phone layout’s full-width reading margin outside the hover area. Waiting for exact header alignment left a fully equipped backpack unresponsive after a partial scroll. At corner size a wave competes with the head movement and requires another sheet for each accessory.

**Evidence** [Browser checks](../../ci/greetings.mjs) verify the fixed Home frame, both zoom amounts, landing under a stationary pointer before the Journey anchor, Home taps and the absence of corner waves or greeting downloads.
