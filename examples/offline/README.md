# Offline command example

Try a scoped service worker that caches the app shell, components, runtime modules, and a bounded set of responses. The
worker uses the `offline-demo` manifest group and [acl-offline.json](acl-offline.json).

## Test an offline reload

After [repository setup](../README.md#run-an-example), run these commands from the repository root. The build prepares
both the root and core workers.

```bash
npm run build
npm run example:offline
```

1. Start online so the worker can fetch the pinned Alpine script from jsDelivr. Open
   <http://127.0.0.1:4173/examples/offline/index.html>.
2. Wait for **Ready for offline reload** and inspect the runtime and quota details. The page must be under worker
   control before you test it.
3. Disable networking in the browser and reload. Check that the page and components still render. Try a
   [late capability](#late-capability-activation-and-core-worker), then restore networking.
4. If the page fails to reload, check the worker status and failed requests while online. Confirm that the worker scope
   includes `/examples/offline/` and the precache includes the selected runtime.

## Regenerate the workers

After changing the app or ACL, rebuild to refresh minified assets. To regenerate both worker variants from prepared
assets, use `npm run example:offline:generate`. It uses `alpinejs-pinned` in `package.json`.

The following CLI example shows just the root worker. **`--force` replaces existing outputs** in `examples/offline/`.

```bash
node ./bin/alpine-component-loader.mjs offline examples/offline/acl-manifest.json \
  --group offline-demo \
  --config examples/offline/acl-offline.json \
  --asset index.html \
  --asset app.min.js \
  --asset demo.html \
  --asset ../feature-lab/demos \
  --asset styles.css \
  --asset acl-manifest.json \
  --asset https://cdn.jsdelivr.net/npm/alpinejs@3.17.6/dist/cdn.min.js \
  --runtime-entry /dist/index.min.js \
  --runtime-feature offline --runtime-feature polyfills --runtime-feature data \
  --runtime-feature hydration --runtime-feature triggers --runtime-feature styles \
  --runtime-feature slots --runtime-feature scripts --runtime-feature environment \
  --runtime-feature scheduler \
  --base-url /examples/offline \
  --out-dir examples/offline \
  --namespace example \
  --force
```

`--runtime-entry` expands ACL modules from the graph. Local main/loading/fallback templates infer styles and slots. The
build minifies `app.js`, preserves vendor filenames, and orders component dependencies.

The demo activates immediately, limits navigation fallback to `/examples/offline/`, and caches `runtime-message.json` on
first use with `maxEntries: 4` and one-day expiry. For approved updates, set `activation: 'prompt'` and call
`activateOfflineWorker(registration)` after confirmation.

## Files and staging

- `acl-offline.json` controls activation, navigation, expiry, and cache limits.
- `acl-precache-manifest.json` and `acl-precache-core.json` list the URLs and revisions for each variant.
- `acl-sw.js` and `acl-sw-core.js` handle precaching, declared routes, quota recovery, and old-cache cleanup.

Regenerate after changing manifests, policy, templates, assets, Alpine, or ACL. For a
[static deployment](../README.md#static-deployment-artifacts), run `npm run stage -- offline`. This rebuilds the
examples and replaces `_site/` on success.

Staging regenerates worker assets, direct minified imports, and responsive skeletons under `_site/examples/offline/`.
The final page and skeleton CSS are precached. Multiple selections create a shared catalog.

Repository imports also use `/dist/*.min.js`, matching worker URLs without depending on dev-only `/__acl_hmr/` paths.

## Startup entry and fallback APIs

Default startup uses `index.min.js`. `?entry=core` uses core and the matching `acl-sw-core.js`. Both register the
manifest explicitly. Generation produces both workers. See [core startup](../../docs/core.md).

`?polyfills=1` gates Alpine/application imports with precached self-hosted scripts. The default CDN URL is not
redirected. See [offline polyfill delivery](../../docs/polyfills.md).

## Late capability activation and core worker

After installation, disable networking and open capability, pooling, scheduling, or polyfill experiments. Fresh
documents activate modules absent from the initial shell using explicit precache dependencies.

Combine core and polyfills with `?entry=core&polyfills=1`. Add `&fallback=1` for forced ShadyDOM. Vendor filenames
remain intact and ACL stays in one minified family.

`demo.html` is inside the worker scope. Its precached shared assets may live outside that scope because requests
originate from a controlled document.
