# AlpineComponentLoader

AlpineComponentLoader (ACL) turns HTML templates into reusable custom elements for Alpine.js. Define a tag once, then
use it anywhere on the page. Templates can live in JavaScript, in the document, or in separate HTML files. Add typed
props, slots, data fetching, or server rendering as you need them.

## Quick start

Use a modern browser with native JavaScript modules, ES2022, Custom Elements, and
[import maps](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/script/type/importmap) for this
example. You need access to jsDelivr. No package install, build step, or configuration file is required.

1. Save the following page as `index.html` in a directory served by your web server.
2. Open it over HTTP or HTTPS.
3. Click **Count 0**. The button should change to **Count 1**.

```html
<!doctype html>
<html lang="en">
    <head>
        <meta charset="utf-8">
        <title>ACL counter</title>
        <script defer src="https://cdn.jsdelivr.net/npm/alpinejs@3.17.6/dist/cdn.min.js"></script>
        <script type="importmap">
            {
                "imports": {
                    "alpine-component-loader": "https://cdn.jsdelivr.net/gh/LouisT/alpine-component-loader@v1.3.0/dist/index.min.js"
                }
            }
        </script>
        <script type="module">
            import AlpineComponentLoader from 'alpine-component-loader';

            await AlpineComponentLoader.define('click-counter', {
                template: `<button type="button" x-data="{ count: 0 }" @click="count++">
                    Count <span x-text="count"></span>
                </button>`,
            });
            await AlpineComponentLoader.start();
        </script>
    </head>
    <body>
        <click-counter></click-counter>
    </body>
</html>
```

The Alpine CDN script starts Alpine. ACL registers `click-counter` when you call `start()`. Add another
`<click-counter></click-counter>` to try a second counter with independent state. Always close custom element tags.

If you already have an Alpine app, keep its single Alpine instance. ACL supports Alpine.js `>=3.14 <4`. The package
targets Chrome and Edge 100+, Firefox 100+, and Safari 15.4+. When using bare module names, check import map support
separately or use direct URLs.

## Recommended setup: jsDelivr CDN

Put the import map before the first application module. The quick start needs just one mapping. For additional entries,
copy the mappings you use into the same map. The following example tracks `@latest` for experimentation. Mapping an
entry only defines a URL. The browser downloads it on import.

```html
<script type="importmap">
    {
        "imports": {
            "alpine-component-loader": "https://cdn.jsdelivr.net/gh/LouisT/alpine-component-loader@latest/dist/index.min.js",
            "alpine-component-loader/core": "https://cdn.jsdelivr.net/gh/LouisT/alpine-component-loader@latest/dist/core.min.js",
            "alpine-component-loader/auto": "https://cdn.jsdelivr.net/gh/LouisT/alpine-component-loader@latest/dist/auto.min.js",
            "alpine-component-loader/dev": "https://cdn.jsdelivr.net/gh/LouisT/alpine-component-loader@latest/dist/dev.min.js",
            "alpine-component-loader/debugger": "https://cdn.jsdelivr.net/gh/LouisT/alpine-component-loader@latest/dist/debugger.min.js",
            "alpine-component-loader/a11y": "https://cdn.jsdelivr.net/gh/LouisT/alpine-component-loader@latest/dist/a11y.min.js",
            "alpine-component-loader/a11y-scanner": "https://cdn.jsdelivr.net/gh/LouisT/alpine-component-loader@latest/dist/a11y-scanner.min.js",
            "alpine-component-loader/offline": "https://cdn.jsdelivr.net/gh/LouisT/alpine-component-loader@latest/dist/offline.min.js",
            "alpine-component-loader/observability-exporters": "https://cdn.jsdelivr.net/gh/LouisT/alpine-component-loader@latest/dist/observability-exporters.min.js",
            "alpine-component-loader/polyfills": "https://cdn.jsdelivr.net/gh/LouisT/alpine-component-loader@latest/dist/polyfills.min.js",
            "alpine-component-loader/testing": "https://cdn.jsdelivr.net/gh/LouisT/alpine-component-loader@latest/dist/testing.min.js"
        }
    }
</script>
```

For production, replace `RELEASE_TAG` with a release tag or commit containing the entries you use. Check that your
release includes `/core` and `/polyfills` before using this map.

```html
<script type="importmap">
    {
        "imports": {
            "alpine-component-loader": "https://cdn.jsdelivr.net/gh/LouisT/alpine-component-loader@RELEASE_TAG/dist/index.min.js",
            "alpine-component-loader/core": "https://cdn.jsdelivr.net/gh/LouisT/alpine-component-loader@RELEASE_TAG/dist/core.min.js",
            "alpine-component-loader/polyfills": "https://cdn.jsdelivr.net/gh/LouisT/alpine-component-loader@RELEASE_TAG/dist/polyfills.min.js"
        }
    }
</script>
```

For a static host, publish the **complete** `dist/` directory. ACL loads features on demand relative to its entry URL.
Keep ACL external to application bundles and use one family throughout, either readable `.js` or prebuilt `.min.js`.
Missing minified dependencies do not fall back to readable files.

### Choose a startup method

| Entry                                          | When to use it                                                                                                                                                                                               |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `alpine-component-loader`                      | Call `start()` to register definitions, scan existing `template[x-acl]` and `template[acl-component]` declarations, and discover built-ins as they appear. Call `observeTemplates()` for later declarations. |
| [`alpine-component-loader/core`](docs/core.md) | Call `start()` for explicit registrations only. Register built-ins such as `acl-boundary` yourself. Root and core share the default loader. A later root `start()` enables discovery.                        |
| `alpine-component-loader/auto`                 | Import in a browser to schedule startup and observe templates by default. Set `window.AlpineComponentLoaderConfig` before import to change `autoStart` or `observeTemplates`.                                |

`define()` returns a promise for the constructor. You can queue definitions before `start()`, which waits for them.
Registration and rendering finish at different times. Listen for
[`loaded` or `acl:error`](docs/lifecycle.md#compatibility-and-acl-events) on the host to track an individual component.

For optional Web Components fallbacks, [bootstrap `/polyfills`](docs/polyfills.md) before dynamically importing Alpine
and the app. Native modules and ES2022 are still required. Use the root entry for
[isolated loaders](docs/api.md#isolated-loader-instances) and the IndexedDB adapter factory.

## Package and CLI installation

Install from GitHub in your project directory for the CLI, Node.js server rendering, or package integration. ACL tooling
requires Node.js 22+ and npm needs Git for this install. Pin the dependency to a tag or commit for reproducible builds.

```bash
npm install github:LouisT/alpine-component-loader#v1.3.0 alpinejs@3
npx alpine-component-loader --help
```

Check that help lists `serve` and `create`. Install ACL first so bare `npx alpine-component-loader` does not fall back
to the npm registry. To try the CLI without adding a project dependency, use
`npx --package=github:LouisT/alpine-component-loader -- alpine-component-loader --help`.

### Start a new app

From the directory where you installed the CLI, choose one starter and use a new destination directory.

**[Vanilla](starters/vanilla/README.md)** uses an import map and a manifest. Open the URL printed by the server and look
for the greeting.

```bash
npx alpine-component-loader create my-app
npx alpine-component-loader serve my-app
```

**[Vite](starters/vite/README.md)** includes routes and build tooling. Use Node.js 22.12+ for the starter's Vite
version.

```bash
npx alpine-component-loader create my-vite-app --template vite
cd my-vite-app
npm install
npm run dev
```

### Optional dependencies

The default install includes `parse5` for template inspection, manifest generation, inline-template hot reload, and
server rendering, plus `@swc/core` for on-demand minification and distribution builds. To omit optional packages, use
`npm install --omit=optional github:LouisT/alpine-component-loader alpinejs@3` instead. The runtime, basic CLI commands,
and prebuilt JavaScript serving still work.
[Features that need an omitted tool](docs/manifests-and-cli.md#optional-tooling-in-lean-installations) report
`ACL_OPTIONAL_DEPENDENCY_MISSING` with installation guidance.

## Common examples

### Load a template from a URL

With the quick start's import map and Alpine script, replace the counter module with the following code. Use the
`profile-card` host in the body and serve the template at `/components/profile-card.html`.

```js
import AlpineComponentLoader from 'alpine-component-loader';

AlpineComponentLoader.config({ basePath: '/components/' });
// start() drains this pending pre-start definition.
AlpineComponentLoader.define('profile-card', 'profile-card.html', {
    shadow: true,
    attributes: {
        name: { type: String, required: true },
        count: { type: Number, default: 0 },
    },
});
await AlpineComponentLoader.start();
```

```html
<profile-card name="Ada" count="3">
    <button slot="action">Follow</button>
</profile-card>
```

In `/components/profile-card.html`, read the props through `$props` and provide a slot for the button.

```html
<article x-data>
    <h2 x-text="$props.name"></h2>
    <slot name="action"></slot>
</article>
```

The card should show **Ada** and a **Follow** button. For a page-local alternative,
[use a template selector or declare the component in HTML](docs/components.md#template-sources-and-registration). Inline
sources use the same sanitizer and Trusted Types handling without a template fetch or persistent template cache.

### Fetch data and emit an event

Use this definition with `<account-card code="42"></account-card>` and the corresponding template. Supply your own
account endpoint returning JSON with a `name` field.

```js
import AlpineComponentLoader from 'alpine-component-loader';

await AlpineComponentLoader.define('account-card', '/components/account-card.html', {
    attributes: { code: { type: String, required: true } },
    data: {
        src: '/api/accounts/:code',
        keys: ({ props }) => ({ code: props.code }),
        target: 'account',
        cacheStrategy: 'network-first',
        retries: 2,
    },
});
await AlpineComponentLoader.start();
```

```html
<article>
    <p x-show="$props.$loading" role="status">Loading…</p>
    <h2 x-text="$props.account?.name"></h2>
    <button @click="$props.$emit('account-select', { id: $props.code })">Select</button>
</article>
```

See [data and caching](docs/data.md) for request options and [events](docs/lifecycle.md#emit-and-forward-events) for
listeners.

## Integrated project workflow

When several components share configuration, [generate a manifest](docs/manifests-and-cli.md#quick-start), then load it
before startup.

```js
import AlpineComponentLoader from 'alpine-component-loader';

await AlpineComponentLoader.registerManifestFrom('/acl-manifest.json');
await AlpineComponentLoader.start();
```

Relative sources resolve from the fetched manifest. For larger projects, share
[`acl.config.mjs`](docs/manifests-and-cli.md#shared-project-configuration) across commands and Vite. The
[Vite starter](starters/vite/README.md) shows how to generate route files, register a route, and copy modules into
production builds. The [development server](docs/manifests-and-cli.md#development-server-and-command-discovery) supports
targeted hot module replacement (HMR).

## Troubleshooting

| Symptom                                      | Check                                                                                                                                                               |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The custom tag stays empty                   | Look for import errors. Make sure the map precedes the module and the host tag matches the definition. Check `customElements.get('click-counter')` after `start()`. |
| The button appears but the count stays blank | Confirm that the Alpine script loaded and `window.Alpine` exists. Check the console for expression or [Content Security Policy errors](docs/security.md).           |
| A template or runtime module returns 404     | Inspect the request URL. Check `basePath` for templates and deploy the full matching `dist/` tree for modules. Reload and confirm the request succeeds.             |

See [API troubleshooting](docs/api.md#troubleshooting) for hydration, persistence, cache, and event problems.

## Features

The [example catalog](examples/README.md) lists runnable demos. Choose a guide by task.

| Task                         | Guides                                                                                                                                                                     |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Define and render components | [Components, props, slots, styles](docs/components.md) · [Skeletons](docs/skeletons.md) · [Lifecycle, forms, boundaries, and cleanup](docs/lifecycle.md)                   |
| Load and retain data         | [Fetching, polling, and persistence](docs/data.md) · [Adaptive prefetch](docs/prefetch.md) · [Offline support](docs/offline.md)                                            |
| Deliver an app               | [Core startup](docs/core.md) · [Polyfills](docs/polyfills.md) · [Server-side rendering and hydration](docs/ssr.md) · [Manifests, CLI, and Vite](docs/manifests-and-cli.md) |
| Verify and monitor           | [Testing](docs/testing.md) · [Accessibility audits and debugging](docs/accessibility-and-debugging.md) · [Observability and exporters](docs/observability.md)              |

## Documentation

These guides cover ACL 1.x. Check the [API reference](docs/api.md),
[option defaults](docs/generated-option-defaults.md),
[schema versions](docs/manifests-and-cli.md#format-and-schema-versions), and [migration notes](MIGRATION.md) when
upgrading. Review [template security](docs/security.md) before loading external content. Follow the
[security policy](SECURITY.md) to report vulnerabilities privately.

## Verification

### Develop from a checkout

Use Node.js 22.12 or later for repository development. The pinned Vite build requires that minimum on Node 22. The
published ACL tools still support Node.js 22.0 and later. From the repository root, `nvm use` selects the Node 22 line
if you use nvm.

```bash
npm ci
npm run build
npm run check:docs
npm run check:format:md
```

The build regenerates declarations, both module families, and example assets. Run
`node ./bin/alpine-component-loader.mjs --help` or `npx --package=. -- alpine-component-loader --help` from the
checkout. To test a neighboring checkout in another project, run
`npm install --save-dev file:../alpine-component-loader` there and check `npx alpine-component-loader --help`.

Run `npm run validate` for the full validation sequence, including builds, coverage, browser tests, the Vite matrix,
benchmarks, security checks, and package checks. It installs browser binaries and needs network access. For a focused
run, use `npm run test:unit` or `npm run test:cross-browser` after building. To install browsers separately, use
`npm run playwright:install -- chromium firefox webkit`. Run `npm run security:static` for static checks or
`npm run check:reproducible` to compare two builds.

### Maintain source formatting and version pins

Prettier formats JavaScript, HTML/SSR templates, CSS, and Markdown. Markdown prose wraps at 120 columns. Format
everything with the first command or choose one of the language-specific commands.

```bash
npm run format
npm run format:js
npm run format:html
npm run format:css
npm run format:md
```

`npm run check:format` checks all four formats. `check:format:js`, `:html`, `:css`, and `:md` check them separately. CI
and `validate` enforce these rules. `.prettierignore` excludes generated files, dependencies, and staging output.

When formatting changes a template with a pinned `templateRevision`, refresh its manifest with the CLI's
[`manifest --update`](docs/manifests-and-cli.md#generated-fields-and-authored-fields) command.

Repository builds use the exact `devDependencies.alpinejs-pinned` pin in `package.json`. Update it, run `npm install`,
then `npm run build` to refresh CDN URLs, examples, starters, and offline workers. Staging, capture, and benchmarks use
the same alias.

### Release tags and CI

On a push to `main`, the [CI workflow](.github/workflows/ci.yml) checks whether the `version` in `package.json` changed.
After validation passes, a version change runs `npm run stage` and packages the
[static examples](examples/README.md#static-deployment-artifacts). CI verifies the ZIP, pushes an annotated `v<version>`
tag, and publishes a GitHub Release with `acl-site-v<version>.zip` attached. An existing tag must point at the tested
commit. Reruns keep completed uploads.

Extract the ZIP into your site's document root. It contains `index.html`, `styles.css`, `dist/`, and `examples/` at the
top level. The workflow does not deploy to a web host or publish to npm.

For an exceptional, locally validated direct push to `main`, GitHub's `[skip actions]` commit marker skips push
workflows, including tagging and release publication.

```bash
git commit -m "chore: update repository metadata [skip actions]"
git push origin main
```

Avoid this marker on pull-request HEAD commits because skipped required checks may block merging. See
[GitHub's workflow-skipping reference](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/skip-workflow-runs).

## License

[MIT](LICENSE)
