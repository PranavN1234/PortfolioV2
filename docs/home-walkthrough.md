# Walk through Home

Open the **Home page** CodeTour in VS Code to follow these files beside the code.

## Start with the HTML

[The Astro page](../src/pages/index.astro) composes the identity, navigation, introduction and portrait. The name and logo are the selected Figma SVG exports. The still is the existing image from that Figma frame. My journey and both navigation menus link to the Journey section. Engineering and other future destinations remain inactive.

## Follow the responsive layout

[home.css](../src/styles/home.css) contains the Vanilla, Charcoal and Berry colors, desktop two-column layout and phone stack. At 1440 px the page has 64 px margins. At 390 px it uses 24.56 px margins, a native Menu disclosure and the introduction above the portrait. Links remain visible before the portrait moves.

The inspected `vanilla-home.html` preview uses the system sans-serif stack, Helvetica Neue for the greeting and SF Mono for the player. Figma substitutes Roboto and IBM Plex Mono. This implementation uses the original system stacks and the exact exported pixel lettering. Typography can vary with the operating system. The design file has no comments.

## Activate Wave

[Portrait.tsx](../src/components/Portrait.tsx) hydrates as a React component. Its first render contains a still image. Hovering over the portrait with a mouse or activating Wave loads [wave.ts](../src/features/avatar/wave.ts) and a sheet of 60 transparent Blender frames on demand. The canvas draws one frame at a time at 24 fps. Repeated activation restarts the clip. Loading and graphics failures retain the still and announce a greeting. Reduced motion keeps the still and avoids downloading the wave.

The timeline shows 20 progress positions across the existing 2.5-second clip. Each timeline position covers three frames. The greeting comes from the same stylized portrait study as the selected still.

## Switch views

My journey and the header navigation select the Journey view. The page shows one section at a time, including when opened directly at `#journey` with scripting disabled. On departure, Home fades its copy while the B05 portrait shoulders its bag and waves. Two Blender takes begin with the greeting hand at rest or raised. A greeting in progress moves to the matching pose before the pickup begins. The map appears after the portrait clears. The identity link returns to Home with a shorter fade. Reduced motion switches views immediately. Browser history restores the selected section.

## Read the checks

[ci/site.mjs](../ci/site.mjs) tests the built page at both Figma sizes. It checks the static page, hover and keyboard Wave activation, replay, the mobile menu, reduced motion, a blocked wave image, the B05 transition, and forward and reverse navigation. It also checks all five station cards, their logos, the NYU transfer, and keyboard selection. It saves screenshots under `out/home/`. [ci/check.sh](../ci/check.sh) runs this after the existing avatar checks, type checks and build.

The Figma assets were exported from the [desktop](https://www.figma.com/design/fgr487R6LZVvRdgqIYBCX0?node-id=4-29), [phone](https://www.figma.com/design/fgr487R6LZVvRdgqIYBCX0?node-id=4-30) and [shared components](https://www.figma.com/design/fgr487R6LZVvRdgqIYBCX0?node-id=4-31). The first two nodes supply the separate fading grids. Astro packages the local assets under hashed URLs.
