# Explicit startup with `/core`

Choose `alpine-component-loader/core` if your app knows which tags to register and when. Core exports the default loader
and `ACLLoadError`. It supports the same component options and asynchronous methods as the root loader. Import
`createLoader()` and `createIndexedDBPersistenceAdapter()` from the root entry when you need those factories.

| Entry                          | Startup                     | Declarative templates                                                  | Built-in elements                          |
| ------------------------------ | --------------------------- | ---------------------------------------------------------------------- | ------------------------------------------ |
| `alpine-component-loader`      | Call `start()`              | Scans existing declarations. Later templates need `observeTemplates()` | Discovers existing and later built-in tags |
| `alpine-component-loader/core` | Call `start()`              | Register or observe explicitly                                         | Register explicitly                        |
| `alpine-component-loader/auto` | Starts on import by default | Scans and observes by default                                          | Discovers existing and later built-in tags |

Calling `Loader.start()` on the core entry registers queued definitions without scanning the document or creating
discovery observers. Connected components still render and activate needed capabilities.

## Register from application code

This example uses the [Vite plugin](manifests-and-cli.md#vite-integration) and Alpine's module build. Use the
[CDN setup](#cdn-and-development-server-delivery) for a plain HTML page. For top-level `await` in a bundle, set
`build.target` to `'es2022'` or use the starter's async bootstrap pattern.

```js
import Alpine from 'alpinejs';
import Loader, { ACLLoadError } from 'alpine-component-loader/core';

globalThis.Alpine = Alpine;
Alpine.start(); // Start Alpine once per document.

Loader.define('hello-card', {
    template: '<p>Hello, <span x-text="$props.name"></span></p>',
    attributes: { name: { type: String, default: 'World' } },
});

try {
    await Loader.start();
} catch (error) {
    if (error instanceof ACLLoadError) console.error(error.code, error.phase);
    throw error;
}
```

Include this host in the page. It should display **Hello, Ada**.

```html
<hello-card name="Ada"></hello-card>
```

Await `define()` when you need its constructor. Otherwise, `start()` waits for queued definitions. Rendering or
hydration can finish later. To wait for a new host's content, attach listeners before inserting it. This example adds a
second greeting to an existing `<div id="cards"></div>`.

```js
const host = document.createElement('hello-card');
const ready = new Promise((resolve, reject) => {
    host.addEventListener('loaded', resolve, { once: true });
    host.addEventListener('acl:error', (event) => reject(event.detail.error), { once: true });
});
document.querySelector('#cards').append(host);
await ready;
```

As an alternative to calling `define()` for each tag, register a
[manifest](manifests-and-cli.md#register-a-manifest-in-the-browser) before startup. Component URLs passed through
`registerManifestFrom()` resolve relative to the final manifest URL.

```js
await Loader.registerManifestFrom('./acl-manifest.json');
await Loader.start();
```

## Register markup and built-ins explicitly

Register the built-ins you need before startup or before inserting their tags.

```js
await Loader.registerErrorBoundary(); // <acl-boundary>
await Loader.registerComponent(); // <acl-component>
await Loader.registerDynamicLoader(); // <acl-dynamic>
await Loader.start();
```

For `template[x-acl]` or `template[acl-component]` declarations, scan existing markup and watch later additions to an
existing `#plugin-area` element.

```js
await Loader.registerTemplates(document);
const stop = Loader.observeTemplates({ root: document.querySelector('#plugin-area') });
await Loader.start();

// When the application no longer accepts new definitions:
stop();
```

`observeTemplates()` owns an opt-in subscription. Selector sources such as `define('hello-card', '#hello-template')`
also work without discovery.

## CDN and development-server delivery

Put import maps before application modules. Keep all modules on the same pinned release and base URL. Choose either
readable or minified files throughout.

```html
<script defer src="https://cdn.jsdelivr.net/npm/alpinejs@3.17.6/dist/cdn.min.js"></script>
<script type="importmap">
    {
        "imports": {
            "alpine-component-loader": "/dist/index.min.js",
            "alpine-component-loader/core": "/dist/core.min.js",
            "alpine-component-loader/polyfills": "/dist/polyfills.min.js"
        }
    }
</script>
<script type="module" src="./app.js"></script>
```

This classic script starts Alpine globally, so omit the first snippet's Alpine import/start. For polyfills before Alpine
evaluation, use the [ESM bootstrap](polyfills.md).

`npm run build` emits both module families. Publish the complete `dist/` directory. CLI and Vite map `/core` and
`/polyfills` automatically. Import-map entries download only when imported.

The [vanilla](../starters/vanilla/README.md#startup-variants) and
[Vite](../starters/vite/README.md#startup-variants-and-preload-hints) starters demonstrate these variants.

## Shared default loader and optional polyfills

Root and core share configuration and registrations. A root `start()` after core startup enables discovery. Importing
root alone does not. `/auto` starts and observes on import. Root-entry `createLoader()` gives independent ownership and
disposal.

For the module-based Alpine setup, use the [ESM import map](polyfills.md#bootstrap-before-application-imports) or Vite.
Load optional polyfills before importing the app or registering elements.

```js
import loadPolyfills from 'alpine-component-loader/polyfills';

await loadPolyfills();
const { default: Alpine } = await import('alpinejs');
globalThis.Alpine = Alpine;
Alpine.start();
const { default: Loader } = await import('alpine-component-loader/core');
await Loader.registerManifestFrom('./acl-manifest.json');
await Loader.registerErrorBoundary();
await Loader.start();
```

Start Alpine before component initialization. The [polyfill guide](polyfills.md) covers import ordering,
`WebComponents.waitFor()`, and self-hosting.

## Preloads and offline assets

Use `preload.entry` to select which entry to hint. This leaves your application imports and startup sequence unchanged.

```js
alpineComponentLoader({
    preload: { entry: 'core', tags: ['hello-card'] },
});
```

The CLI accepts `--entry-url …/core.min.js` for preloads and `--runtime-entry …/core.min.js` for offline assets.
Explicit features include `boundary`, `declarative`, `dynamic`, `hydration`, and `polyfills`. Upstream polyfill scripts
remain separate assets. See
[runtime expansion](manifests-and-cli.md#explicit-module-preloads-and-offline-runtime-expansion).
