# ACL Vite starter

Build a two-route Alpine app with native ACL modules. The Vite plugin generates the component manifest and route files.
The router registers the components for the selected page. Templates remain separate HTML files.

## Run it

Use Node.js 22.12+ for this starter's Vite 8 dependency, npm, and Git for the GitHub dependency. From the directory
containing this README and `package.json`, run the following commands.

```bash
npm install
npm run dev
```

Open the URL printed by Vite. On **Home**, check that the route status says **Home dashboard ready** and try the
quantity field. Select **Account** and check for **Account dashboard ready**. The account route loads a group of
components including an inferred Shadow DOM dependency. Diagnostics show redacted records.

Template edits regenerate artifacts and trigger state-preserving HMR for affected hosts.

## Project layout

```text
.
├── .acl/
│   ├── a11y-baseline.json
│   └── a11y-suppressions.json
├── public/
│   └── components/
│       ├── account-dashboard.{html,acl.json}
│       ├── home-dashboard.{html,acl.json}
│       ├── profile-avatar.{html,acl.json}
│       └── quantity-field.{html,acl.json}
├── src/
│   ├── bootstrap.js
│   ├── bootstrap-polyfills.js
│   ├── main.js
│   ├── router.js
│   └── styles.css
├── acl.config.mjs
├── index.html
└── vite.config.js
```

These files appear after `npm run dev`, `npm run build`, or `npm run acl:generate`.

```text
generated/
├── acl-components.d.ts
└── custom-elements.json
public/
├── acl-manifest.json
└── acl-routes/
    ├── acl-route-account-<hash>.json
    ├── acl-route-home-<hash>.json
    └── acl-routes.json
```

## What the plugin does

[vite.config.js](vite.config.js) enables the plugin. This is the default configuration with optional environment
overrides omitted.

```js
import { defineConfig } from 'vite';
import { alpineComponentLoader } from 'alpine-component-loader/vite';

export default defineConfig({
    base: process.env.ACL_BASE || '/',
    plugins: [
        alpineComponentLoader({
            configFile: './acl.config.mjs',
        }),
    ],
});
```

### Development

- Loads and validates `acl.config.mjs`.
- Generates the component manifest, typed contracts, route shards, and route index.
- Excludes ACL from Vite dependency optimization.
- Serves ACL's readable native module tree.
- Injects the matching import map and virtual HMR client.
- Converts changed component-template files into targeted ACL reloads.
- Serves route artifacts through the development-only `/@acl-routes/` path.

### Production builds

- Keeps every `alpine-component-loader` entry external to the application bundle.
- Copies readable package modules to `assets/alpine-component-loader/<version>/`.
- Copies the route index and shards to `acl-routes/`.
- Injects import-map URLs using Vite's configured `base`.
- Preserves component templates from `public/components/` at stable public URLs.

## Exact route-shard registration

`src/router.js` imports the virtual route module. This call registers the Account route.

```js
import { registerRoute } from 'virtual:alpine-component-loader/routes';

await registerRoute('account');
```

`home` and `account` select exact, dependency-expanded shards. Component URLs resolve from the fetched shard/index.

In [acl.config.mjs](acl.config.mjs), select components by tag or group. This excerpt shows the route entries.

```js
const routes = {
    entries: [
        { key: 'home', path: '/', components: ['home-dashboard'] },
        { key: 'account', path: '/account', groups: ['account'] },
    ],
};
```

Safe inference finds nested `<quantity-field>` and `<profile-avatar>`. Sidecars own props, groups, forms, events, and
descriptions. `acl:infer` reports tentative contracts without writing them.

## Runtime examples

An explicitly registered `<acl-boundary>` catches descendant errors and exposes `retry()` through its fallback.

`quantity-field.acl.json` opts into the native form lifecycle with the following settings.

```json
{
    "options": {
        "form": {
            "value": "quantity",
            "state": "quantity",
            "disabled": "disabledState"
        }
    }
}
```

Reactive `quantity` joins `FormData` and reset/restoration, with hidden-input fallback when `ElementInternals` is
unavailable.

`main.js` keeps 100 observability records and displays six. `/observability-exporters` can send redacted records through
Beacon or caller-owned OpenTelemetry/Sentry clients.

## CLI workflows

The CLI and Vite read the same project configuration. Choose a script for the task at hand.

```bash
npm run acl:manifest   # safely update generated manifest fields
npm run acl:routes     # regenerate independent route shards and index
npm run acl:contracts  # generate TypeScript and Custom Elements metadata
npm run acl:generate   # run all three in dependency order
npm run acl:infer      # report conservative inference diagnostics
npm run acl:validate   # validate the generated component manifest
npm run acl:watch      # serialized filesystem-backed generation outside Vite
```

Explicit CLI flags or plugin options override project settings, which take precedence over defaults. Browser crawling,
skeletons, and audits are opt-in watch tasks.

### Check accessibility

The starter ships with an empty baseline and suppression list. The audit scripts build the app, then run ACL's built-in
checks with `--no-axe`. Install Playwright and Chromium for these optional checks.

```bash
npm install --save-dev playwright
npx playwright install chromium
npm run acl:audit
```

Review findings before running `npm run acl:audit:update`. That command rebuilds and replaces the baseline with
unsuppressed findings. Rerun `npm run acl:audit` to check for new findings, expired suppressions, or page errors.

## Production delivery and non-root bases

Build and preview the default deployment at the site root.

```bash
npm run build
npm run preview
```

Test a non-root deployment with the same base for build and preview. Environment assignments in this guide use POSIX
shell syntax.

```bash
ACL_BASE=/component-demo/ npm run build
ACL_BASE=/component-demo/ npm run preview
```

Navigation follows `import.meta.env.BASE_URL`. Production must serve `index.html` for client routes such as
`/component-demo/account`.

`vite.moduleDelivery: 'copy'` provides packaged modules. For application-managed delivery, set `ACL_MODULE_BASE` to your
external module directory at build time. The starter then passes the equivalent of the following options to the plugin.

```js
alpineComponentLoader({
    moduleDelivery: 'external',
    moduleBase: 'https://cdn.example.com/alpine-component-loader/1.3.0/',
});
```

Replace the example URL and pin the external module directory to the same ACL release used to generate the application.

## Startup variants and preload hints

Page links select root/core and optional polyfills through `bootstrap.js`, before Alpine/application imports. Startup
failures offer a retry. The status distinguishes registration from readiness.

Boundary and route registration are explicit, so core needs no discovery. Register later declarative/dynamic built-ins
explicitly. The virtual route helper shares the default context without starting root discovery. See
[core startup](https://github.com/LouisT/alpine-component-loader/blob/main/docs/core.md).

Choose one build to generate hints for the initial Home route, boundary, styles, and slots.

```bash
ACL_PRELOAD=core npm run build
# Or select the default entry:
ACL_PRELOAD=default npm run build
```

`preload.entry`, `tags`, and `features` select hints without changing application imports. Other routes prefetch on
hover or focus. Navigation cancels obsolete subscriptions. Select content-dependent features when the manifest cannot
infer them.

## Optional Web Components polyfills

`?entry=core&polyfills=1` or `bootstrap-polyfills.js` loads fallbacks before Alpine/application evaluation. Native
browsers skip upstream scripts. ESM and ES2022 are still required.

Self-host webcomponentsjs 2.8.1's loader, full bundle, and `bundles/` under `public/vendor/webcomponents/`. Point
`loadPolyfills()` at the local loader.

```js
await loadPolyfills({
    url: import.meta.env.BASE_URL + 'vendor/webcomponents/webcomponents-loader.js',
});
```

Preserve vendor filenames. The plugin copies only ACL. See
[self-hosting](https://github.com/LouisT/alpine-component-loader/blob/main/docs/polyfills.md#self-hosted-delivery) for
CSP and readiness options. `features: ['polyfills']` hints the wrapper without activating it.

For independent registries and test cleanup, use `createLoader()` and
[testing fixtures](https://github.com/LouisT/alpine-component-loader/blob/main/docs/testing.md).

The ACL plugin supports Vite 5–8. This starter selects Vite 8. ACL infers environment dependencies from the manifest.
For imperative use, add `features: ['environment']`. `hydrationScheduler` remains opt-in.

The compatibility matrix tests pinned Vite 5.0-8.0 and the development version with routing, non-root bases, and
copied/external production modules.
