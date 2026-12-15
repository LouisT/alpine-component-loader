# ACL vanilla starter

Serve a greeting component from an HTML file with no application build. The page uses an import map for Alpine and ACL,
so the default setup needs access to jsDelivr.

## Run it

Run commands from the directory containing this README. Use Node.js 22+ with the ACL CLI installed here or in a parent
project. If you used a one-off CLI to create this starter, install ACL with
`npm install github:LouisT/alpine-component-loader` before using bare `npx` commands.

```bash
npx alpine-component-loader serve .
```

Open the URL printed by the server, normally <http://127.0.0.1:4173/>. Wait for **Greeting component ready**. If startup
fails, inspect the status and browser console, verify that the CDN modules and `acl-manifest.json` loaded, then choose
**Reload to retry startup**.

Edit [hello-card.html](components/hello-card.html) and its [sidecar](components/hello-card.acl.json), then
[update the manifest](#project-generation) to refresh the template revision.

`registerManifestFrom()` resolves sources from the final manifest URL with request guards. A discovered `<acl-boundary>`
supplies the authored fallback.

## Startup variants

`app.js` selects the entry before registering the manifest.

| URL                        | Behavior                                                                |
| -------------------------- | ----------------------------------------------------------------------- |
| `/`                        | The root entry discovers the authored `<acl-boundary>`                  |
| `/?entry=core`             | The app uses `/core` and registers `<acl-boundary>` explicitly          |
| `/?polyfills=1`            | Await optional Web Components polyfills, then import the root entry     |
| `/?entry=core&polyfills=1` | Await optional polyfills, then import `/core` and register the boundary |

Alpine ESM loads after any requested polyfills and starts once. Browsers with native support skip upstream downloads.
Plain variants skip the wrapper.

For an application that always uses `/core`, the startup code looks like this.

```js
import Alpine from 'alpinejs';
import Loader from 'alpine-component-loader/core';

globalThis.Alpine = Alpine;
Alpine.start();
await Loader.registerManifestFrom('./acl-manifest.json');
await Loader.registerErrorBoundary();
await Loader.start();
```

For fallbacks, await polyfills before dynamically importing the app. Core requires explicit built-in registration.
Startup completes registration. Wait for `loaded` to use the component.

Pin all map URLs to one release. Preload selection does not change imports. See
[core startup](https://github.com/LouisT/alpine-component-loader/blob/main/docs/core.md) and
[polyfill setup](https://github.com/LouisT/alpine-component-loader/blob/main/docs/polyfills.md).

For an unpublished checkout, map ACL to `/__acl_hmr/modules/` and use its CLI server. Keep `index.min.js`,
`core.min.js`, and `polyfills.min.js` together. Use static or CDN URLs in production.

## Project generation

[acl.config.mjs](acl.config.mjs) supplies the component, route, contract, and watch paths. Keep the default optional
dependencies for template inspection. Run `npx alpine-component-loader manifest --infer report --dry-run` to preview
inference. Sidecars own authored metadata. Safe inference adds certain dependencies, slots, and assets.

Run these steps in order. The manifest update refreshes sources and SHA-256 revisions. **`--force` permits replacing
existing route and type outputs.**

```bash
npx alpine-component-loader manifest --update
npx alpine-component-loader validate acl-manifest.json
npx alpine-component-loader routes --force
npx alpine-component-loader types acl-manifest.json --force
```

Check `acl-routes/` for the route index and `generated/` for editor contracts.

To regenerate artifacts as files change, start watch mode.

```bash
npx alpine-component-loader watch
```

This starter selects `manifest`, `types`, and `routes`. To run `audit` or `skeleton` in watch mode, configure the task
and add it to `watch.tasks` or list each desired task with `--task`.

Optionally, generate schemas for your editor.

```bash
npx alpine-component-loader schema --kind component --out acl-component.schema.json
npx alpine-component-loader schema --kind manifest --out acl-manifest.schema.json
```

For an optional headless accessibility and console-error check, install `playwright` and `@axe-core/playwright` as
development dependencies, run `npx playwright install chromium`, then `npx alpine-component-loader audit / --root .`.
Use `--no-axe` to omit the axe integration.

ACL infers environment dependencies declared in the manifest. For imperative use, add `--feature environment` to
`preload` or `--runtime-feature environment` to `offline`.

## Startup feedback and reproducible preload hints

The status separates registration from `loaded`, and failures reveal **Reload to retry startup**. Hint the greeting and
core boundary with the command below. It replaces `acl-preloads.html` if present. Substitute the actual deployed core
URL for `/dist/core.min.js`.

```bash
npx alpine-component-loader preload acl-manifest.json \
  --entry-url /dist/core.min.js --tag hello-card --feature boundary \
  --out acl-preloads.html --force
```

Use the deployed runtime URL family, replacing local URLs with pinned CDN URLs when needed. Hints do not select the
application entry.
