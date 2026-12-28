# Render the portfolio at build time

**Applies to** src/*, astro.config.mjs, tsconfig.json, package.json, public/_headers, ci/site.mjs

**Decision** Build public pages with Astro, React and strict TypeScript. Render the still portrait at build time. Add client hydration when a component needs browser interaction. Register the [mock endpoint](../../src/chat/endpoint.ts) only during Astro development so the static build needs no adapter. The [separate Worker build](../knowledge-chat.md) uses the Cloudflare adapter with static pages and an on-demand POST /api/chat route. Keep it disabled by default.

**Reason** Ordinary deployments must keep their static output and work without JavaScript. A separate build directory and preview configuration isolate the adapter and its bindings. Use a server-only approved snapshot, bounded requests and provider-selected evidence. Keep private data out of client props, logs and static files. Verify costs and freshness before enabling chat.

**Evidence** The [foundation page](../../src/pages/index.astro) and [browser checks](../../ci/site.mjs) exercise static rendering. The [chat tests](../../tests/chat.test.mjs) exercise the local HTTP route. Astro documents [on-demand endpoints](https://docs.astro.build/en/guides/endpoints/#server-endpoints-api-routes).
