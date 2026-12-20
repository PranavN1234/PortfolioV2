# Render the portfolio at build time

**Applies to** src/*, astro.config.mjs, tsconfig.json, package.json, public/_headers, ci/site.mjs

**Decision** Build public pages with Astro, React and strict TypeScript. Render the still portrait at build time. Add client hydration when a component needs browser interaction. Register the [mock endpoint](../../src/chat/endpoint.ts) only during Astro development so the static build needs no adapter. For future chat, a React component will POST to an on-demand Astro TypeScript endpoint at `/api/chat`.

**Reason** Visitors can read the portfolio and follow links with JavaScript disabled. Static hosting serves the page without a running application server. Chat will need a host adapter and a request-time handler (`src/pages/api/chat.ts`, `export const prerender = false`). That handler will validate input, limit requests and call the AI service with a private runtime credential. Keep the credential out of `PUBLIC_` variables, client props, build output and responses. A provider failure should affect only chat. Assess provider and runtime costs before enabling it.

**Evidence** The [foundation page](../../src/pages/index.astro) and [browser checks](../../ci/site.mjs) exercise static rendering. The [chat tests](../../tests/chat.test.mjs) exercise the local HTTP route. Astro documents [on-demand endpoints](https://docs.astro.build/en/guides/endpoints/#server-endpoints-api-routes).
