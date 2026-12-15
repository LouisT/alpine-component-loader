# Migrating AlpineComponentLoader

Use the checklist when moving to 1.x. The v1.0.0 notes describe the original migration. If you already use 1.x, see
[explicit startup](#explicit-startup-and-shared-implementations) and
[optional polyfills](#optional-web-components-fallback-support) before changing entry points.

## Upgrade checklist

1. Upgrade Alpine to `>=3.14 <4` and install from GitHub with
   `npm install github:LouisT/alpine-component-loader alpinejs@3`.
2. Replace reliance on root-entry auto-start with an explicit `await AlpineComponentLoader.start()` call, or import
   `alpine-component-loader/auto` in browser-only applications.
3. Review templates that contain `<script>`, inline `on*` handlers, `javascript:` URLs, or function-like declarative
   data attributes. Declarative expressions were removed. Template scripts require an explicit `executeScripts: true`.
4. Confirm every custom-element name is valid and contains a hyphen. Invalid and reserved names now fail early.
5. Await persistence helpers (`$save`, `$get`, `$clear`, `$flush`) and lifecycle hooks that perform asynchronous work.
6. Update code that expects `prefetchAll()` to reject as a batch. It now returns a settled result for every tag.
7. If cache continuity matters, set an explicit `cacheNamespace`. Version 1.0 uses versioned namespaced template buckets
   and prunes stale buckets during startup.
8. Move every flat JavaScript data option into the grouped `data` object. Declarative `data-*` attributes are unchanged.
9. Run your application with the [optional debugger](#debugging-upgrade-problems) and export diagnostics for any
   remaining failures.

## v1.0.0 runtime and tooling modernization

Version 1.0.0 preserves package exports, CLI defaults, and default npm installs. Node tooling requires Node.js 22+.
Existing component definitions remain valid.

Host property accessors now live on the custom-element prototype. Writability, enumeration, configuration, and
reflection remain. Replace own-property checks with `propName in element` or inspect the prototype.

`parse5` and `@swc/core` are optional dependencies, installed by default. `--omit=optional` skips them. Affected
features report `ACL_OPTIONAL_DEPENDENCY_MISSING` with installation guidance.

Watch mode uses a recursive native watcher with directory fallbacks. Its safety scan defaults to 5000 ms. Configure
`watch.pollInterval`, `--poll-interval`, or server `watchPollInterval`. `0` disables scans. CLI values take precedence.

Template parsing, caching, lifecycle state, and prefetch bookkeeping are optimized with unchanged results. Custom
Trusted Types policies and sanitizers still run per instance.

## Demand-loaded ES2022 runtime

Public entries now load optional capabilities when markup, configuration, or an API requires them. Components reuse
loaded implementations.

The following APIs now return promises. Await the result before using the constructor, tags, or controller.

| API                          | New result                               |
| ---------------------------- | ---------------------------------------- |
| `define()`                   | `Promise<CustomElementConstructor>`      |
| `registerComponent()`        | `Promise<CustomElementConstructor>`      |
| `registerDynamicLoader()`    | `Promise<CustomElementConstructor>`      |
| `registerTemplates()`        | `Promise<CustomElementConstructor[]>`    |
| `registerSkeletonManifest()` | `Promise<string[]>`                      |
| `observePrefetch()`          | `Promise<ACLAdaptivePrefetchController>` |

For example, capture the constructor and the controller in an async context.

```javascript
const ProfileCard = await AlpineComponentLoader.define('profile-card', '/components/profile-card.html');
const controller = await AlpineComponentLoader.observePrefetch();
```

You can call `define()` before startup. `start()` waits for pending definitions.

```javascript
AlpineComponentLoader.define('profile-card', '/components/profile-card.html');
AlpineComponentLoader.define('account-card', '/components/account-card.html');
await AlpineComponentLoader.start();
```

`start()` registers built-ins only when discovered. For guaranteed registration before insertion, await each definition
first.

```javascript
await AlpineComponentLoader.registerComponent();
await AlpineComponentLoader.registerDynamicLoader();
await AlpineComponentLoader.registerErrorBoundary();
```

`createIndexedDBPersistenceAdapter()` remains synchronous. Storage operations load and await its implementation.

Modules target ES2022. `.min.js` entries request minified dependencies. `.js` entries request readable ones. Missing
minified modules reject without fallback. Keep one URL family.

## Included v1.0.0 tooling and security capabilities

SSR, testing, observability, generated contracts, and adaptive prefetch are opt-in v1 features with compatible rendering
defaults.

Sanitization remains enabled and covers nested templates/SVG, executable URLs, `srcset`, refresh, form actions,
`srcdoc`, and `<base>`. Custom sanitizer contracts and `sanitize: false` remain available. Configure
`security.trustedTypesPolicy` when enforced. Custom URL policies cannot restore executable URLs.

New testing entries provide browser, Playwright, Vitest, and server harnesses. `/ssr` is Node-only. `createLoader()`
isolates configuration, registries, resources, metrics, caches, and disposal. See the [API reference](docs/api.md) for
entry names.

Version-one manifests accept descriptive event/slot metadata. `.acl.json` sidecars own authored settings. Inference
supplies structural dependencies. `manifest --update` preserves authored contracts. `npx alpine-component-loader types`
and `npx alpine-component-loader schema` generate deterministic output.

SSR adds bounded initial data and Light DOM rendering. Offline policies add navigation, runtime routes, expiry, and
quota recovery. `npx alpine-component-loader audit` emits console, JSON, JUnit, or SARIF. See
[API documentation](docs/api.md).

v1 changes startup, security defaults, and data configuration. Alpine.js 3.14-3.x remains supported. JavaScript data
options now use grouped `data` settings.

## Entry-point changes

### Before

```javascript
import AlpineComponentLoader from 'alpine-component-loader';
// Registration happened as an import side effect.
```

### After: explicit and SSR-safe

```javascript
import AlpineComponentLoader from 'alpine-component-loader';

AlpineComponentLoader.config({ basePath: '/components/' });
// The following promise is drained by start().
AlpineComponentLoader.define('site-card', 'card.html');
await AlpineComponentLoader.start();
```

### After: browser auto entry

```javascript
import AlpineComponentLoader from 'alpine-component-loader/auto';
```

Root, debugger, and dev entries import without browser globals. `start()` requires a DOM and otherwise rejects with
`ACL_ENVIRONMENT_UNAVAILABLE`.

`start()` registers queued definitions. Later `define()` calls register immediately. Await their promises when readiness
matters.

### Canonical distribution filenames

`npm run build` emits ES2022 `.js` and `.min.js` families for every module. Publish the complete `dist/` directory.
Package imports use canonical readable files. CDN imports can select prebuilt minified files. Use these names when
updating imports.

| Removed filename                    | Replacement            |
| ----------------------------------- | ---------------------- |
| `dist/AlpineComponentLoader.js`     | `dist/index.js`        |
| `dist/AlpineComponentLoader.min.js` | `dist/index.min.js`    |
| `dist/ACLDebugger.js`               | `dist/debugger.js`     |
| `dist/ACLDebugger.min.js`           | `dist/debugger.min.js` |

Prefer package specifiers over direct `dist/` imports.

## Security contract

`safeMode` and `allowUnsafeExpressions` are removed. Declarative attributes accept strict JSON, never executable
expressions. Sanitization defaults on. Template scripts default off.

Use module code and JSON attributes. Opt in only for trusted template scripts.

```javascript
await AlpineComponentLoader.define('trusted-report', 'report.html', {
    executeScripts: true,
});
```

Move dynamic expressions into programmatic `data.keys` or `data.params` functions.

## Fetching, retries, and cache identity

- Data responses support `json`, `text`, `blob`, `arrayBuffer`, `stream`, `auto`, and custom parsers.
- Retries use exponential backoff, jitter, `Retry-After`, transient status detection, and abortable delays.
- `POST`, `PATCH`, and other unsafe methods are not retried unless `retryUnsafeMethods` is enabled.
- Polling pauses while the page is hidden or offline by default.
- Request cache keys are opaque fingerprints of URL, method, headers, body, parser mode, and explicit cache key. The
  prop target is not part of raw response identity.
- Binary, streaming, and file-containing bodies bypass shared caching unless `data.cacheKey` is supplied.
- Cached values and component defaults are cloned at consumer boundaries.

Group request settings under `data`.

```javascript
await AlpineComponentLoader.define('user-card', 'user.html', {
    data: {
        src: '/api/user',
        responseType: 'json',
        retries: 2,
        retryDelay: 250,
        cacheStrategy: 'stale-while-revalidate',
    },
});
```

## Persistence

Persistence now requires `{ version, data }` envelopes with positive integer versions. Convert unversioned records
before startup. Use migrations for subsequent changes to the stored shape.

```javascript
await AlpineComponentLoader.define('settings-card', 'settings.html', {
    persist: 'local',
    persistVersion: 2,
    async persistMigrate(data, { fromVersion }) {
        if (fromVersion < 2) return { ...data, theme: data.theme || 'system' };
        return data;
    },
});
```

Adapters implement `getItem`, `setItem`, and `removeItem` synchronously or asynchronously. Storage errors emit
`acl:error` without blocking initialization. After a read or migration failure, [recover the record](docs/data.md)
before saving again.

## Hooks and cleanup

Hooks may be async and return teardown callbacks. Fetch hooks also receive component, props, and root context.

```javascript
await AlpineComponentLoader.define('refresh-card', 'refresh.html', {
    hooks: {
        async mounted({ el }) {
            const controller = new AbortController();
            el.addEventListener('refresh', () => el.reload(), { signal: controller.signal });
            return () => controller.abort();
        },
    },
});
```

## Events and recovery

Runtime events include `acl:loadstart`, `acl:loadend`, `acl:error`, `acl:cachehit`, and `acl:revalidated`.
`ACLLoadError` adds `code`, `phase`, `status`, and `retryable`. Components add `$retry()` and `$cancel()`.

## Manifests and development reloads

`registerManifest()` supports registries, group prefetch, and optional dependency arrays. Existing v1 manifests remain
valid. `observeTemplates()` handles later declarations.

`/dev` enables SSE template invalidation and state-preserving reloads. `element.reload()` remains a hard reload.
`alpine-component-loader serve` injects the dev connection automatically.

## Debugging upgrade problems

Import the root loader first, then inject the debugger. Reproduce the failure and inspect the event timeline for the
affected host. See the [troubleshooting guide](docs/api.md#troubleshooting) for symptom-specific checks.

```javascript
import ACLDebugger from 'alpine-component-loader/debugger';

ACLDebugger.inject(AlpineComponentLoader);
AlpineComponentLoader.toggleDebug();
```

The debugger provides bounded timelines, virtualized lists, and diagnostics with credentials and sensitive URL values
redacted.

## Template limits and optional scheduling

URL templates default to a 10-second timeout through body consumption and a 1 MiB limit. `templateTimeout: 0` and
`templateMaxBytes: Infinity` disable these guards. Each template/prefetch consumer owns its cancellation.

`hydrationScheduler: { budgetMs: 8, maxTasksPerTurn: 4 }` remains opt-in. Lazy loading, visible hydration, and polling
share on-demand environmental subscriptions. Imperative tooling can select `environment`. Default rendering bypasses
scheduling, and generated options need no extra request. SSR defaults to eight concurrent renders. `renderStream()`
preserves order and backpressure.

Vite supports `>=5 <9`. Enable explicit preload hints through plugin `preload` or the CLI. Offline `runtime.entryUrl`
plus feature selectors replaces manual module lists.

## Explicit startup and shared implementations

`/core` exports the default loader and `ACLLoadError`. Its `start()` registers queued definitions without discovery.
Root and core share configuration/registrations. A later root `start()` enables discovery. Both retain explicit
observation.

Loaders share implementation modules but isolate runtime contexts, memory caches, and disposal. Internal URLs omit
`acl-instance`. Legacy entry queries still work. Persistent namespace sharing is unchanged. Internal controller paths
are not public contracts.

Styles, slots, enabled scripts, hydration, and triggers are separate capabilities. Security remains in the required
renderer. Select imperative features in preloads/offline assets. Local offline templates infer styles/slots. Vite
`preload.entry: 'core'` selects preload hints without changing imports.

When switching to `/core`, register the features that previously relied on discovery.

```js
import Loader from 'alpine-component-loader/core';

await Loader.registerManifestFrom('./acl-manifest.json');
await Loader.registerErrorBoundary(); // If the page uses <acl-boundary>.
await Loader.start();
```

Core applications use `registerTemplates()` for existing declarations and `observeTemplates()` for later ones. See
[core startup](docs/core.md).

## Optional Web Components fallback support

The opt-in `/polyfills` entry loads needed Web Components fallbacks and gates registration until ready. Native browsers
skip upstream scripts. HTML Imports are excluded.

```js
import loadPolyfills from 'alpine-component-loader/polyfills';

await loadPolyfills();
await import('./app.js');
```

Dynamically import Alpine/application code after the bootstrap. With an existing upstream loader, return
definition/import work from `waitForWebComponents()` and await element readiness afterward. See
[polyfill usage](docs/polyfills.md). Native ESM/ES2022 requirements remain.
