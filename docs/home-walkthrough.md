# Walk through Home

Open the **Home page** CodeTour in VS Code to follow these files beside the code.

## Start with the HTML

[The Astro page](../src/pages/index.astro) composes the identity, navigation, introduction and portrait. The name and logo are the selected Figma SVG exports. The still is the existing image from that Figma frame. The introduction links to LinkedIn and GitHub. Both header menus link to the Journey section. Engineering links to the wave example after Publications. Baking opens the journal after Engineering. Contact opens the postcard after Baking.

## Follow the responsive layout

[home.css](../src/styles/home.css) defines the shared ivory background, vanilla card fill, charcoal text and berry accents. The same stylesheet controls the desktop two-column layout and phone stack. At 1440 px the page has 64 px margins. At 390 px it uses 24.56 px margins, a native Menu disclosure and the introduction above the portrait. Links remain visible before the portrait moves.

The inspected `vanilla-home.html` preview uses the system sans-serif stack, Helvetica Neue for the greeting and SF Mono for the player. Figma substitutes Roboto and IBM Plex Mono. This implementation uses the original system stacks and the exact exported pixel lettering. Typography can vary with the operating system. The design file has no comments.

## Activate Wave

[Portrait.tsx](../src/components/Portrait.tsx) hydrates as a React component. Its first render contains a still image. Hovering over the portrait with a mouse or activating Wave loads [wave.ts](../src/features/avatar/wave.ts) and a sheet of 60 transparent Blender frames on demand. The canvas draws one frame at a time at 24 fps. Repeated activation restarts the clip. Loading and graphics failures retain the still and announce a greeting. Reduced motion keeps the still and avoids downloading the wave.

The timeline shows 20 progress positions across the existing 2.5-second clip. Each timeline position covers three frames. The greeting comes from the same stylized portrait study as the selected still. Both travel in the same frame as the portrait shrinks.

## Review scroll behavior

Follow Journey in the header or scroll toward the station map. The portrait shrinks toward the corner while a frame sheet rendered from the B05 Blender model shows the backpack pickup. At the end of the scroll, the last backpack frame holds below the board. The same still appears with reduced motion or scripting disabled. Returning to Home scrubs the same gesture backward. Reduced motion skips the frame sheet and moves straight to the destination. The counter holds while the portrait is away from Home.

## Inspect the sprites in Engineering

[Engineering](../src/components/Engineering.astro) shows the 10 × 6 sprite sheet and frame 24 even with scripting disabled. [The viewer](../src/features/engineering/inspector.ts) uses the same player as Home with its own canvas. Select a frame on the sheet, step through frames with the buttons or use the slider. Reduced motion keeps manual selection and hides Play. If the full sheet fails, the smaller preview remains usable.

Choose an animation or use the arrows above the sheet. The [sprite list](../src/features/engineering/sprites.ts) reuses the three section clips. The chef’s hat, tie and phone use 25 evenly spaced samples of each matching [avatar clip](../assets/avatar/README.md), including both endpoints. The viewer rearranges accessory frames into seven columns so the backpack’s wide strip fits the same space as the wave. Only the latest selection can replace the preview.

The corner portrait uses [the section controller](../src/features/avatar/catalogue.ts). Scroll from Publications to Engineering to see the glasses come off before the headphones go on. Reverse direction during removal to check that the portrait returns to the glasses from its current pose.

## Use the postcard

Open Contact from either menu. The [postcard](../src/components/Contact.astro) uses one address for the visible text, email link and copy action. Try Copy email with clipboard access blocked to select the text for manual copying. Back to top returns to the introduction. The [Contact checks](../ci/contact.mjs) simulate both clipboard outcomes without sending mail or changing the system clipboard.

## Read the checks

[ci/site.mjs](../ci/site.mjs) tests the built page at both Figma sizes. It checks the static page, hover and keyboard Wave activation, replay, the mobile menu, reduced motion, a blocked wave image, the B05 transition, and forward and reverse navigation. It also checks all five station cards, their logos, the NYU transfer, and keyboard selection. It saves screenshots under `out/home/`. [ci/check.sh](../ci/check.sh) runs this after the existing avatar checks, type checks and build.

The Figma assets were exported from the [desktop](https://www.figma.com/design/fgr487R6LZVvRdgqIYBCX0?node-id=4-29), [phone](https://www.figma.com/design/fgr487R6LZVvRdgqIYBCX0?node-id=4-30) and [shared components](https://www.figma.com/design/fgr487R6LZVvRdgqIYBCX0?node-id=4-31). The first two nodes supply the separate fading grids. Astro packages the local assets under hashed URLs.
