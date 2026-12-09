# Walk through the website foundation

For an inline walkthrough, open the PortfolioV2 folder in VS Code, install the recommended CodeTour extension, then run **CodeTour: Start Tour** from the Command Palette and select **Portfolio foundation**. Use Next and Previous to move between explanations beside the code.

Open this guide beside your editor and run `npm run dev`. Follow one piece of content from the source file to the browser, then through the checks.

## Start with the page you can see

Open [src/pages/index.astro](../src/pages/index.astro). Astro maps `src/pages/index.astro` to the home URL, `/`.

```astro
<h1>Pranav Iyer</h1>
<p>I build software and bake on weekends.</p>
<p><a href="https://github.com/PranavN1234">My projects on GitHub</a></p>
<Portrait src="./avatar/rest.webp" />
```

The first three lines are HTML. The last line calls a React component and gives it an image path. Change the introduction in your editor and watch the local page update. This is where the later designed Home page will start.

## Follow the image into React

The import at the top of the page points to [src/components/Portrait.tsx](../src/components/Portrait.tsx).

```tsx
export default function Portrait({ src }: { src: string }) {
  return <img src={src} alt="Portrait of Pranav Iyer" width={192} height={240} />;
}
```

`src` is an input, called a prop. The type `string` makes TypeScript reject a caller that supplies a number. The function produces an image with alt text and dimensions. The dimensions reserve space while the image loads.

Astro runs this component when building the page. The browser receives the resulting `<img>` tag. There is no `client:*` directive on the component, so this page requires no React hydration in the browser.

The image itself already lives in `public/avatar/rest.webp`. Astro copies `public/` into the build. The GLB is also copied, ready for later avatar work. The page currently requests only the still.

## See what makes those two files work

Open [astro.config.mjs](../astro.config.mjs).

```js
export default defineConfig({
  integrations: [react()],
});
```

The React integration lets Astro import and render the `.tsx` component. Open [tsconfig.json](../tsconfig.json) next.

```json
"extends": "astro/tsconfigs/strict"
```

This enables strict TypeScript checking. The JSX settings below it tell TypeScript how to interpret React markup. Try changing the page's portrait call to `src={123}`, run `npm run check`, and read the error. Restore the original string afterward.

## Turn the source into a finished site

[package.json](../package.json) defines the commands.

```json
"dev": "astro dev",
"check": "astro check",
"build": "astro build",
"preview": "astro preview"
```

`dev` watches source edits. `check` validates Astro and TypeScript. `build` generates `dist/`. `preview` serves the generated result locally.

Run `npm run build`, then open `dist/index.html` in your editor. Search for the introduction and `<img>`. You can now trace both back to their source. Run `npm run preview` to inspect this build in a browser.

The root [package-lock.json](../package-lock.json) records exact installed dependency versions and integrity hashes. `npm ci` installs from it. [.nvmrc](../.nvmrc) selects Node 24.22.1. [.gitignore](../.gitignore) excludes generated output, dependencies and Astro's `.astro/` directory from Git.

## Follow the same page through verification

Open [ci/check.sh](../ci/check.sh). After the existing avatar checks, the new sequence is straightforward.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run check
npm run build
node ci/site.mjs
```

Open [ci/site.mjs](../ci/site.mjs). It first checks the files in `dist/` against the expected inventory. It then serves the build and opens Chrome at 390 and 1440 pixels wide.

```js
const portrait = page.getByRole('img', { name: 'Portrait of Pranav Iyer' });
assert.ok(await portrait.evaluate(image => image.naturalWidth > 0), 'Still portrait failed to load');
```

A path can be a valid TypeScript string and still point to a missing image. This assertion checks that the browser decoded the actual image. The rest of the test checks the heading, horizontal overflow and keyboard navigation. JavaScript is disabled and GLB requests are blocked for both widths. The outgoing GitHub navigation is intercepted to make that check independent of GitHub availability.

## Find the build on the PR

[portfolio.yml](../.github/workflows/portfolio.yml) calls [verify.yml](../.github/workflows/verify.yml) with `portfolio-site: true`. That option selects the pinned Node runtime and uploads `dist/` after `ci/check.sh` succeeds. The artifact name includes the tested commit SHA. On a PR, that is GitHub's test merge commit.

The separate avatar delivery job runs on main. Its three-file bundle has its own validation and packaging.

[public/_headers](../public/_headers) contains hosting rules for a future Cloudflare Pages preview. Stable HTML and avatar URLs revalidate their cached copies. Hashed Astro assets can be cached for a year. The local Astro preview server does not apply this host-specific file. The [engineering guide](engineering.md) explains artifact preview and rollback.

## Locate the future chat boundary

The [runtime decision](decisions/site-runtime.md) records the agreed direction. A React chat component will send a request to `/api/chat`. An on-demand Astro TypeScript endpoint will validate the request and call the AI service using a private server credential. That feature will add a host adapter and runtime handling when implemented.

For the current PR, review the page and portrait first, then the configuration, browser check and workflow. [Requirements](requirements.md) describe the observable behavior, [README](../README.md) lists local commands, and [AGENTS.md](../AGENTS.md) gives contributor instructions.
