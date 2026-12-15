# Example catalog

Use the Feature Lab to explore an existing page or the Playground to edit one. For a new app,
[choose a starter](#integrated-starter-workflows).

## Run an example

Use Node.js 22.12+ and npm from the repository root. Run `npm ci` on a fresh checkout, then build once and start one of
the servers below. For example, to try the browser lab, run the following commands.

```bash
npm run build
npm run example:feature-lab
```

Open the URL printed by the server. Most examples use port 4173, so stop one server before starting another on that
port. The SSR lab defaults to 4175. The build embeds the shared controls from
[example-controls.css](../scripts/example-controls.css) in each example stylesheet.

| Example                                      | Run                               | What it demonstrates                                                                                                                      |
| -------------------------------------------- | --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| [Feature lab](feature-lab/README.md)         | `npm run example:feature-lab`     | Complete browser runtime, JavaScript inline definitions, `x-acl` discovery, manifests, persistence, observability, security, and tooling. |
| [SSR feature lab](feature-lab-ssr/README.md) | `npm run example:feature-lab:ssr` | Ordered streaming, bounded batches, abort, parsed-tree reuse, hydration, and sanitizer parity.                                            |
| [HMR](hmr/README.md)                         | `npm run example:hmr`             | Injected SSE client, state-preserving reloads, styles/slots/scripts, and cancellation during pending loads.                               |
| [Offline](offline/README.md)                 | `npm run example:offline`         | Generated root/core workers, offline reload, late capability activation, and self-hosted polyfill assets.                                 |
| [Accessibility](a11y/README.md)              | `npm run example:a11y`            | On-demand audits/scanner/debugger, focus and cleanup, headless baselines, and expiring suppressions.                                      |
| [Playground](playground/README.md)           | `npm run example:playground`      | Four-source editor with core, transformations, scheduled and isolated-loader projects, polyfill preview, and module diagnostics.          |

## Integrated starter workflows

After [installing the CLI](../README.md#package-and-cli-installation), choose one command below. In this checkout you
can replace `npx alpine-component-loader` with `node ./bin/alpine-component-loader.mjs`. The command copies files
without installing packages.

| Starter                                  | Create                                                      | Integrated path                                                                                                                                                                                             |
| ---------------------------------------- | ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Vanilla](../starters/vanilla/README.md) | `npx alpine-component-loader create my-app`                 | Shared `acl.config.mjs`, conservative manifest inference, URL-relative `registerManifestFrom()`, route generation, serialized watch tasks, and an authored error-boundary fallback.                         |
| [Vite](../starters/vite/README.md)       | `npx alpine-component-loader create my-app --template vite` | Generated component/route manifests, `virtual:alpine-component-loader/routes`, native dev delivery, targeted HMR, production module copying/import maps, `<acl-boundary>`, and a form-associated component. |

These files illustrate individual tasks.

- [Shared project config](../starters/vite/acl.config.mjs) for CLI and Vite.
- [Route registration](../starters/vite/src/router.js) with base-aware navigation.
- [Form mapping](../starters/vite/public/components/quantity-field.acl.json) in a JSON sidecar.
- [SSR rendering](feature-lab-ssr/server.mjs) with typed props, slots, and revision fallback.
- [Audit baseline](a11y/acl-a11y-baseline.json) and [suppressions](a11y/acl-a11y-suppressions.json).

## Choose a startup entry

| Example or starter             | Entry                                         | Reason                                                                                  |
| ------------------------------ | --------------------------------------------- | --------------------------------------------------------------------------------------- |
| Accessibility, SSR feature lab | `/core`                                       | Explicit component/manifest registration. Hydration and optional tools remain available |
| Feature lab, Playground        | Root                                          | Declarative discovery and root-only factories are part of the demos                     |
| HMR                            | `/auto`                                       | Automatic late-template observation is the feature being demonstrated                   |
| Offline                        | Root or `/core`                               | Matching generated worker for each entry                                                |
| Vanilla starter                | Root by default, with a `?entry=core` variant | Same manifest, with explicit boundary registration in core mode                         |
| Vite starter                   | Root by default. `?entry=core` variant        | Route registration and boundary ownership are already explicit                          |

Import maps include core and polyfills without activating them. See [core startup](../docs/core.md) for discovery and
readiness.

The [vanilla](../starters/vanilla/README.md#startup-variants) and
[Vite](../starters/vite/README.md#optional-web-components-polyfills) variants load optional polyfills before
Alpine/application imports. Native browsers skip upstream scripts. Native ESM/ES2022 is still required. See
[polyfill setup](../docs/polyfills.md) for CSP, self-hosting, and offline assets.

## Static deployment artifacts

A successful staging run replaces `_site/`. Keep any hand-authored files elsewhere. `npm run staging` (alias
`npm run stage`) builds Accessibility, Feature Lab, Offline, and Playground in `_site`. Both scripts rebuild first and
install or check Chromium for responsive skeleton capture. Choose a single command to select a subset.

```bash
npm run stage -- feature-lab
npm run stage -- a11y
npm run stage -- offline
npm run stage -- playground feature-lab
npm run stage -- a11y offline playground
```

Staged pages keep `/examples/<name>/index.html`, a canonical document base, and shared `/dist/*.min.js` imports. One
selection creates a root redirect. Multiple selections create an ordered catalog. Catalog CSS is embedded and also saved
as `_site/styles.css`.

Each page links its generated `skeletons/acl-skeletons.css` before scripts to reserve loading geometry. Staging leaves
source pages unchanged. Catalogs and redirects need no skeleton.

Names are deduplicated in command-line order. Invalid selectors or capture failures preserve the previous `_site`.
HMR/SSR require backends and cannot be staged. There is no `all` selector.

Staged pages use the Alpine pin from `alpinejs-pinned` in `package.json`, served through jsDelivr. First visits need
network access. The Offline worker caches it after installation and precaches the final page and skeleton CSS.

Serve `_site/` as the site root. Open `/` and check the redirect or follow a catalog link. Keep the shared `dist/` and
`examples/` directories together.

The [Playwright fixture example](../tests/testing-integrations.spec.js) demonstrates automatic cleanup. See
[testing utilities](../docs/testing.md) for runner contracts.

## Interactive capability experiments

Experiments open in fresh same-origin iframes and release loader resources when closed. The Feature Lab covers core
startup, polyfills, transformations, cancellation, limits, prefetch, scheduling, pooling, isolated loaders,
sanitization, and preload generation.

Other pages select relevant experiments. Polyfill variants use self-hosted scripts. Playground applies them only to
previews. SSR reports hydration and scheduling. Staging copies shared demos and upstream bundles. Offline precaches
matching root/core graphs for late capability activation.
