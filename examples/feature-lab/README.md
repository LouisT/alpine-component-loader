# Feature lab

Use the lab to try template discovery, lifecycle hooks, caching, manifests, prefetch, persistence, observability,
security, testing, and optional tools. It intercepts browser requests for sample data, so you can run it without an API
or server-side renderer.

## Run the lab

After [repository setup](../README.md#run-an-example), run these commands from the repository root.

```bash
npm run build
npm run example:feature-lab
```

Open <http://127.0.0.1:4173/> and find **1. Inline Templates**. Change one counter and check that the other keeps its
own value. Compare those inline definitions with the URL templates under `components/`. The page uses minified native
modules and loads optional features on demand.

## Stage a static copy

The following command rebuilds, captures responsive skeletons with Chromium, and replaces `_site/` on success.

```bash
npm run stage -- feature-lab
```

Staging copies the page to `_site/examples/feature-lab/` with direct minified imports and the repository's pinned CDN
Alpine. Additional static selections share one runtime and catalog.

## Related examples

Choose a focused example for a specific workflow.

- Explore [SSR Feature Lab](../feature-lab-ssr/) for batch rendering, slots, sanitizer parity, and revision fallback.
- See [Accessibility](../a11y/) for audits, custom rules, debugger, and CI reports.
- Try state-preserving reloads with [HMR](../hmr/).
- Explore worker generation and bounded caching in [Offline](../offline/).
- Test isolated loaders and disposal in the [Playground](../playground/).

## Export diagnostics from your own app

The lab keeps observability local. To send redacted records in production,
[enable observability](../../docs/observability.md) and provide your own endpoint. The following example flushes pending
records on page exit.

```js
import { connectExporter, createBeaconExporter } from 'alpine-component-loader/observability-exporters';

const connection = connectExporter(
    AlpineComponentLoader,
    createBeaconExporter({
        url: '/telemetry/acl',
        batchSize: 20,
        flushInterval: 5000,
        maxQueue: 200,
        retries: 2,
    }),
);

window.addEventListener('pagehide', () => connection.flush(), { once: true });
```

OpenTelemetry and Sentry adapters accept caller-owned clients. ACL does not install or import either SDK.

The [Playwright fixture example](../../tests/testing-integrations.spec.js) demonstrates runner-owned cleanup.

## Startup entry and fallback APIs

Root startup demonstrates discovery and exposes the persistence-adapter factory. Core/polyfill mappings alone download
nothing. Switching to core requires [explicit registration](../../docs/core.md).

For fallback APIs, load polyfills before dynamically importing the application or `/auto`. See
[polyfill usage](../../docs/polyfills.md).

## Runtime capability experiments

Section 39 isolates capability experiments in same-origin documents. Closing a demo releases its subscriptions. These
developer demos are not sandboxes for untrusted code.

`?polyfills=1` loads the self-hosted suite before Alpine and `app.js`. `&fallback=1` forces ShadyDOM in the demo. The
startup panel separates registration from readiness. Builds copy vendor scripts and generate preload JSON. No browser
parser is needed.
