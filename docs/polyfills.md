# Optional Web Components polyfills

Use `alpine-component-loader/polyfills` when a browser can run native ES modules and ES2022 but lacks Web Components
APIs. Importing the wrapper loads no upstream scripts. Calling `loadPolyfills()` checks the platform and downloads only
the required fallbacks. It works with both the root and core entries.

If Alpine is already running and needs no repairs itself, you can await `loadPolyfills()` before importing ACL and
calling `define()` and `start()`. Otherwise, bootstrap the entire app in the order below.

## Bootstrap before application imports

1. Make the package entries available through the ACL Vite plugin or the import map below.
2. Run `bootstrap.js` as the page's entry module. Import only the wrapper statically. Static imports evaluate before the
   bootstrap body, regardless of their position.
3. After `loadPolyfills()` resolves, dynamically import `app.js`. The example assumes your page has a
   [component manifest](manifests-and-cli.md#quick-start) and uses `<acl-boundary>`.

```js
// bootstrap.js
import loadPolyfills from 'alpine-component-loader/polyfills';

await loadPolyfills();
await import('./app.js');
```

```js
// app.js, with a package installation and the ACL Vite plugin
import Alpine from 'alpinejs';
import Loader from 'alpine-component-loader/core';

globalThis.Alpine = Alpine;
Alpine.start();
await Loader.registerManifestFrom('./acl-manifest.json');
await Loader.registerErrorBoundary(); // Required for this application's <acl-boundary>.
await Loader.start();
```

Bundled top-level await needs an ES2022 target. The Vite starter instead uses async bootstrap/start functions.

Root enables discovery. `/core` requires [explicit built-in registration](core.md). Load `/auto` only after the
bootstrap, since it starts on import. `start()` completes registration. `loaded` and hydration events mark component
readiness.

For a build-free page, place this import map ahead of the bootstrap module.

```html
<script type="importmap">
    {
        "imports": {
            "alpinejs": "https://cdn.jsdelivr.net/npm/alpinejs@3.17.6/dist/module.esm.min.js",
            "alpine-component-loader/core": "/dist/core.min.js",
            "alpine-component-loader/polyfills": "/dist/polyfills.min.js"
        }
    }
</script>
<script type="module" src="./bootstrap.js"></script>
```

This map supports the `app.js` above. Start Alpine once, without a second classic script. Use local `/dist/` files or
one pinned CDN release/base and module family. Import-map entries do not preload scripts.

To verify startup, inspect the Network panel and the component. On a browser with native support, expect the wrapper
without an upstream loader request. When a fallback is needed, confirm the loader or bundle succeeds and the component
emits `loaded`.

See the runnable [vanilla variant](../starters/vanilla/README.md#startup-variants) and
[Vite bootstrap](../starters/vite/README.md#optional-web-components-polyfills).

## Included fallbacks

The pinned `@webcomponents/webcomponentsjs@2.8.1` loader selects Custom Elements v1, templates, ShadyDOM, and ShadyCSS
as needed. Its full bundle supplies Promise, URL, Symbol, constructible Event/CustomEvent/MouseEvent, Object.assign, and
Array.from. ACL selects that bundle when helpers need repair. HTML Imports are excluded. See the
[upstream suite](https://github.com/webcomponents/polyfills/tree/master/packages/webcomponentsjs) and
[ShadyCSS](https://github.com/webcomponents/polyfills/tree/master/packages/shadycss).

ACL prepares sanitized Shadow DOM templates with ShadyCSS and applies styles after insertion. Light DOM scoping remains
independent. It bridges URL.searchParams to native URLSearchParams and completes Array.from, Promise.finally, and
Promise.allSettled support. ACL and Alpine still require native modules and ES2022 because these fallbacks do not
transpile either library. ACL needs no ES5 adapter. Upstream roadmap proposals are not included.

## API and options

`loadPolyfills(options?)` resolves without a value. `waitForWebComponents(callback?)` returns the callback's resolved
value or rejection. Both return promises. Invalid options or callbacks throw synchronously.

| `loadPolyfills()` option | Default                                             | Meaning                                                                                |
| ------------------------ | --------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `url`                    | Pinned jsDelivr `webcomponents-loader.js` for 2.8.1 | Non-empty classic-script URL. Use the standard filename to allow full-bundle selection |
| `timeout`                | `10000` ms                                          | Non-negative finite timeout. `0` disables it                                           |
| `nonce`                  | Unset                                               | Nonce on the injected top-level script                                                 |
| `trustedTypesPolicy`     | Unset                                               | Policy object with `createScriptURL()` for the script URL sink                         |

Import the types from `alpine-component-loader/polyfills`.

```ts
import type { ACLPolyfillOptions } from 'alpine-component-loader/polyfills';
```

## Self-hosted delivery

Self-host the upstream loader, full bundle, and `bundles/` directory together. Vite serves these as classic static
assets. Its ACL import map supplies only the wrapper entry.

From the Vite project root, copy the upstream files with a POSIX shell. These commands install the pinned package and
write files into `public/vendor/webcomponents/`. Keep the upstream license with redistributed files.

```sh
npm install @webcomponents/webcomponentsjs@2.8.1
mkdir -p public/vendor/webcomponents
cp node_modules/@webcomponents/webcomponentsjs/webcomponents-loader.js public/vendor/webcomponents/
cp node_modules/@webcomponents/webcomponentsjs/webcomponents-bundle.js public/vendor/webcomponents/
cp -R node_modules/@webcomponents/webcomponentsjs/bundles public/vendor/webcomponents/
cp node_modules/@webcomponents/webcomponentsjs/LICENSE.md public/vendor/webcomponents/
```

In Vite, use `url: import.meta.env.BASE_URL + 'vendor/webcomponents/webcomponents-loader.js'`. Keep the standard
filename so ACL can select the neighboring full bundle. The plugin does not copy upstream assets.

For a site served at the origin root, supply the URL as follows. Replace the example nonce with the one from your page's
Content Security Policy (CSP), or omit the option if unused.

```js
await loadPolyfills({
    url: '/vendor/webcomponents/webcomponents-loader.js',
    nonce: 'your-script-nonce',
    timeout: 10000,
});
```

`timeout` covers DOM parsing, downloads, and readiness. `0` disables it. The nonce applies to ACL's injected script. CSP
must also permit upstream bundle scripts and ShadyCSS styles. Under Trusted Types, provide
`trustedTypesPolicy.createScriptURL()` and allow the upstream `webcomponents-loader` policy. Injection waits for DOM
parsing to avoid `document.write`. Injection/policy errors are retryable.

Calls share one document bootstrap and reuse completed installations. Failures release timers/listeners and reject with
retryable `ACL_POLYFILL_LOAD_FAILED` or `ACL_POLYFILL_TIMEOUT` (phase `polyfills`). Server use rejects with
`ACL_ENVIRONMENT_UNAVAILABLE`.

## Troubleshoot startup

Handle failures before importing the app. For `ACL_POLYFILL_LOAD_FAILED`, check the requested URL, neighboring bundles,
CSP, and Trusted Types policy. For `ACL_POLYFILL_TIMEOUT`, check that the script finished loading and signaled
readiness. Correct the cause and call `loadPolyfills()` again. ACL discards failed promises. For
`ACL_ENVIRONMENT_UNAVAILABLE`, move the call to the browser.

## Existing asynchronous loaders

If an upstream loader is already present, return your registration or import work from the readiness callback.

```js
import { waitForWebComponents } from 'alpine-component-loader/polyfills';

await waitForWebComponents(async () => {
    const { default: Loader } = await import('alpine-component-loader');
    await Loader.define('hello-card', { template: '<p>Hello</p>' });
    await Loader.start();
});
```

The helper returns the full callback promise to `WebComponents.waitFor()` so definitions finish before batched upgrades.
Ready/native pages run immediately. Bundle-only pages use `WebComponentsReady`. Return import/definition promises, but
await element readiness after the callback settles to avoid blocking upgrades.

ACL startup and registration also wait for an active bootstrap. Disposal prevents late definitions for that loader while
document-level installation continues for other owners.

## Preload and offline delivery

Map CDN imports to `dist/polyfills.js` or `dist/polyfills.min.js`. `features: ['polyfills']` adds the wrapper to
preload/offline lists. It does not activate it or include upstream scripts.

For offline activation, self-host upstream files, pass their URL to `loadPolyfills()`, and precache the loader,
`webcomponents-bundle.js`, every selectable `bundles/` file, and application/bootstrap files. Preserve upstream
filenames. Graph generation neither fetches nor rewrites these assets. Authored CDN URLs follow the project's
remote-asset policy.
