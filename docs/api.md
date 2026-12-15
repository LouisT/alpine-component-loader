# API reference and troubleshooting

Start with the [working example](../README.md#quick-start) for setup. Use this reference to look up
[entry points](#public-entry-points), [options](#configuration-reference), [loader methods](#loader-class-reference),
[host methods](#component-host-api), and [HTML attributes](#element-attribute-reference). For a failing component, start
with [troubleshooting](#troubleshooting).

## Startup patterns

Expose Alpine.js `>=3.14 <4` on `window.Alpine` and start it once before components initialize. With the root entry,
configure the loader and register definitions before calling `start()`.

```js
import AlpineComponentLoader from 'alpine-component-loader';

AlpineComponentLoader.config({
    basePath: '/components/',
    shadow: true,
    cacheNamespace: 'profile-app',
});

// start() drains this pending pre-start definition.
AlpineComponentLoader.define('profile-card', 'profile-card.html', {
    attributes: { name: { type: String, required: true } },
});

await AlpineComponentLoader.start();
```

[Core](core.md) skips discovery. Explicitly register templates and built-ins.

Await `/polyfills` before dynamically importing the application. `waitForWebComponents()` integrates external loaders.
See [polyfill options](polyfills.md). Startup completes registration. `loaded`/hydration events mark initialization.

`config()` merges current defaults and synchronously validates modes, bounds, and persistence versions.

Import `alpine-component-loader/auto` only if you want startup to run on import in the browser.

```js
import AlpineComponentLoader from 'alpine-component-loader/auto';
```

After DOM parsing, the auto entry applies `window.AlpineComponentLoaderConfig` if present. Set `autoStart` to `false` to
prevent startup.

```html
<script>
    window.AlpineComponentLoaderConfig = {
        autoStart: true,
        observeTemplates: true,
        basePath: '/components/',
        cacheNamespace: 'profile-app',
    };
</script>
```

`/auto` observes before scanning. `observeTemplates: false` retains only scanning. `autoStart: false` disables both.
`startAutoLoader()` repeats startup without duplicate observers.

Other entries import without browser globals. Browser operations still need DOM/Service Worker APIs.

Capabilities load on activation. Concurrent callers share an import promise. Successful implementations are reused.

Registration is asynchronous. `start()` drains pre-start definitions. Await `define()` separately when you need its
constructor.

Failed imports reject with `ACL_RUNTIME_MODULE_LOAD_FAILED` and are evicted for later retry.

## Isolated loader instances

Use `createLoader({ root, config, cacheNamespace })` from the root entry for independent applications or tests. All
three fields are optional. The factory returns a loader synchronously. The explicit namespace takes precedence over
`config.cacheNamespace`. If neither is supplied, ACL uses the instance ID.

The example assumes an existing `#account-app` element. **Disposal clears the loader's persistent template caches by
default.** Set `clearPersistentCaches` to `false` to keep them, especially if another loader shares the namespace.

```js
import { createLoader } from 'alpine-component-loader';

const loader = createLoader({
    root: document.querySelector('#account-app'),
    cacheNamespace: 'account-app',
});

await loader.define('account-card', '/components/account-card.html');
await loader.start();

// At application teardown
await loader.dispose({ clearPersistentCaches: false });
```

`root` limits discovery to a document, element, or open Shadow Root. `ready` marks facade setup. Loaders share
implementation modules but own configuration, registries, requests, queues, metrics, and memory caches. Persistent
namespaces retain configured sharing. `dispose()` releases owned resources and rejects later mutation with
`ACL_LOADER_DISPOSED`. Custom-element names remain global. Duplicate loader ownership reports
`ACL_TAG_OWNERSHIP_CONFLICT`.

## Configuration reference

Configure defaults before defining components. `config()` merges the top-level fields of `attributes`, `data`, `hooks`,
`events`, `errorCss`, `security`, `observability`, `adaptivePrefetch`, and `hydrationScheduler`. Arrays and scalar
values replace previous values. Use `false` to disable supported option groups.

A definition merges global prop, data, hook, event, and error settings. It appends external assets and shared
stylesheets to the global arrays. Other explicit component options override the corresponding defaults. See
[request precedence](data.md#declarative-request-settings) for per-instance controls and
[generated defaults](generated-option-defaults.md) for the underlying values.

| Option                   | Default                    | Contract                                                                                                                                 |
| ------------------------ | -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `attributes`             | `{}`                       | Typed prop constructor/descriptor map.                                                                                                   |
| `debug`                  | `false`                    | Loader debugger state after debugger injection.                                                                                          |
| `autoStart`              | `true`                     | Global-only gate used by the `/auto` entry.                                                                                              |
| `observeTemplates`       | `true`                     | Global-only `/auto` control for observing inline declarations inserted after startup.                                                    |
| `basePath`               | empty                      | Prefix for relative component sources.                                                                                                   |
| `sourceResolver`         | `null`                     | Synchronously rewrite a source before `basePath`.                                                                                        |
| `errorCss`               | accessible built-in styles | Style record merged into the no-fallback error block.                                                                                    |
| `loading`                | `eager`                    | `eager`, `lazy`, or `idle`.                                                                                                              |
| `hydrate`                | `eager`                    | SSR hydration trigger. Choose `eager`, `visible`, `idle`, `interaction`, or `media`.                                                     |
| `hydrateMedia`           | `null`                     | Required media query for `hydrate: "media"`.                                                                                             |
| `shadow`                 | `false`                    | Render into an open Shadow Root.                                                                                                         |
| `useConstructibleStyles` | `true`                     | Adopt cached constructible sheets when supported.                                                                                        |
| `sharedStyleSheets`      | `[]`                       | Application `CSSStyleSheet` objects adopted in Shadow DOM.                                                                               |
| `executeScripts`         | `false`                    | Execute template scripts that survive the selected sanitizer.                                                                            |
| `stripStyles`            | `false`                    | Remove template `<style>` elements.                                                                                                      |
| `sanitize`               | `true`                     | Built-in sanitizer, `false`, or a custom sanitizer function.                                                                             |
| `security`               | `{}`                       | Trusted Types policy and URL-policy settings.                                                                                            |
| `observability`          | `false`                    | Global structured-record retention/logger settings.                                                                                      |
| `adaptivePrefetch`       | `false`                    | Global adaptive-prefetch startup settings or `true` for defaults.                                                                        |
| `strictProps`            | `false`                    | Throw instead of reporting and defaulting invalid props.                                                                                 |
| `runtimeCacheMax`        | `200`                      | Bound in-memory style, asset, and diagnostic maps.                                                                                       |
| `cacheNamespace`         | `default`                  | Global Cache API namespace segment.                                                                                                      |
| `keepAliveMax`           | `Infinity`                 | Default dynamic inactive-child capacity.                                                                                                 |
| `dynamicTransition`      | `auto`                     | Default dynamic transition preset.                                                                                                       |
| `transitionDuration`     | `100`                      | Default dynamic transition duration in milliseconds.                                                                                     |
| `events`                 | `{ forward: [] }`          | Event-forwarding configuration.                                                                                                          |
| `externalCss`            | `[]`                       | External stylesheet strings/descriptors.                                                                                                 |
| `externalScripts`        | `[]`                       | External script strings/descriptors.                                                                                                     |
| `loadingTemplate`        | `null`                     | Loading template URL, selector, or template element.                                                                                     |
| `loadingHtml`            | `null`                     | Loading markup string.                                                                                                                   |
| `defaultComponentName`   | `acl-component`            | Default declarative-proxy tag used by on-demand discovery and explicit registration.                                                     |
| `defaultDynamicName`     | `acl-dynamic`              | Default dynamic-loader tag used by on-demand discovery and explicit registration.                                                        |
| `defaultBoundaryName`    | `acl-boundary`             | Default nearest-error-boundary tag used by discovery and explicit registration.                                                          |
| `data`                   | grouped defaults           | Request, retry, polling, response, and data-cache settings.                                                                              |
| `cacheTemplates`         | `true`                     | Enable Cache API storage for external templates.                                                                                         |
| `templateCacheStrategy`  | `cache-first`              | Template cache strategy.                                                                                                                 |
| `templateCacheTtl`       | `900000`                   | Template freshness in milliseconds.                                                                                                      |
| `templateCacheMax`       | `100`                      | Active template namespace capacity.                                                                                                      |
| `templateTimeout`        | `10000`                    | Template fetch and body deadline in milliseconds. Use `0` to disable.                                                                    |
| `templateMaxBytes`       | `1048576`                  | Positive byte limit for declared, streamed, and cached templates. Use `Infinity` to disable.                                             |
| `prefetchConcurrency`    | `4`                        | Positive integer limit on concurrent speculative downloads.                                                                              |
| `hydrationScheduler`     | `false`                    | Enable with an object. Defaults are `budgetMs: 8` and `maxTasksPerTurn: 4`. Both must be positive and the task count must be an integer. |
| `templateRevision`       | `null`                     | Explicit source content revision.                                                                                                        |
| `fallback`               | `null`                     | Initial-failure template source.                                                                                                         |
| `hooks`                  | identity fetch hooks       | Lifecycle, fetch, and preservation hooks.                                                                                                |
| `persist`                | `false`                    | `local`, `session`, `indexeddb`, or custom adapter mode.                                                                                 |
| `persistKey`             | `null`                     | Explicit storage key.                                                                                                                    |
| `persistDebounce`        | `250`                      | Automatic snapshot debounce in milliseconds.                                                                                             |
| `persistAdapter`         | `null`                     | Sync/async storage adapter.                                                                                                              |
| `persistVersion`         | `1`                        | Positive stored-envelope version.                                                                                                        |
| `persistMigrate`         | `null`                     | Sync/async migration for older valid envelopes.                                                                                          |
| `bindStore`              | `null`                     | Existing Alpine store name used as `$props`.                                                                                             |
| `form`                   | `false`                    | Opt into form association and map value, restored state, and disabled props.                                                             |

Unknown option keys have no contract. See [components](components.md), [data](data.md), [lifecycle](lifecycle.md),
[security](security.md), [observability](observability.md), and [prefetch](prefetch.md).

## Loader class reference

`version` comes from `package.json` and is read-only (`development` in raw source). Inspect `globalConfig` and change it
through `config()`. A question mark marks an optional argument in the table.

| Static member                                           | Result                                                                                                                                                                                 |
| ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `root`                                                  | Discovery scope. A null root uses the document.                                                                                                                                        |
| `ready`                                                 | Promise for loader setup. Use `start()` for registration and `loaded` for an individual host.                                                                                          |
| `dispose(options?)`                                     | Return `Promise<void>` after releasing owned resources. See [isolated loaders](#isolated-loader-instances).                                                                            |
| `version`                                               | Runtime/build version used by diagnostics and default cache namespaces.                                                                                                                |
| `globalConfig`                                          | Current normalized global settings.                                                                                                                                                    |
| `config(options)`                                       | Merge and validate global settings.                                                                                                                                                    |
| `start()`                                               | Drain queued definitions and activate configured capabilities. Root entry also discovers inline definitions and built-in tags, while `/core` skips discovery. Returns `Promise<void>`. |
| `define(tagName, source, options?)`                     | Register/queue a definition. Returns `Promise<CustomElementConstructor>`.                                                                                                              |
| `define(tagName, definition)`                           | Register an inline `{ template, ...options }` definition. Returns `Promise<CustomElementConstructor>`.                                                                                 |
| `registerComponent(name?)`                              | Load and register the declarative proxy. Returns `Promise<CustomElementConstructor>`.                                                                                                  |
| `registerDynamicLoader(name?)`                          | Load and register the dynamic switcher. Returns `Promise<CustomElementConstructor>`.                                                                                                   |
| `registerErrorBoundary(name?)`                          | Load and register the nearest-descendant error boundary. Returns `Promise<CustomElementConstructor>`.                                                                                  |
| `registerTemplates(root?)`                              | Discover inline template definitions in a subtree. Returns `Promise<CustomElementConstructor[]>`.                                                                                      |
| `observeTemplates(options?)`                            | Observe inserted inline definitions and return a stop function.                                                                                                                        |
| `stopObservingTemplates()`                              | Stop the active inline-template observer.                                                                                                                                              |
| `has(tagName)`                                          | Test whether a loader definition exists.                                                                                                                                               |
| `getDefinition(tagName)`                                | Return an isolated definition snapshot or `null`.                                                                                                                                      |
| `getRegisteredTags()`                                   | Return registered tag names.                                                                                                                                                           |
| `getDependencies(tagName, options?)`                    | Return direct or dependency-first transitive manifest dependencies.                                                                                                                    |
| `registerManifest(manifest, options?)`                  | Normalize/register a v1 manifest and optionally prefetch selected graphs.                                                                                                              |
| `registerManifestFrom(url, options?)`                   | Fetch, bound, validate, and register a v1 manifest with URL-relative sources.                                                                                                          |
| `registerRouteManifest(routeKey, indexOrUrl, options?)` | Resolve one exact route key and register its independent manifest shard.                                                                                                               |
| `registerSkeletonManifest(manifest)`                    | Register generated loading HTML by tag. Returns `Promise<string[]>`.                                                                                                                   |
| `loadTemplate(source, settings?, options?)`             | Resolve a template element/selector/URL using current template-cache policy.                                                                                                           |
| `prefetch(tagName, options?)`                           | Resolve to the template string or fragment, or `undefined` for an unknown tag.                                                                                                         |
| `prefetchAll(tagNames?, options?)`                      | Resolve to results keyed by tag. Omit tags to select all registered components.                                                                                                        |
| `prefetchGraph(tagNames, options?)`                     | Resolve to results keyed by tag for roots and transitive dependencies.                                                                                                                 |
| `observePrefetch(options?)`                             | Start adaptive observation. Returns `Promise<ACLAdaptivePrefetchController>`.                                                                                                          |
| `stopObservingPrefetch()`                               | Disconnect the active adaptive controller.                                                                                                                                             |
| `subscribe(listener)`                                   | Subscribe to redacted structured records and return an unsubscribe function.                                                                                                           |
| `getMetrics()`                                          | Return current aggregate observability metrics.                                                                                                                                        |
| `clearMetrics()`                                        | Reset retained records and aggregates.                                                                                                                                                 |
| `pruneCaches(prefix?, current?)`                        | Remove old versioned template buckets while retaining the current bucket.                                                                                                              |
| `clearTemplateCaches(prefix?)`                          | Remove all matching persistent template buckets.                                                                                                                                       |
| `clearTemplate(source, cacheKey?)`                      | Remove matching cached revisions of one source.                                                                                                                                        |
| `getTemplateCacheInfo(source?, settings?)`              | Inspect persistent template metadata.                                                                                                                                                  |
| `getTemplateLoadInfo(source, settings?)`                | Inspect the latest in-memory load metadata.                                                                                                                                            |
| `pruneTemplateCache(options?)`                          | Apply template expiry/capacity immediately and return evictions.                                                                                                                       |
| `clearDataCache(finalUrlOrKey?)`                        | Invalidate all data entries or matches for one final URL/key.                                                                                                                          |
| `getDataCacheSize()`                                    | Return the number of active/retained data entries.                                                                                                                                     |
| `getDataCacheInfo(finalUrlOrKey?)`                      | Return redacted data-cache summary or entry metadata.                                                                                                                                  |
| `toggleDebug()`                                         | Toggle an injected debugger or report that the debugger entry is absent.                                                                                                               |

## Definitions and inline templates

`define(tagName, source, options?)` queues or registers a component and resolves with its constructor. This example
assumes a `<template id="status-template">` in the page.

```js
const StatusBadge = await AlpineComponentLoader.define('status-badge', '#status-template', {
    attributes: {
        label: String,
        tone: { type: String, options: ['info', 'warning'] },
    },
});
```

In the two-argument form, supply a non-empty HTML string alongside the component options.

```js
const GreetingCard = await AlpineComponentLoader.define('greeting-card', {
    template: '<h3 x-text="$props.message"></h3>',
    shadow: true,
    attributes: { message: String },
});
```

`ACLInlineComponentDefinition<TProps>` accepts no third argument. HTML becomes an inert template with Trusted Types and
render-time sanitization, bypassing source resolution, fetching, and persistent template caching.

As an alternative to defining `status-badge` above, register an inline declaration in a DOM subtree.

```html
<template x-acl="status-badge" acl-props='{ "label": "String", "tone": "String" }' data-src="/api/status">
    <span :data-tone="$props.tone" x-text="$props.$data?.label || $props.label"></span>
</template>

<status-badge></status-badge>
```

```js
const constructors = await AlpineComponentLoader.registerTemplates(document);
```

Both declaration markers share parsing and must have matching normalized names when combined. Definition attributes
remain inert. Invalid names reject. Duplicate tags keep existing definitions.

For templates inserted later, start an observer and keep its cleanup function.

```js
const stop = AlpineComponentLoader.observeTemplates({
    root: document.querySelector('#plugin-area'),
    subtree: true,
});

// Later:
stop();
```

Choose how ACL should handle declarations already in the document and those inserted later.

| Entry/configuration                | Existing declarations         | Later declarations           |
| ---------------------------------- | ----------------------------- | ---------------------------- |
| Ordinary `start()`                 | scanned                       | require `observeTemplates()` |
| `start()` on `/core`               | require `registerTemplates()` | require `observeTemplates()` |
| `/auto` default                    | scanned                       | observed automatically       |
| `/auto`, `observeTemplates: false` | scanned                       | ignored                      |
| `/auto`, `autoStart: false`        | not scanned                   | not observed                 |

`registerTemplates(root)` scans documents, elements, templates, and open Shadow Roots, including a supplied matching
template. `observeTemplates({ root, subtree })` ignores unrelated mutations and returns an ownership-safe disposer.
Replacement cleanup cannot disconnect a newer observer. `stopObservingTemplates()` stops the active observer. Enabled
auto observation can be reinstalled.

Root and auto discover built-ins as they appear. With core, or when registration must precede insertion, call the
registration methods directly.

```js
await AlpineComponentLoader.registerComponent();
await AlpineComponentLoader.registerDynamicLoader();
await AlpineComponentLoader.registerErrorBoundary();
```

Optional `name` sets a custom tag. `customElements.whenDefined()` can await discovery registration.

## Component manifests

Run these commands to generate and check a component manifest.

```bash
npx alpine-component-loader manifest components --out acl-manifest.json
npx alpine-component-loader validate acl-manifest.json
```

When you already have a parsed manifest, use `registerManifest()`. The example assumes a `critical` group or tag and
page-relative sources.

```js
const response = await fetch('/acl-manifest.json');
if (!response.ok) throw new Error(`Manifest request failed: ${response.status}`);

const manifest = await response.json();
const result = await AlpineComponentLoader.registerManifest(manifest, {
    prefetch: ['critical'],
    concurrency: 2,
});

await AlpineComponentLoader.start();
console.log(result.registered, result.prefetched);
```

For URL-relative sources, use `registerManifestFrom()`. To load a route instead, call `registerRouteManifest()` with a
key from the route index. Both methods return the registration result plus `manifest` and `manifestUrl`.

```js
const result = await AlpineComponentLoader.registerManifestFrom('/acl-manifest.json', {
    timeout: 10_000,
    maxBytes: 1024 * 1024,
});

// Alternative for a route-based app
// await AlpineComponentLoader.registerRouteManifest('account/settings', '/acl-routes.json');
await AlpineComponentLoader.start();
```

The loader reuses the first successful registration for a URL and integrity pair, including its result and prefetch
choices. Concurrent calls share that work. Failed registrations can be retried. An explicit `basePath` takes precedence
over the manifest's `basePath`, which resolves against the final response URL. A route key is an exact lookup. Shard
paths resolve from the index URL or the explicit base.

Use the following options for URL and route-manifest requests.

| Option        | Default                | Contract                                            |
| ------------- | ---------------------- | --------------------------------------------------- |
| `basePath`    | manifest URL directory | Explicit component-source base override.            |
| `prefetch`    | `false`                | `true` for all components or a list of tags/groups. |
| `concurrency` | `4`                    | Positive prefetch worker bound.                     |
| `fetch`       | `globalThis.fetch`     | Application-owned fetch implementation.             |
| `signal`      | none                   | Caller cancellation signal.                         |
| `timeout`     | `10000`                | Positive request deadline in milliseconds.          |
| `maxBytes`    | 1 MiB                  | Positive decoded manifest response limit.           |
| `cache`       | browser default        | Fetch `RequestCache` mode.                          |
| `integrity`   | none                   | Expected Subresource Integrity metadata.            |

`registerRouteManifest()` additionally accepts `baseUrl` when an in-memory route index needs an explicit shard base.

Manifest and route requests report errors as `ACLLoadError` with these codes.

| Code                                                    | Failure                                                 |
| ------------------------------------------------------- | ------------------------------------------------------- |
| `ACL_MANIFEST_FETCH_FAILED` / `ACL_MANIFEST_HTTP_ERROR` | Network/integrity failure or unsuccessful HTTP response |
| `ACL_MANIFEST_TIMEOUT` / `ACL_LOAD_CANCELED`            | Internal timeout or caller abort                        |
| `ACL_MANIFEST_TOO_LARGE`                                | Declared or streamed body exceeds `maxBytes`            |
| `ACL_MANIFEST_INVALID_JSON` / `ACL_MANIFEST_INVALID`    | JSON decoding or version-one manifest validation        |
| `ACL_ROUTE_INDEX_INVALID` / `ACL_ROUTE_NOT_FOUND`       | Invalid v1 route index or missing exact route key       |

Manifests also drive SSR, routes, offline assets, prefetch, types, and metadata. See
[project tooling](manifests-and-cli.md).

## Registry inspection

Inspect definitions through the public registry.

```js
AlpineComponentLoader.has('profile-card');
AlpineComponentLoader.getRegisteredTags();
AlpineComponentLoader.getDefinition('profile-card');
AlpineComponentLoader.getDependencies('profile-card');
AlpineComponentLoader.getDependencies('profile-card', { transitive: true });
```

`getDefinition()` returns a cloned snapshot or `null`. Underscored registries are internal.

## Prefetch

Choose a prefetch method based on how many templates to warm and whether to include dependencies.

```js
await AlpineComponentLoader.prefetch('profile-card');

const selected = await AlpineComponentLoader.prefetchAll(['profile-card', 'avatar-image'], {
    concurrency: 2,
});

const graph = await AlpineComponentLoader.prefetchGraph(['profile-card'], {
    concurrency: 2,
    includeRoots: true,
});
```

`prefetchAll()` and `prefetchGraph()` return a settled result for every selected tag. Enable adaptive observation
separately.

```js
const controller = await AlpineComponentLoader.observePrefetch();
// <a href="/profile" data-acl-prefetch="profile">Profile</a>

controller.disconnect();
```

See [Adaptive prefetch](prefetch.md) for groups, triggers, connection gates, and cleanup.

## Skeleton manifests

Register generated loading fragments separately from your component manifest.

```js
import skeletons from './skeletons/acl-skeletons.generated.js';

const tags = await AlpineComponentLoader.registerSkeletonManifest(skeletons);
console.log(tags);
```

Definitions with authored `loadingTemplate` or `loadingHtml` keep their authored UI. Run the skeleton command to
generate the files.

```bash
npx alpine-component-loader skeleton ./index.html --mode manifest --out-dir skeletons
```

See [skeleton generation and delivery](skeletons.md).

## Cache APIs

Await template cache inspection because it may read from the browser Cache API.

```js
const allTemplates = await AlpineComponentLoader.getTemplateCacheInfo();
const oneTemplate = await AlpineComponentLoader.getTemplateCacheInfo('/components/profile-card.html');
const lastLoad = AlpineComponentLoader.getTemplateLoadInfo('/components/profile-card.html');

await AlpineComponentLoader.clearTemplate('/components/profile-card.html');
await AlpineComponentLoader.pruneTemplateCache({ max: 50 });
await AlpineComponentLoader.clearTemplateCaches();
```

Inspect data responses synchronously.

```js
AlpineComponentLoader.getDataCacheSize();
AlpineComponentLoader.getDataCacheInfo();
AlpineComponentLoader.clearDataCache();
```

Template diagnostics include `request`, `source`, `revision`, `fetchedAt`, `lastAccess`, and `ttl`. Load records add
`cacheKey`, `cacheHit`, and `loadedAt`. Data summaries expose `size`/`keys`, or `key`, `finalUrl`, `target`, `strategy`,
`expiresAt`, `lastAccess`, `pending`, and `subscribers`. Contents, headers, props, and stored values are excluded.

`pruneCaches()` removes older version buckets. Use targeted clears or `$props.$cache` during recovery. See
[caches](data.md).

## Observability

Set the retention limit before subscribing to redacted records and reading local metrics.

```js
AlpineComponentLoader.config({
    observability: { bufferSize: 200, performanceMarks: false, logger: false },
});

const unsubscribe = AlpineComponentLoader.subscribe((record) => console.debug(record));
const snapshot = AlpineComponentLoader.getMetrics();

AlpineComponentLoader.clearMetrics();
unsubscribe();
```

Records stay local by default. The optional `/observability-exporters` entry provides transports and adapters. See
[Observability](observability.md) for record shapes, logging, performance measures, and redaction.

## Component host API

Use these members on a registered host.

- Declared typed element properties.
- `$props`, including `$data`, `$loading`, `$error`, `$lastUpdated`, and helper methods.
- `reload(options)`, `retry()`, and `cancel(reason)`.

```js
const card = document.querySelector('profile-card');

card.name = 'Ada';
card.$props.$emit('profile-select', { id: 'user-1' });
await card.$props.$reload({ preserveState: true });
await card.$props.$cache.clearData();
```

| Built-in member                           | Contract                                                                           |
| ----------------------------------------- | ---------------------------------------------------------------------------------- |
| `$data`                                   | Default parsed response target.                                                    |
| `$loading`                                | Active data-request state.                                                         |
| `$error`                                  | Current data error message or `null`.                                              |
| `$lastUpdated`                            | Reactive-update timestamp.                                                         |
| `$emit(name, detail)`                     | Dispatch a bubbling, composed host event.                                          |
| `$reload(options)`                        | Delegate to `reload(options)`.                                                     |
| `$retry()`                                | Retry the configured data endpoint.                                                |
| `$cancel(reason)`                         | Cancel current component/data work.                                                |
| `$cache`                                  | Scoped cache helper object.                                                        |
| `clearTemplate()` on `$cache`             | Clear this definition's template revisions.                                        |
| `clearData()` on `$cache`                 | Clear this host's exact data entry.                                                |
| `clear()` on `$cache`                     | Clear both scoped layers and report joint success.                                 |
| `$persistence`                            | Persistence helper object available after enabled initialization.                  |
| `$form`                                   | Form value, validity, associated form, and labels helper for opted-in definitions. |
| `$key` on `$persistence`                  | Resolved storage key.                                                              |
| `$save(value)` on `$persistence`          | Queue a current snapshot or explicit value.                                        |
| `$get(field, fallback)` on `$persistence` | Read the full stored value or one field.                                           |
| `$clear()` on `$persistence`              | Remove this storage key.                                                           |
| `$flush()` on `$persistence`              | Commit/await queued writes.                                                        |

Wait for the host’s `loaded` event and check that the requested helper exists. `acl:loadend` can also indicate failure
or cancellation.

Use the `code` and `phase` fields of `ACLLoadError` for error handling. Message text can vary. Optional fields include
`status`, `retryable`, and `cause`.

## Element attribute reference

The proxy reads definition settings and forwards runtime and public controls to the component.

| `<acl-component>` attribute         | Contract                                                     |
| ----------------------------------- | ------------------------------------------------------------ |
| `src`                               | Required source.                                             |
| `tag`                               | Target component tag. Otherwise derive it from the filename. |
| `shadow`                            | Shadow toggle.                                               |
| `loading`                           | `eager`, `lazy`, or `idle`.                                  |
| `acl-props`                         | Strict-JSON prop descriptors.                                |
| `data-fetch-options`                | Strict-JSON base `RequestInit`.                              |
| `external-css` / `external-scripts` | Strict-JSON asset arrays.                                    |
| `forward-events`                    | Strict-JSON forwarding rules.                                |
| `hooks`                             | Safe dotted path to a hook object on `window`.               |
| `template-cache-strategy`           | Per-definition template strategy.                            |
| `loading-template` / `loading-html` | Loading source/markup.                                       |
| `sanitize`                          | Sanitization toggle.                                         |
| `bind-store`                        | Alpine store name.                                           |
| `fallback`                          | Initial-error template source.                               |

In addition to declared props, hosts recognize the following controls.

| Registered-host attribute           | Contract                                                               |
| ----------------------------------- | ---------------------------------------------------------------------- |
| `loading`                           | Client loading mode, `eager`, `lazy`, or `idle`.                       |
| `loading-template` / `loading-html` | Loading UI source or inline markup.                                    |
| `hydrate` / `hydrate-media`         | Hydration trigger and media query for matching SSR content.            |
| `fallback`                          | Template to render after an initial failure.                           |
| `bind-store`                        | Name of an existing Alpine store.                                      |
| `data-src`                          | Request URL.                                                           |
| `data-fetch-keys`                   | Strict-JSON URL-key substitutions.                                     |
| `data-fetch-params`                 | Strict-JSON query parameters.                                          |
| `data-method`                       | HTTP method override.                                                  |
| `data-body`                         | Raw or strict-JSON request body.                                       |
| `data-target`                       | Response destination in `$props`.                                      |
| `data-fetch-poll`                   | Polling interval in milliseconds.                                      |
| `data-fetch-timeout`                | Timeout for the component request, including retries, in milliseconds. |
| `data-retries`                      | Retry count after the initial attempt.                                 |
| `data-retry-delay`                  | Initial retry delay.                                                   |
| `data-retry-max-delay`              | Maximum retry delay.                                                   |
| `data-retry-jitter`                 | Retry jitter from 0 through 1.                                         |
| `data-retry-unsafe-methods`         | Boolean opt-in for retrying unsafe methods.                            |
| `data-response-type`                | `json`, `text`, `blob`, `arrayBuffer`, `stream`, or `auto`.            |
| `data-cache-strategy`               | Data-cache strategy.                                                   |
| `data-fetch-cache-ttl`              | Settled-entry lifetime in milliseconds.                                |
| `data-fetch-cache-max`              | Settled shared-entry bound.                                            |
| `data-cache-key`                    | Explicit request/cache identity.                                       |
| `pause-polling-when-hidden`         | Boolean document-visibility polling gate.                              |
| `pause-polling-when-offline`        | Boolean network-status polling gate.                                   |
| `pause-polling-when-offscreen`      | Boolean viewport polling gate.                                         |
| `persist`                           | `local`, `session`, `indexeddb`, or a configured custom mode.          |
| `persist-key`                       | Explicit storage key.                                                  |
| `persist-debounce`                  | Automatic snapshot delay in milliseconds.                              |
| `persist-version`                   | Positive stored-envelope version.                                      |
| `keep-alive`                        | Retain this component across temporary removal.                        |

The complete parsing, defaults, and validation rules are in [Data](data.md).

| `<acl-dynamic>` attribute | Contract                  |
| ------------------------- | ------------------------- |
| `is`                      | Registered target tag.    |
| `keep-alive`              | Cache inactive children.  |
| `keep-alive-max`          | Inactive-child capacity.  |
| `transition`              | Transition preset.        |
| `transition-duration`     | Duration in milliseconds. |

Other dynamic-host attributes are copied to active and cached children.

## Public entry points

| Entry                                             | Default export                  | Named runtime exports                                                                                                                      | Environment note                                                          |
| ------------------------------------------------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| `alpine-component-loader`                         | `AlpineComponentLoader`         | `ACLLoadError`, `createLoader()`, `createIndexedDBPersistenceAdapter()`                                                                    | SSR-safe import. Operations may require DOM                               |
| `alpine-component-loader/auto`                    | `AlpineComponentLoader`         | `startAutoLoader()`, `ACLLoadError`, `createIndexedDBPersistenceAdapter()`                                                                 | Browser startup side effect                                               |
| `alpine-component-loader/core`                    | Explicit-startup default loader | `ACLLoadError`                                                                                                                             | Registers queued definitions without document discovery                   |
| `alpine-component-loader/polyfills`               | `loadPolyfills()`               | `loadPolyfills()`, `waitForWebComponents()`                                                                                                | Optional Web Components bootstrap and asynchronous registration readiness |
| `alpine-component-loader/dev`                     | `connectACLDevServer()`         | `connectACLDevServer()`, `reloadChangedTemplates()`                                                                                        | Browser/EventSource operations                                            |
| `alpine-component-loader/debugger`                | `ACLDebugger`                   | `redactDiagnostics()`, `createDiagnosticSnapshot()`, `createComponentSnapshot()`, `diffDiagnosticSnapshots()`                              | Overlay operations require DOM                                            |
| `alpine-component-loader/a11y`                    | `ACLA11y`                       | `runBasicAccessibilityAudit()`, `auditAccessibility()`, `observeAccessibility()`                                                           | Audits require DOM                                                        |
| `alpine-component-loader/a11y-scanner`            | `ACLA11yScanner`                | `mountAccessibilityScanner()`                                                                                                              | Requires DOM                                                              |
| `alpine-component-loader/offline`                 | `ACLOffline`                    | `registerOfflineWorker()`, `activateOfflineWorker()`, `getOfflineStatus()`                                                                 | SSR-safe import. Registration requires browser support                    |
| `alpine-component-loader/testing`                 | `ACLTesting`                    | `waitForComponent()`, `mountComponent()`, `recordACLEvents()`, `installFetchMock()`, `createACLTestHarness()`, `assertLifecycleSequence()` | SSR-safe import. Mounting requires DOM                                    |
| `alpine-component-loader/testing/playwright`      | `ACLPlaywright`                 | `createACLPlaywrightTest()`, `expect`                                                                                                      | Playwright test-runner process                                            |
| `alpine-component-loader/testing/vitest`          | `ACLVitest`                     | `createACLVitestFixture()`                                                                                                                 | Vitest Browser Mode                                                       |
| `alpine-component-loader/testing/server`          | `ACLTestingServer`              | `startACLTestServer()`                                                                                                                     | Node-only optional local server                                           |
| `alpine-component-loader/ssr`                     | `ACLSSR`                        | `createSSRRenderer()`, `sanitizeSSRHtml()`                                                                                                 | Node-only. Optional bounded data resolution and Light DOM rendering       |
| `alpine-component-loader/project`                 | `defineConfig()`                | `defineConfig()`, `loadProjectConfig()`, `generateModulePreloads()`                                                                        | Node-only shared project configuration                                    |
| `alpine-component-loader/vite`                    | `alpineComponentLoader()`       | `alpineComponentLoader()`                                                                                                                  | Node/Vite plugin. Vite remains an optional peer                           |
| `alpine-component-loader/observability-exporters` | exporter collection             | `createBatchExporter()`, `createBeaconExporter()`, `createOpenTelemetryExporter()`, `createSentryExporter()`, `connectExporter()`          | Dependency-free optional browser transport/adapters                       |

Import `createLoader()` from the root entry for [isolated loaders](#isolated-loader-instances). The `/auto` entry shares
the root entry's types and starts the default loader in the browser unless you disable automatic startup.

For a standalone HTML fragment, import [`sanitizeSSRHtml()`](ssr.md#sanitize-an-html-fragment) by name from `/ssr`. The
default `ACLSSR` export exposes `createSSRRenderer()`.

`parse5` and `@swc/core` install by default. `--omit=optional` keeps runtime and basic CLI functionality. Affected
features report `ACL_OPTIONAL_DEPENDENCY_MISSING` with `dependency`, `feature`, `install`, and `cause`. Server
`watchPollInterval` defaults to 5000 ms. `0` disables scans.

The observability entry's default `exporters` object maps directly to its named functions.

Default exports also expose named helpers, including `ACLA11y.audit()`/`observe()`/`runBasicAudit()`,
`ACLA11yScanner.mount()`, offline/testing helpers, and `ACLSSR.createSSRRenderer()`. The debugger default is a class.
See [debugging](accessibility-and-debugging.md).

Internal `dist/runtime/*` modules are intentionally absent from the package export map.

Native ES2022 entries retain their `.js`/`.min.js` family through dynamic imports. Missing minified dependencies reject
without readable fallback.

Builds emit both families. Publish all of `dist/`, including nested modules.

`createIndexedDBPersistenceAdapter()` is synchronous. Storage methods load its implementation asynchronously.

## TypeScript

TypeScript declarations cover props, options, hook contexts, errors, cache diagnostics, manifests, and all optional
entries.

```ts
import AlpineComponentLoader, { type ACLComponentOptions, type ACLProps } from 'alpine-component-loader';

interface ProfileProps extends ACLProps {
    userId: string;
    name: string;
}

const options: ACLComponentOptions<ProfileProps> = {
    attributes: {
        userId: { type: String, required: true },
        name: { type: String, default: '' },
    },
    hooks: {
        mounted({ props }) {
            props.name = props.name.trim();
        },
    },
};

await AlpineComponentLoader.define<ProfileProps>('profile-card', '/components/profile-card.html', options);
```

Package types cover generic APIs. Generated `acl-components.d.ts` adds manifest-specific tag, prop, and event types. See
[contract generation](manifests-and-cli.md).

## CLI discovery

Check the syntax provided by your installed CLI.

```bash
npx alpine-component-loader --help
npx alpine-component-loader validate .
```

Commands include `create`, `serve`, `skeleton`, `audit`, `init`, `validate`, `manifest`, `routes`, `watch`, `preload`,
`offline`, `types`, and `schema`. Project config defaults to `acl.config.mjs`. Offline uses `--project-config` because
`--config` selects worker policy. Check the command-specific overwrite rules before writing files. In particular,
`manifest --update` merges an existing file and `audit --update-baseline` replaces the baseline.

See the [CLI option reference](manifests-and-cli.md#cli-option-reference).

## Additional entry points and exports

Choose a [testing entry](testing.md) for a browser harness, Playwright or Vitest fixture, or Node server. For prompted
offline updates, call [`activateOfflineWorker()`](offline.md) after approval. See the
[entry table](#public-entry-points) for exact exports.

## Troubleshooting

### Nothing registers

The root import does not auto-start. Check for a hyphen in the tag, register the component, then call `start()`.

```js
console.log(AlpineComponentLoader.has('profile-card'));
console.log(AlpineComponentLoader.getRegisteredTags());
await AlpineComponentLoader.start();
```

After startup, check `customElements.get('profile-card')` for the constructor and listen for `loaded` on a new host.
Expose and start module-based Alpine once. `/auto` schedules startup on import.

Await built-in registration before insertion when needed. Root/auto discover tags. Core needs explicit calls.

### Manifest registration throws

Pass a parsed object to `registerManifest()` or a URL to `registerManifestFrom()`. Check `version: 1`, then validate the
local file.

```bash
npx alpine-component-loader validate acl-manifest.json
```

Missing dependencies, duplicate normalized names, cycles, invalid custom-element names, and missing local sources are
reported explicitly.

### Props are empty or invalid

Declare each prop in `options.attributes`. Encode arrays and objects as strict JSON in HTML attributes.

```html
<profile-card roles='["maintainer"]' account='{"id":"user-1"}'></profile-card>
```

Listen for `acl:error`, enable `strictProps` while testing, and confirm the serialized manifest uses supported type
names.

### A script does not run

Sanitization removes scripts and `executeScripts` defaults off. Prefer application modules. Trusted template scripts
require reviewing both settings and CSP. See [security](security.md).

### Requests repeat or remain stale

Check the request identity and compare the strategy, TTL, revision, and namespace.

```js
console.log(AlpineComponentLoader.getDataCacheInfo());
console.log(await AlpineComponentLoader.getTemplateCacheInfo());
```

Identity includes method, headers, body, parser, and explicit key. Clear the affected cache. Reload to replace in-flight
work.

### Hydration fetches the template

Shadow and opt-in Light DOM SSR hydrate with matching revisions. Mismatches use client rendering. See [SSR](ssr.md).

### Persistence does not restore

Check for `ACL_PERSISTENCE_FAILED`, verify the key and positive `persistVersion`, and supply a migration for older
envelopes. Failed reads or migrations pause saves. [Retry the read](data.md#save-and-recover-a-record) after correcting
the cause and verify the expected fields without logging stored data.

### Forwarded events are missing or duplicated

Check `events.forward` names and bubbling. Composed events need no forwarding. Duplicate application listeners can cause
repeated delivery.

### Offline assets are missing

Check `acl-precache-manifest.json`, shell/application `--asset` inputs, runtime graph expansion, and deployed base
URLs/scope. See [offline support](offline.md).

### A dynamic component does not appear

The `is` target must be a valid, already registered tag. Listen for `acl:error` on `<acl-dynamic>` and inspect
`detail.targetTag` and `detail.error`.

For upgrade-specific behavior see [MIGRATION.md](../MIGRATION.md).

### Bounded templates and initialization

For slow or missing templates, check the error code, HTTP status, body size, and timing before raising limits. Retry
with a valid response and confirm that the host emits `loaded`.

`templateTimeout` defaults to `10000` ms and covers fetch/body consumption (`0` disables). `templateMaxBytes` defaults
to `1048576` and checks declared, streamed, and cached bytes (`Infinity` disables). Errors are `ACL_TEMPLATE_TIMEOUT`,
`ACL_TEMPLATE_TOO_LARGE`, `ACL_TEMPLATE_HTTP_ERROR`, `ACL_TEMPLATE_FETCH_FAILED`, or cancellation `ACL_LOAD_CANCELED`.

`loadTemplate(source, settings, { signal })`, prefetch APIs, and adaptive `prefetch` accept signals. Cancellation
releases one subscriber. Final-owner release aborts shared work. Disposal releases revalidation. `prefetchConcurrency`
defaults to four speculative downloads. Calls can lower it, and foreground work promotes queued requests.

`hydrationScheduler` defaults off, using direct rendering/Alpine paths. Enable `{ budgetMs: 8, maxTasksPerTurn: 4 }` for
cooperative turns. Priority is eager/interaction/reload, then visible/media, then idle. Individual operations/hooks can
exceed the budget. Readiness follows completion.

[Generated defaults](generated-option-defaults.md), validation, and declarations share descriptors. Builds embed
defaults/checks in existing modules with no extra option request.

## Module selection and preloads

`generateModulePreloads()` from `/project` resolves `{ urls, html }` from a manifest, `entryUrl`, explicit
`tags`/`groups`, and optional `ACLRuntimeCapability` features. Graph expansion preserves version/base and
readable/minified family for index/core entries. Legacy `acl-instance` stays on public entries only. Manifest lazy
loading, visible hydration, and polling pauses infer `environment`. Select it explicitly for imperative use.
Environmental activation retries failed imports and invalidates late setup on teardown.

Selectors include `hydration`, `triggers`, `styles`, `slots`, and `scripts`. Manifests infer triggers from
loading/hydration, styles from shadow/shared sheets, and scripts from `executeScripts`. Select content-dependent
transformations and imperative/SSR behavior explicitly.

Core shares root's default context and synchronous validation. Its asynchronous startup skips discovery. Explicit
registration/observation loads on demand. Later root startup enables discovery. Core exports the default loader and
`ACLLoadError`. Root retains factory exports.
