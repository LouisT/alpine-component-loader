# SSR Feature Lab

Compare server-rendered HTML with the same components after the browser attaches Alpine behavior. The
[browser Feature Lab](../feature-lab/README.md) has matching controls, debugging, and accessibility tools.

## Run and verify hydration

After [repository setup](../README.md#run-an-example), run these commands from the repository root.

```bash
npm run build
npm run example:feature-lab:ssr
```

Open <http://127.0.0.1:4175/>. The page uses CSP Alpine. Disable JavaScript to inspect all 22 server-rendered instances,
slots, and fallbacks.

Enable JavaScript again and reload. The hydration status should read **Hydrated 22 components in place · no template
fetches**. Set `PORT` to change the server port if 4175 is in use.

## What the server renders

`server.mjs` renders placeholders from [index.html.tmpl](index.html.tmpl). The v1 manifest defines 17 contracts for 22
instances. The examples cover the following features.

- Verified local templates and `renderMany()`
- Typed primitive, nullable, array, and object props
- Shadow DOM and Declarative Shadow DOM fallback attachment
- Default and named slots
- Lifecycle-aware in-place hydration
- Data fetching, cache controls, JSON responses, and polling
- Forwarded and mapped events
- Alpine stores and component persistence
- SSR/client sanitizer parity and CSP-compatible Alpine state
- Structured observability and diagnostic snapshots
- The optional debugger, accessibility observer, and accessibility scanner entries
- Isolated revision-mismatch fallback

Matching revisions hydrate without template requests. JavaScript enables data/polling, stores, persistence, events, and
local diagnostics.

The server serves physical `/dist/*.min.js` files first, generating missing siblings in memory.

**Debug Mode**/**Open debugger** inspect hydrated hosts. **Open A11y Audit** scans active components. **Audit
intentional issues** targets the inaccessible fixture.

## Test a revision mismatch

Open `/?mismatch=1` in the same browser. This deliberately corrupts one revision marker. Other hosts hydrate. The
counter keeps SSR content until a single client template request completes. Check the Network panel for that single
request, then return to `/` and reload to confirm in-place hydration.

Use `lab-security-card.html` to check that both sanitizers remove executable URLs, inline handlers, and scripts.

See the [SSR guide](../../docs/ssr.md) for `dataResolver`, `dataPolicy`, progressive modes, and Light DOM. This lab uses
Shadow DOM for direct hydration/fallback comparisons.

## Template flow

Each render rereads the shell. Every `{{NAME}}` needs a result or controlled text value. Missing values fail the
request. The raw template returns HTTP 404.

HMR invalidates SSR caches and updates matching hydrated hosts. Stable inline-template content receives bounded
revisions. Markup or contract changes reload the page.

## Startup entry and fallback APIs

The core client explicitly registers its manifest and definitions, then starts without discovery. Hydration and tools
remain available in the same module family. See [core startup](../../docs/core.md).

Await polyfills before dynamically importing `client.js`. Hydration still needs valid revisions and native ESM/ES2022.
See [bootstrap and CSP](../../docs/polyfills.md).

## Ordered streaming and parsed-tree reuse

**Render ordered stream** uses `renderStream()` over newline-delimited JSON (NDJSON) for twelve renders, including a
slow first item. Choose concurrency 1-8 and compare completion with delivery order. Socket backpressure bounds work.
**Cancel stream** aborts callbacks while retaining delivered output. **Render complete batch** runs the same requests
through `renderMany()`.

**Verify parsed-tree isolation and cache clearing** changes slots, clears the cache, and renders again. Cached
unsanitized trees are cloned per render. `?scheduler=1` enables scheduling. `?polyfills=1&fallback=1` demonstrates
self-hosted ShadyDOM under the existing CSP.
