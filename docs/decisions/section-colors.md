# Keep the page color stable while scrolling

**Applies to** src/styles/*.css, src/components/JourneyTracks.astro, ci/site.mjs

**Decision** Define page and card colors once in [home.css](../../src/styles/home.css). Use `--paper` for the page, sticky header and surfaces that blend into the page. Use `--card-paper` for Journey and Publications cards. Scope section accents to the content that uses them.

**Reason** When Baking changed the root background at the navigation threshold, the visible part of Engineering and the header changed color too. A shared background keeps those surfaces steady. The route map, reading room, mint viewer and journal cover distinguish the sections.

**Evidence** The [browser checks](../../ci/site.mjs) compare the page, header, card and heading colors on Home and after navigating to Baking at both phone and desktop widths.
