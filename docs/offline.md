# Offline behavior

The CLI generates a precache list and a service worker. The browser installs the worker when your app calls
`registerOfflineWorker()`. For a running demonstration, try the [offline example](../examples/offline/README.md).

## End-to-end quick start

Use the [installed CLI](../README.md#package-and-cli-installation) in a project with `components/`, `index.html`,
`app.js`, `styles.css`, and a local copy of Alpine at `vendor/alpine.min.js`. This example serves these files under
`/profile-app/` and ACL's full distribution at `/dist/`. The page should load that Alpine script and map
`alpine-component-loader` to `/dist/index.min.js` and `alpine-component-loader/offline` to `/dist/offline.min.js`. Use
HTTPS or localhost for the worker.

### 1. Select the components

Create and validate the component manifest. If it already exists, use
[`manifest --update`](manifests-and-cli.md#generated-fields-and-authored-fields).

```bash
npx alpine-component-loader manifest components --out acl-manifest.json
npx alpine-component-loader validate acl-manifest.json
```

Declare the `offline-profile` group in the [sidecar](manifests-and-cli.md#generated-fields-and-authored-fields) and
update the manifest, or add the group to your authored manifest. Dependencies are included automatically. This
simplified example omits generated revisions.

```json
{
    "version": 1,
    "components": {
        "avatar-image": "components/avatar-image.html",
        "profile-card": {
            "source": "components/profile-card.html",
            "dependencies": ["avatar-image"]
        }
    },
    "groups": {
        "offline-profile": ["profile-card"]
    }
}
```

### 2. Choose a worker policy

Save the following optional policy as `acl-offline.json`. It leaves updates waiting for approval, falls back to the
shell on network failure for allowed navigations, and caches matching API responses. Remove `--config acl-offline.json`
from the next step if you want the defaults. For editor validation, generate the optional schema with
`npx alpine-component-loader schema --kind offline`.

```json
{
    "$schema": "./acl-offline.schema.json",
    "version": 1,
    "activation": "prompt",
    "navigation": {
        "fallback": "index.html",
        "allow": ["/profile-app/"],
        "strategy": "network-first"
    },
    "runtimeRoutes": [
        {
            "path": "/profile-app/api/",
            "strategy": "stale-while-revalidate",
            "cacheName": "api",
            "maxEntries": 50,
            "maxAgeSeconds": 3600
        }
    ]
}
```

The navigation fallback must be a selected asset. Without a policy, activation defaults to `immediate` and the worker
serves exact precache matches. Runtime routes are opt-in.

### 3. Generate and deploy the worker

Use the same entry URL your application imports. This example includes the manifest and offline helpers for the
[registration code below](#register-the-worker). **`--force` permits replacing the two output files.** Omit it on the
first run, or use `--dry-run --json` to preview the bundle.

```bash
npx alpine-component-loader offline acl-manifest.json \
  --group offline-profile \
  --asset index.html \
  --asset app.js \
  --asset styles.css \
  --asset vendor/alpine.min.js \
  --runtime-entry /dist/index.min.js \
  --runtime-feature manifest --runtime-feature offline \
  --asset acl-manifest.json \
  --config acl-offline.json \
  --base-url /profile-app \
  --out-dir public \
  --namespace profile-app
```

Look for both generated files in the output directory.

- `acl-precache-manifest.json`, a diagnostic description of the selected components, URLs, revisions, and generated
  cache name.
- `acl-sw.js`, the service worker the browser installs.

The precache manifest is separate from the component manifest passed to `registerManifest()`. The worker embeds its
precache URLs. Deploy `public/acl-sw.js` as `/profile-app/acl-sw.js` alongside your shell. Generation writes the worker
and report only. Your deployment must also serve all listed assets at the generated URLs. Add the
[registration code](#register-the-worker) to `app.js` and regenerate after changing it.

## What is included

For each selected component, ACL includes the following resources.

- Its template source.
- Every transitive manifest dependency, in dependency-first order.
- String-valued `loadingTemplate` and `fallback` sources that are not inline selectors.
- URLs from `externalCss` and `externalScripts`, including descriptor objects.

Repeat `--asset` for files or recursively included directories. Include the HTML shell, component manifest, styles, app
modules and their imports, and Alpine.

`--minify-js` gives project modules virtual `.min.js` URLs and hashes the minified bytes. Your build or development
server must serve those URLs. Offline generation does not write the files. Existing minified and remote assets are
unchanged. ACL uses its prebuilt minified files and hashes the selected delivery family.

Without `--group`, ACL includes all components, including ungrouped tags. Repeat the flag for multiple groups. This
alternative assumes a manifest with `profile` and `navigation` groups.

```bash
npx alpine-component-loader offline acl-manifest.json \
  --group profile \
  --group navigation \
  --asset public/runtime \
  --out-dir public/offline
```

Unknown groups and missing required local assets fail generation. Use `--runtime-entry` for the deployed root or core
module. Repeat `--runtime-feature` for capabilities used by your code or host markup, including `boundary`, `dynamic`,
and `declarative` when applicable. See
[runtime expansion](manifests-and-cli.md#explicit-module-preloads-and-offline-runtime-expansion) for what ACL infers.

Selecting `polyfills` includes the ACL wrapper only. [Self-host the upstream files](polyfills.md#self-hosted-delivery),
supply the loader URL to `loadPolyfills()`, and list the files as assets.

Remote assets are optional during installation. For component assets, ACL uses the definition's `templateRevision` if
present. Otherwise it hashes local bytes or the remote URL. For explicit assets, ACL hashes local content or the remote
URL. Verify that changes to assets also change the corresponding revisions.

## Paths: `basePath`, `--base-url`, and asset paths

Distinguish the paths ACL reads on disk from the URLs the browser requests.

- `manifest.basePath` locates component sources relative to the manifest and is also part of their browser URL.
- `--base-url` is the browser mount point for relative URLs, such as `/profile-app` when the application is hosted below
  that path.
- `--asset` paths are resolved on disk relative to the manifest directory. Their browser URLs are joined to `--base-url`
  unless already absolute or remote.

Consider this manifest beside a `components/` directory.

```json
{
    "version": 1,
    "basePath": "components/",
    "components": {
        "profile-card": "profile-card.html"
    }
}
```

With `--base-url /profile-app`, the generated browser URL is `/profile-app/components/profile-card.html`, while the file
is read from `components/profile-card.html` next to the manifest.

Absolute URLs remain unchanged. Match generated URLs to the deployment mount.

## Register the worker

In `app.js`, start ACL after registering the manifest. Call the browser-only registration helper from the SSR-safe
`alpine-component-loader/offline` module. If you need progress events, attach the listeners below **before**
registering.

```js
import AlpineComponentLoader from 'alpine-component-loader';
import { activateOfflineWorker, getOfflineStatus, registerOfflineWorker } from 'alpine-component-loader/offline';

await AlpineComponentLoader.registerManifestFrom('/profile-app/acl-manifest.json');
await AlpineComponentLoader.start();

const registration = await registerOfflineWorker('/profile-app/acl-sw.js', {
    scope: '/profile-app/',
});

console.log(registration.scope);
console.log(await getOfflineStatus());
```

With prompt activation, call `await activateOfflineWorker(registration)` after the user approves an update. It returns
`false` when there is no waiting or installing worker and `true` when it sends the activation message. Wait for control
to change before relying on the new version. Registration rejects if the browser lacks service worker support.

Show progress in the UI by listening for registration events or native controller changes.

```js
addEventListener('acl:offline-registered', (event) => {
    console.log('Registered for scope', event.detail.scope);
});

addEventListener('acl:offline-updatefound', (event) => {
    console.log('Installing an update for', event.detail.scope);
});

addEventListener('acl:offline-quota', (event) => {
    console.warn('Runtime cache was trimmed after quota pressure', event.detail.cacheName);
});

navigator.serviceWorker.addEventListener('controllerchange', () => {
    console.log('The generated worker now controls this page.');
});
```

Inspect worker diagnostics with `getOfflineStatus()` without exposing cached content.

| Field           | Result                                                                                  |
| --------------- | --------------------------------------------------------------------------------------- |
| `supported`     | Whether the current environment exposes Service Worker APIs.                            |
| `controlled`    | Whether a service worker currently controls the page.                                   |
| `storage`       | Optional `usage`, `quota`, and estimated `remaining` bytes, or `null` when unavailable. |
| `registrations` | Scope plus `active`, `waiting`, and `installing` states for each registration.          |

## Installation, activation, and cache lifecycle

The generated service worker follows this sequence.

1. Opens a content-addressed cache and adds every required local URL.
2. Attempts optional remote URLs without failing the installation when they are unavailable.
3. Calls `skipWaiting()` after successful installation only for `"activation": "immediate"`. Prompt activation waits for
   `activateOfflineWorker()`.
4. Deletes older caches with the same namespace during activation.
5. Claims clients and intercepts exact selected GET URLs.
6. Optionally applies the configured navigation fallback and allowlist.
7. Optionally applies bounded runtime-route strategies, timestamps stored responses, expires old entries, and trims each
   route cache to `maxEntries`.
8. On `QuotaExceededError`, trims the affected runtime cache, retries once, and publishes an `acl:offline-quota` browser
   event.

Sorted assets and content hashes produce deterministic cache names. Asset or revision changes create a new cache.
Namespaces isolate cleanup.

Worker activation may finish after page loading. Wait for `controllerchange` or reload before testing offline readiness.

## Runtime routes and data requests while offline

The worker handles only GET requests. An exact precache match takes priority. Configured navigation handling comes next.
Other requests use the first runtime route whose path prefix and optional origin match. Omitting `origin` allows a
matching path on any origin. Cache only responses suitable for reuse across visits.

For example, replace `runtimeRoutes` in the worker policy with the following array to prefer the network and reuse a
recent cached response on network failure. Replace the example origin with the origin serving that endpoint.

```json
[
    {
        "origin": "https://api.example.com",
        "path": "/profile-app/api/",
        "strategy": "network-first",
        "maxEntries": 25,
        "maxAgeSeconds": 300
    }
]
```

Runtime strategies are `cache-first`, `network-first`, `stale-while-revalidate`, and `network-only`. The default limit
is 50 entries per route with no age limit. Set a non-negative integer `maxEntries` and a non-negative `maxAgeSeconds` to
bound retention.

The component's [data cache](data.md#template-and-data-cache-strategies) runs separately. Its `no-store` setting
bypasses ACL's shared component cache. A controlling service worker can still answer that request. Use `network-only`
for a worker route that must always fetch.

Polling pauses offline, and adaptive prefetch skips work when `navigator.onLine` is false. See [data](data.md) and
[prefetch](prefetch.md).

## Safe generation and reproducibility

To inspect the planned bundle as JSON without writing files, combine `--dry-run` with `--json`.

```bash
npx alpine-component-loader offline acl-manifest.json \
  --group offline-profile \
  --asset index.html \
  --dry-run \
  --json
```

`--force` permits replacing existing outputs. Deterministic generated files can be checked in.

Regenerate after changing templates, revisions, groups, assets, or app modules so the worker receives the new dependency
set.

## Troubleshooting

### The worker installs but offline reload fails

Check selected HTML, component manifest, entry and transitive modules, styles, and Alpine. Generated URLs must match
deployed URLs exactly.

### Installation fails

Compare the failing required URL with `basePath` and worker scope. Optional remote asset failures do not block
installation.

### The page is not controlled

Check `(await getOfflineStatus()).registrations` for the expected scope and an active worker. Open a page within that
scope and wait for `controllerchange` or reload. Confirm `controlled` is `true` before going offline.

### A new deployment serves old files

Regenerate and deploy the worker under the same namespace. Avoid indefinitely caching the worker script.

For the manifest source-of-truth workflow see [Manifests, generated contracts, and CLI tooling](manifests-and-cli.md).
