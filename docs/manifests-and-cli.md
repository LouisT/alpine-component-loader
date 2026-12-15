# Manifests, generated contracts, and CLI tooling

A component manifest is a JSON catalog of tags, template URLs, dependencies, and component options. Generate it once for
browser registration, server-side rendering (SSR), offline generation, prefetch, and editor tooling.
[Other manifests](#which-feature-uses-which-manifest) have separate consumers.

Use Node.js 22+ and [install the CLI](../README.md#package-and-cli-installation) in your project. Run commands from that
project root. For a built repository checkout, substitute `node ./bin/alpine-component-loader.mjs` for
`npx alpine-component-loader`. Multi-line commands use POSIX shell syntax.

For an existing app, start with [manifest generation](#quick-start). For a larger project,
[share configuration](#shared-project-configuration), [split routes](#route-shards-and-watch-mode), or
[integrate Vite](#vite-integration). See the [CLI option reference](#cli-option-reference) for flags and defaults.

## Starter projects

Choose one starter and a new destination. `create` copies files without installing dependencies. Existing files require
`--force` to replace.

```bash
npx alpine-component-loader create my-components
npx alpine-component-loader create my-vite-app --template vite
```

The [vanilla starter](../starters/vanilla/README.md) demonstrates URL manifests. The
[Vite starter](../starters/vite/README.md) adds route shards, routing, HMR, contracts, forms, boundaries, metrics, and
accessibility policies. The [playground](../examples/playground/README.md) demonstrates isolated loaders. Contributors
can stage selected examples with `npm run stage -- <example...>`. See [example staging](../examples/README.md) for
shared modules, captured skeletons, and atomic output.

## Quick start

Start with one HTML file per component. Each adjacent `.acl.json` file, called a sidecar, is optional. Keep `parse5`
installed for template inspection.

```text
components/
├── avatar-image.html
├── avatar-image.acl.json
├── profile-card.html
└── profile-card.acl.json
```

Generate a new manifest and validate it. For an existing file,
[review the update rules](#generated-fields-and-authored-fields) first.

```bash
npx alpine-component-loader manifest components --out acl-manifest.json
npx alpine-component-loader validate acl-manifest.json
```

`manifest` recursively discovers `.html`/`.htm` files. Basenames become tags (`profile-card.html` → `<profile-card>`),
which must be valid, unique custom-element names. Adjacent `<tag>.acl.json` sidecars declare dependencies, groups,
options, and metadata.

Check `acl-manifest.json` for both tags, relative source paths, and generated SHA-256 revisions. If `profile-card.html`
contains `<avatar-image>`, the output resembles this example. Keep the full generated digests in the actual file.

```json
{
    "version": 1,
    "components": {
        "avatar-image": {
            "source": "components/avatar-image.html",
            "dependencies": [],
            "options": {
                "templateRevision": "sha256-..."
            }
        },
        "profile-card": {
            "source": "components/profile-card.html",
            "dependencies": ["avatar-image"],
            "options": {
                "templateRevision": "sha256-..."
            }
        }
    },
    "groups": {}
}
```

For a preview without writing, choose one command. The second returns a structured result that includes diagnostics.

```bash
npx alpine-component-loader manifest components --out acl-manifest.json --dry-run
npx alpine-component-loader manifest components --out acl-manifest.json --dry-run --json
```

## Generated fields and authored fields

ACL infers the following fields from component files.

- `.html` and `.htm` files are discovered recursively in stable path order.
- The basename becomes the lower-case component tag.
- `source` is relative to the output manifest directory.
- A dependency is inferred structurally with parse5 when a template contains another known component tag, including
  nested templates and multiline or unusually quoted markup.
- `options.templateRevision` is a `sha256-` digest of the template contents.
- Known nested component hosts, named/default `<slot>` elements, static stylesheet links, and static external script
  sources are structurally discoverable.
- Sidecar `groups` populate manifest group membership.

Safe inference writes structurally certain dependencies, slots, and external assets. It never enables scripts. `$props`,
literal `$dispatch`/`$emit` names, and data attributes are diagnostics only. Choose `--infer safe` (default), `report`
(diagnostics without inferred metadata), or `off`. Shadow behavior, prop/event schemas, data authorization,
loading/fallback templates, and descriptions require sidecars. Authored fields take precedence.

### Update an existing manifest

Use `--update` to refresh generated sources and revisions while preserving other authored fields. Sidecar dependencies,
options, metadata, and groups are authoritative. ACL warns about missing components and keeps their entries by default.

```bash
npx alpine-component-loader manifest components --out acl-manifest.json --update
```

**`--prune` removes entries for missing templates.** Preview the changes before removing them. `--force` without
`--update` permits replacement of the entire manifest.

```bash
npx alpine-component-loader manifest components --out acl-manifest.json --update --prune --dry-run
```

If the removals are intended, repeat the command without `--dry-run` and run
`npx alpine-component-loader validate acl-manifest.json`.

`init` creates a template and version-one sidecar. Generate editor schemas with `schema --kind component`, `manifest`,
or `offline`.

## Complete component manifest

Entries accept a source string or a definition. Choose a definition object when you need options, dependencies, or
metadata.

```json
{
    "$schema": "./acl-manifest.schema.json",
    "version": 1,
    "basePath": "./",
    "components": {
        "avatar-image": "components/avatar-image.html",
        "profile-card": {
            "source": "components/profile-card.html",
            "dependencies": ["avatar-image"],
            "options": {
                "shadow": true,
                "templateRevision": "sha256-REPLACE_WITH_GENERATED_VALUE",
                "attributes": {
                    "name": {
                        "type": "String",
                        "required": true
                    },
                    "count": {
                        "type": "Number",
                        "default": 0
                    },
                    "status": {
                        "type": "String",
                        "options": ["active", "away"]
                    }
                },
                "data": {
                    "src": "/api/profile",
                    "target": "$data",
                    "cacheStrategy": "network-first"
                }
            },
            "metadata": {
                "description": "A profile summary that can be rendered on the server.",
                "events": {
                    "profile-follow": {
                        "description": "Emitted when the follow button is activated.",
                        "detail": {
                            "type": "object",
                            "properties": {
                                "id": { "type": "string" }
                            },
                            "required": ["id"]
                        }
                    }
                },
                "slots": {
                    "default": { "description": "Profile summary text." },
                    "avatar": { "description": "Avatar content or image." },
                    "actions": { "description": "Profile action controls." }
                }
            }
        }
    },
    "groups": {
        "profile": ["profile-card"],
        "critical": ["profile-card"]
    }
}
```

`basePath` prefixes relative sources across browser, SSR, and offline tools. Absolute sources and remote URLs are
unchanged. Dependencies must name components in the same manifest, with no duplicates, self-references, or cycles.
Registration orders dependencies first.

`options.attributes` defines runtime props and types. Metadata describes tooling contracts without changing rendering.
Event-detail schemas support JSON-safe primitives, objects, arrays, `properties`, `items`, required keys, enums, and
nullability.

## Scaffold a component

Use `init` for a tag you have not already created. It writes a template and sidecar. With `--manifest` it adds the tag
to a new or existing manifest.

```bash
npx alpine-component-loader init profile-card \
  --dir components \
  --manifest acl-manifest.json \
  --shadow
```

`--shadow` adds `options.shadow: true` to the sidecar and manifest entry. `init` computes the initial template revision.
Add prop definitions and metadata to the sidecar and refresh the revision with `manifest --update` after editing the
template. `--dry-run` previews source. `--force` permits replacing files and duplicate manifest entries.

## Register a manifest in the browser

With [Alpine and the root entry](../README.md#quick-start) available, register the manifest before startup. For a
manifest served at `/acl-manifest.json`, use the URL loader to resolve sources relative to the final response URL.

```js
import AlpineComponentLoader from 'alpine-component-loader';

const result = await AlpineComponentLoader.registerManifestFrom('/acl-manifest.json');
await AlpineComponentLoader.start();
console.log(result.registered);
```

Check that the expected tags appear. If you manage the fetch yourself, pass a parsed object to `registerManifest()`.
This alternative assumes the `critical` group from the complete example and a page at the site root.

```js
import AlpineComponentLoader from 'alpine-component-loader';

const response = await fetch('/acl-manifest.json');
if (!response.ok) throw new Error(`Manifest request failed: ${response.status}`);

const manifest = await response.json();
const result = await AlpineComponentLoader.registerManifest(manifest, {
    prefetch: ['critical'],
    concurrency: 2,
});

console.log(result.registered);
console.log(result.prefetched);
await AlpineComponentLoader.start();
```

`prefetch: true` selects all registered components. An array selects groups/tags. Results settle independently,
including failures.

To customize URL loading, use the following options. For a route-based application, register only the matching shard
instead.

```js
const controller = new AbortController();

await AlpineComponentLoader.registerManifestFrom('/acl-manifest.json', {
    signal: controller.signal,
    cache: 'no-cache',
    timeout: 5000,
    maxBytes: 512 * 1024,
});
// Alternative for a route-based application
// await AlpineComponentLoader.registerRouteManifest('account/settings', '/routes/acl-routes.json');
```

URL loading defaults to a 10-second timeout and 1 MiB limit. Set `integrity` to the expected Subresource Integrity value
when needed. Calls with the same URL and integrity reuse a registration per loader, including the first call's options.
Failures allow a retry. For the complete option and error tables, see [manifest APIs](api.md#component-manifests).

## Shared project configuration

Export a configuration object from `acl.config.mjs` with `defineConfig()`. This example assumes a separate `public/` web
root containing component files, an app shell, and application JavaScript. Substitute your own tags, routes, groups, and
policy files. Omit unused sections.

```js
import { defineConfig } from 'alpine-component-loader/project';

export default defineConfig({
    root: '.',
    components: {
        directory: './public/components',
        manifest: './public/acl-manifest.json',
        inference: 'safe',
    },
    routes: {
        manifest: './public/acl-manifest.json',
        outDir: './public/routes',
        entries: [
            { key: 'home', path: '/', components: ['home-page'] },
            { key: 'account', path: '/account', groups: ['account'] },
        ],
    },
    contracts: {
        types: './generated/acl-components.d.ts',
        customElements: './generated/custom-elements.json',
    },
    offline: {
        manifest: './public/acl-manifest.json',
        outDir: './public',
        groups: ['critical'],
        assets: ['index.html', 'app.js'],
        baseUrl: '/my-app/',
        namespace: 'my-app',
        config: './acl-offline.json',
    },
    watch: { tasks: ['manifest', 'types', 'routes'], debounce: 100, pollInterval: 5000 },
    audit: {
        routes: ['/'],
        root: './public',
        baseline: './.acl/a11y-baseline.json',
        suppressions: './.acl/a11y-suppressions.json',
    },
    vite: {
        moduleDelivery: 'copy',
        routeDirectory: 'acl-routes',
    },
});
```

### Resolution and precedence

- The CLI looks for `acl.config.mjs` in the invocation directory. Use `--config` for another project file. For
  `offline`, use `--project-config` for project settings and `--config` for the worker policy. `preload` requires its
  own manifest and entry URL.
- Unknown top-level and section keys fail validation. Configured directories, manifests, contracts, and policy paths
  resolve from the configuration file. CLI file arguments generally resolve from the invocation directory. Offline asset
  paths resolve from the component manifest directory.
- Explicit CLI options take precedence over the settings that command reads. Vite plugin options override `vite`
  settings in the project file, which override plugin defaults. The CLI and Vite use separate option sets.

### Settings used by individual commands

The shared configuration supports more settings than each standalone command reads.

| Command              | Settings read from project configuration                                                                                                |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `manifest`           | Component directory, manifest output, and inference mode. Pass `--update` and `--prune` explicitly for a standalone run.                |
| `init`               | Component directory and manifest. If a manifest is configured, the command can update it even without `--manifest`.                     |
| `routes`             | Manifest, output directory, target, entries, root, timeout, and browser. `--route` replaces configured entries with routes to discover. |
| `types` and `schema` | Component manifest for types and the relevant output paths in `contracts`.                                                              |
| `skeleton`           | Target, root, output directory, and timeout. Pass other capture options on the command line.                                            |
| `audit`              | Routes, root, format, report path, timeout, baseline, and suppressions. Use `--no-axe` or `--update-baseline` explicitly when needed.   |
| `offline`            | Manifest, output directory, and runtime selection. Pass groups, assets, base URL, namespace, policy, and minification flags explicitly. |
| `watch`              | Task selection, debounce, and polling interval. Watch tasks also use their respective configuration sections.                           |

For `init` and `manifest`, the CLI replaces the default `components/` directory with the configured directory even if
you explicitly specify that same default path. Check the planned output with `--dry-run --json` before writing.

Group project settings under these top-level keys.

| Field        | Purpose                                                                                         |
| ------------ | ----------------------------------------------------------------------------------------------- |
| `root`       | Shared project root. Relative paths below resolve from the config file.                         |
| `components` | Component directory, manifest output, inference, update, and prune policy.                      |
| `routes`     | Source manifest, route output, discovery target/browser, timeout, and entries.                  |
| `contracts`  | Type declarations, Custom Elements Manifest, and manifest/component/offline schema outputs.     |
| `offline`    | Manifest, selected groups/assets, browser base, namespace, policy, and JavaScript minification. |
| `watch`      | Task selection, debounce, and safety-scan interval.                                             |
| `audit`      | Routes, report format/output, browser, baseline, and suppressions.                              |
| `vite`       | Module delivery and route-copy behavior shared with the plugin.                                 |
| `skeleton`   | Capture target/routes, filters, viewports, output mode, and overwrite policy.                   |

`loadProjectConfig({ configFile, invocationDirectory, optional, overrides })` returns resolved `config`, `configFile`,
and `configDirectory`. Most apps use `defineConfig()` and CLI discovery.

## Route shards and watch mode

A route shard is a self-contained v1 component manifest for one route. Provide a source manifest and output directory
through the configuration above or `--manifest` and `--out-dir`. The first command uses authored entries. The second
crawls a rendered route instead and requires [Playwright and Chromium](#browser-prerequisites). **`--force` allows
existing files to be replaced.**

```bash
npx alpine-component-loader routes --config acl.config.mjs --force
npx alpine-component-loader routes --manifest acl-manifest.json --out-dir routes --route /account --target ./index.html --dry-run
```

Route roots expand through dependencies. `discover: true` also crawls the rendered document and open Shadow Roots with
Playwright, warning about unknown components. Shard names include a stable route key and content hash. The index records
URLs, SHA-256 revisions, and ordered components.

Configure each route with the fields below.

| Field        | Contract                                                                 |
| ------------ | ------------------------------------------------------------------------ |
| `key`        | Stable exact lookup key.                                                 |
| `id`         | Alias used when `key` is omitted.                                        |
| `path`       | Navigation path and final fallback key, required for discovery.          |
| `components` | Authored component roots.                                                |
| `groups`     | Authored manifest groups.                                                |
| `discover`   | Whether Playwright should add components observed on the rendered route. |

At least one of `key`, `id`, or `path` must be non-empty.

You can load each shard independently as a version-one component manifest.

```json
{
    "version": 1,
    "basePath": "..",
    "components": {
        "account-nav": "components/account-nav.html",
        "account-shell": {
            "source": "components/account-shell.html",
            "dependencies": ["account-nav"]
        }
    },
    "groups": {
        "account": ["account-shell", "account-nav"]
    }
}
```

The index links each stable route key to a shard named by content hash.

```json
{
    "version": 1,
    "routes": {
        "account/settings": {
            "manifest": "./acl-route-account-settings-e3b0c442.json",
            "revision": "sha256-…",
            "components": ["account-nav", "account-shell"]
        }
    }
}
```

Shard URLs resolve against the route-index URL. Use `baseUrl` to override an in-memory index’s base.

### Choose watch tasks

Run one command at a time. Watch mode stays active until stopped. Save a template and check for a completion message for
each selected task.

```bash
npx alpine-component-loader watch
npx alpine-component-loader watch --task manifest --task types
npx alpine-component-loader watch --include-expensive
npx alpine-component-loader watch --poll-interval 0
```

Watch uses a recursive native watcher when available, otherwise per-directory watchers. Regeneration is debounced and
serialized. Failures preserve valid artifacts, replacements are atomic, and termination closes watchers. Safety scans
default to 5,000 ms. `--poll-interval` overrides `watch.pollInterval`, and `0` disables scans. Explicit `--task` values
replace `watch.tasks`. Otherwise ACL uses `watch.tasks` or infers tasks from configured outputs. `--include-expensive`
allows an inferred route crawl. It does not add tasks to an explicit list. Select `skeleton` and `audit` explicitly with
`--task` or `watch.tasks`.

| Task                | Typical dependency                                          | Default watch eligibility                       |
| ------------------- | ----------------------------------------------------------- | ----------------------------------------------- |
| `manifest`          | Component templates and sidecars                            | Filesystem-only                                 |
| `types`, `schema`   | Current component manifest                                  | Filesystem-only                                 |
| `routes`            | Current manifest, plus Playwright only for `discover: true` | Authored routes are cheap. Crawling is explicit |
| `offline`           | Current manifest and offline policy                         | Filesystem-only                                 |
| `skeleton`, `audit` | Running browser and rendered routes                         | Explicit selection                              |

## Vite integration

In a Vite project with the ACL package installed, enable the plugin in `vite.config.js`. See the
[Vite starter](../starters/vite/README.md) for a complete bootstrap and non-root deployment.

```js
import { defineConfig } from 'vite';
import { alpineComponentLoader } from 'alpine-component-loader/vite';

export default defineConfig({
    base: '/my-app/',
    plugins: [alpineComponentLoader()],
});
```

Load just the shard for the current route.

```js
import AlpineComponentLoader from 'alpine-component-loader';
import { registerRoute, routeIndexUrl } from 'virtual:alpine-component-loader/routes';

const start = async () => {
    console.debug('ACL route index', routeIndexUrl);
    await registerRoute('account');
    await AlpineComponentLoader.start();
};

start();
```

The Vite plugin runs manifest, contract, and route generators, externalizes ACL, serves readable native ESM in
development, injects import maps, and sends targeted HMR. Production modules are copied to
`assets/alpine-component-loader/<version>/`. For managed delivery, set
`{ moduleDelivery: 'external', moduleBase: 'https://cdn.example/acl/' }`.

| Plugin option     | Default                                            | Contract                                                                                          |
| ----------------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `configFile`      | discovered `acl.config.mjs`                        | Explicit project configuration path.                                                              |
| `moduleDelivery`  | `copy`                                             | `copy` package modules into the build or use an application-owned `external` base.                |
| `moduleDirectory` | `assets/alpine-component-loader/<package-version>` | Build-relative destination for copied modules.                                                    |
| `moduleBase`      | none                                               | Required URL base when `moduleDelivery: "external"`.                                              |
| `routeDirectory`  | `acl-routes`                                       | Build-relative route index/shard destination.                                                     |
| `preload`         | disabled                                           | Configure hints with `entry`, `tags`, `groups`, and `features`. A component manifest is required. |
| `generate`        | `true`                                             | Run configured manifest, contract, and route generation before serving/building.                  |

## Format and schema versions

Package and document versions are independent. `AlpineComponentLoader.version` reports the installed package version.

| Artifact or standard                                            | Version                  | Ownership and compatibility                                                               |
| --------------------------------------------------------------- | ------------------------ | ----------------------------------------------------------------------------------------- |
| Component manifest and route shard                              | `1`                      | ACL-owned, accepted by browser registration, SSR, contracts, routes, and offline tooling. |
| Component `.acl.json` sidecar                                   | `1`                      | ACL-owned authoring metadata.                                                             |
| Route index and skeleton manifest                               | `1`                      | ACL-owned runtime inputs.                                                                 |
| Offline policy and generated precache manifest                  | `1`                      | ACL-owned generator/worker inputs.                                                        |
| Accessibility baseline/report and observability beacon envelope | `1`                      | ACL-owned tooling payloads.                                                               |
| Diagnostic snapshot `schemaVersion`                             | `1`                      | ACL-owned debugger/support payload.                                                       |
| Generated JSON Schemas                                          | ACL document version `1` | The schemas themselves declare the external JSON Schema Draft 2020-12 dialect.            |
| Custom Elements Manifest `schemaVersion`                        | `2.1.0`                  | External Custom Elements Manifest standard. Do not reset it to the ACL schema version.    |
| SARIF report and `$schema`                                      | `2.1.0`                  | External SARIF standard, required by SARIF consumers.                                     |

`persistVersion` tracks application migrations. Package versions, JSON Schema Draft 2020-12, and external `2.1.0`
formats do not change ACL’s version-one manifest format.

## Which feature uses which manifest?

| Feature                          | Input                                       | Generated output or consumer                                               |
| -------------------------------- | ------------------------------------------- | -------------------------------------------------------------------------- |
| Browser registration             | Component manifest                          | `registerManifest()` defines components and groups                         |
| Route-aware registration         | Route index plus independent v1 shards      | Exact keys register one dependency-expanded shard                          |
| Dependency and adaptive prefetch | Component manifest                          | `dependencies` and `groups` select template graphs                         |
| Static SSR and hydration         | Enriched component manifest                 | `createSSRRenderer()` reads sources, props, Shadow settings, and revisions |
| Offline support                  | Component manifest plus explicit app assets | `acl-precache-manifest.json` and `acl-sw.js`                               |
| TypeScript/editor contracts      | Enriched component manifest                 | `acl-components.d.ts` and `custom-elements.json`                           |
| Manifest validation              | Generated JSON Schema                       | `acl-manifest.schema.json` for editors and validators                      |
| Skeleton loading UI              | Rendered pages                              | `acl-skeletons.generated.js` and reservation CSS                           |

`custom-elements.json` is editor output. The precache manifest belongs to the service worker. Neither goes to
`registerManifest()`. Skeleton manifests use `registerSkeletonManifest()`.

## Validate manifests and directories

Generate the version-one JSON Schema, then set `$schema` in the manifest to its location.

```bash
npx alpine-component-loader schema --out acl-manifest.schema.json
npx alpine-component-loader validate acl-manifest.json
```

Validation shares runtime normalization and checks local sources. For a directory, ACL checks `acl-manifest.json` if
present. Otherwise it checks discoverable templates.

```bash
npx alpine-component-loader validate components
```

Validation reports diagnostics, exits unsuccessfully on errors, and does not rewrite files.

## Generate TypeScript and editor contracts

Use the enriched manifest to generate type declarations and a Custom Elements Manifest.

```bash
npx alpine-component-loader types acl-manifest.json \
  --out generated/acl-components.d.ts \
  --custom-elements-out generated/custom-elements.json
```

Declarations augment `HTMLElementTagNameMap` with typed props, properties, and event listeners. Custom Elements Manifest
output describes components, properties, attributes, events, and slots for editors.

Manifest prop types are `String`, `Number`, `Boolean`, `Array`, or `Object`. Functions such as validators and coercers
require JavaScript definitions.

`--dry-run` validates without writing. Add `--json` for structured content. `--force` replaces outputs. Default
filenames are `acl-components.d.ts`, `custom-elements.json`, and `acl-manifest.schema.json` in the current directory.

## Generate offline artifacts

This example assumes the `critical` group, shell assets beside the manifest, and a worker policy at `acl-offline.json`.
The command expands dependencies and **replaces existing outputs** in `public/`. Add `--dry-run --json` to preview.

```bash
npx alpine-component-loader offline acl-manifest.json \
  --group critical \
  --asset index.html \
  --asset app.js \
  --asset styles.css \
  --config acl-offline.json \
  --base-url /app \
  --out-dir public \
  --namespace app \
  --force
```

Output is `acl-precache-manifest.json` and `acl-sw.js`. Selected definitions provide templates, external assets, loading
templates, and fallbacks. Add shell files and browser modules with repeatable `--asset`. See
[offline setup](offline.md).

`--minify-js` gives explicit local JavaScript assets virtual `.min.js` URLs and hashes the minified bytes. Existing
minified files, remote URLs, and discovered component assets are unchanged. The command does not write minified files.
Your build or server must serve them. The packaged development server supports these virtual responses.

## Generate a skeleton manifest

ACL measures the rendered layout of a local page or remote URL at mobile and desktop sizes.

```bash
npx alpine-component-loader skeleton ./index.html \
  --mode manifest \
  --out-dir skeletons
```

`--mode manifest` writes `acl-skeletons.generated.js` and `.css`. `--mode both` also writes `acl-skeletons.css`.
Register the generated module before startup. The following example assumes a bundler that can import CSS. For plain
HTML, link the reservation stylesheet in the page head.

```js
import AlpineComponentLoader from 'alpine-component-loader';
import skeletons from './skeletons/acl-skeletons.generated.js';
import './skeletons/acl-skeletons.generated.css';

await AlpineComponentLoader.registerSkeletonManifest(skeletons);
await AlpineComponentLoader.start();
```

Repeat `--route` for pages. Use `--include`/`--exclude` for tags. Replacing non-generated files requires `--force`.

See [Skeleton loading UI](skeletons.md) for the complete capture and integration workflow.

## CLI option reference

Run `npx alpine-component-loader --help` for command syntax and options. Value options accept `--name value` or
`--name=value`. The table shows defaults without project configuration.

| Command             | Option                                                 | Default and behavior                                                           |
| ------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------ |
| `create`            | positional directory                                   | Required starter destination.                                                  |
| `create`            | `--template <name>`                                    | `vanilla`. Also accepts `vite`.                                                |
| `serve`             | positional directory or HTML file                      | Invocation directory and `index.html`.                                         |
| `serve`             | `--root <directory>`                                   | Invocation directory as the base for static files and a positional target.     |
| `serve`             | `--host <host>`                                        | `127.0.0.1`.                                                                   |
| `serve`             | `--port <port>`                                        | `4173`. Valid ports range from 0 through 65535.                                |
| `skeleton`          | positional URL, directory, or HTML file                | Required capture target.                                                       |
| `skeleton`          | `--root <directory>`                                   | Invocation directory for local target resolution.                              |
| `skeleton`          | `--route <path>`                                       | Repeatable route. Otherwise ACL captures the resolved entry route.             |
| `skeleton`          | `--out-dir <directory>`                                | `skeletons` below the resolved local root.                                     |
| `skeleton`          | `--mode <mode>`                                        | `css`. Also accepts `manifest` or `both`.                                      |
| `skeleton`          | `--include <tags>` / `--exclude <tags>`                | Comma-separated tag filters. Repeatable values are deduplicated.               |
| `skeleton`          | `--timeout <ms>`                                       | `15000`. Set a positive navigation/readiness timeout.                          |
| `skeleton`          | `--mobile <width>x<height>`                            | `390x844`.                                                                     |
| `skeleton`          | `--desktop <width>x<height>`                           | `1440x900`.                                                                    |
| `skeleton`          | `--breakpoint <px>`                                    | `768`. Positive mobile media-query boundary.                                   |
| `skeleton`          | `--allow-partial`                                      | Write successful captures when another route/viewport fails.                   |
| `skeleton`          | `--force`                                              | Permit replacement of output not carrying the generated-file header.           |
| `audit`             | positional route or URL                                | Required unless a repeatable `--route` is provided.                            |
| `audit`             | `--root <directory>`                                   | Invocation directory containing `index.html` for local routes.                 |
| `audit`             | `--route <path-or-url>`                                | Add another route to the crawl.                                                |
| `audit`             | `--format <format>`                                    | `console`. Also accepts `json`, `junit`, or `sarif`.                           |
| `audit`             | `--out <file>`                                         | Write the selected report while retaining structured results.                  |
| `audit`             | `--no-axe`                                             | Run only ACL's dependency-free scanner rules.                                  |
| `audit`             | `--timeout <ms>`                                       | `15000`. Positive navigation deadline.                                         |
| `audit`             | `--baseline <file>`                                    | Compare stable finding fingerprints with a v1 baseline.                        |
| `audit`             | `--suppressions <file>`                                | Apply exact, reasoned, expiring suppressions.                                  |
| `audit`             | `--update-baseline`                                    | Atomically replace the baseline with current unsuppressed findings.            |
| `init`              | positional tag                                         | Required valid custom-element tag.                                             |
| `init`              | `--dir <directory>`                                    | `components`.                                                                  |
| `init`              | `--manifest <file>`                                    | Optionally create/update one v1 manifest entry.                                |
| `init`              | `--shadow`                                             | Add `options.shadow: true` to that manifest entry.                             |
| `manifest`          | positional directory                                   | `components`.                                                                  |
| `manifest`          | `--out <file>`                                         | `acl-manifest.json`.                                                           |
| `manifest`          | `--update`                                             | Refresh generated fields and merge sidecar-owned fields safely.                |
| `manifest`          | `--prune`                                              | With `--update`, remove manifest components missing from disk.                 |
| `manifest`          | `--infer <mode>`                                       | `safe`. Also accepts `report` or `off`.                                        |
| `routes`            | `--manifest <file>`                                    | Source v1 component manifest.                                                  |
| `routes`            | `--route <path>`                                       | Repeatable route crawl. Configured routes are used otherwise.                  |
| `routes`            | `--target <url-or-file>`                               | Application target for browser discovery.                                      |
| `routes`            | `--out-dir <directory>`                                | Route shard and index destination.                                             |
| `routes`            | `--timeout <ms>`                                       | `15000`. Positive browser navigation timeout.                                  |
| `preload`           | positional manifest and `--entry-url <url>`            | Required manifest and deployed index or core entry URL.                        |
| `preload`           | `--tag <name>` / `--group <name>` / `--feature <name>` | Repeat to select roots and features.                                           |
| `preload`           | `--out <file>`                                         | Write hints to a file in addition to standard output.                          |
| `watch`             | `--task <name>`                                        | Repeatable configured generator task.                                          |
| `watch`             | `--include-expensive`                                  | Include configured browser-backed tasks.                                       |
| `watch`             | `--debounce <ms>`                                      | `100`. Set a non-negative change debounce.                                     |
| `watch`             | `--poll-interval <ms>`                                 | `5000`. Non-negative safety scan interval. `0` disables scans.                 |
| `validate`          | positional manifest/directory                          | Current directory (read-only).                                                 |
| `offline`           | positional manifest                                    | Required v1 component manifest.                                                |
| `offline`           | `--group <name>`                                       | Repeatable graph root. Omit to include all components.                         |
| `offline`           | `--asset <path-or-url>`                                | Repeatable additional shell/static asset.                                      |
| `offline`           | `--runtime-entry <url>`                                | Expand the index or core entry and feature graph.                              |
| `offline`           | `--runtime-feature <name>`                             | Repeat with `--runtime-entry` for imperative capabilities.                     |
| `offline`           | `--minify-js`                                          | Publish explicit local JavaScript assets as minified URLs.                     |
| `offline`           | `--out-dir <directory>`                                | `offline`.                                                                     |
| `offline`           | `--base-url <path>`                                    | `/` as the browser URL base for local assets.                                  |
| `offline`           | `--namespace <name>`                                   | `default` as the cache namespace.                                              |
| `offline`           | `--config <file>`                                      | Optional version-one activation, navigation, and bounded runtime-route policy. |
| `offline`           | `--project-config <file>`                              | Explicit shared ACL project configuration.                                     |
| `types`             | positional manifest                                    | Required enriched component manifest.                                          |
| `types`             | `--out <file>`                                         | `acl-components.d.ts`.                                                         |
| `types`             | `--custom-elements-out <file>`                         | `custom-elements.json`.                                                        |
| `schema`            | `--kind <kind>`                                        | `manifest`. Also accepts `component` or `offline`.                             |
| `schema`            | `--out <file>`                                         | Kind-specific schema filename. Omit the positional manifest.                   |
| Writing commands    | `--dry-run`                                            | Validate and print planned output without writing.                             |
| Structured commands | `--json`                                               | Emit machine-readable results.                                                 |
| Writing commands    | `--force`                                              | Permit replacement according to the command's safety rules.                    |
| Project commands    | `--config <file>`                                      | Explicit shared project configuration. Flags retain highest precedence.        |
| Every command       | `-h` / `--help`                                        | Print command help without starting servers, browsers, or generators.          |

`create`, `init`, `manifest`, `routes`, `preload`, `offline`, `types`, and `schema` support `--dry-run`, `--force`, and
`--json`. `validate` supports `--json` and never rewrites files. Audits use `--format json` and can write a report or
replace a baseline. Skeleton capture has separate `--force` and `--allow-partial` controls.

### Browser prerequisites

For skeletons, route discovery, and audits, install Playwright in the project and install Chromium. Audits also use
`@axe-core/playwright` unless you pass `--no-axe`.

```bash
npm install --save-dev playwright
npx playwright install chromium
```

### Optional tooling in lean installations

Default installs include optional `parse5` and `@swc/core`. With `--omit=optional`, help, imports, starter creation,
schemas, and readable serving still work without loading either tool.

| Requested feature                                                                | Tool required in a lean install |
| -------------------------------------------------------------------------------- | ------------------------------- |
| Component inspection, `manifest`, project validation, and inline-template HMR    | `parse5`                        |
| `alpine-component-loader/ssr`                                                    | `parse5`                        |
| Generated `.min.js` server responses or explicitly minified generated JavaScript | `@swc/core`                     |

Missing tools report `ACL_OPTIONAL_DEPENDENCY_MISSING`, the feature/dependency, and its install command. Readable
serving works without SWC.

## Development server and command discovery

During development you can serve either a directory or a specific HTML file.

```bash
npx alpine-component-loader --help
npx alpine-component-loader serve ./public --host 127.0.0.1 --port 4173
```

Open <http://127.0.0.1:4173/> and confirm that the entry page loads. Stop the server with Ctrl+C. The server supports
local development. Production hosting, routing, bundling, and worker delivery belong to the application.

An injected EventSource client receives template-specific HMR and reloads for other file changes. See
[manual HMR and state preservation](lifecycle.md#development-server-and-targeted-hmr).

The server serves existing `.min.js` files unchanged. For missing ones with a matching `.js` source, it generates and
caches a response in memory until the source changes. This includes `/__acl_hmr/modules/`. Map ACL to
`/__acl_hmr/modules/index.min.js` to use the minified family for both app and HMR imports.

For feature-specific workflows, continue to [Static SSR and hydration](ssr.md), [Offline behavior](offline.md),
[Adaptive prefetch](prefetch.md), and [Components, props, slots, and rendering](components.md).

## Explicit module preloads and offline runtime expansion

The `preload` command requires a component manifest and `--entry-url`. Use the deployed URL of `index.js`, `core.js`,
`index.min.js`, or `core.min.js`. This example generates hints for the `critical` group. Insert the generated links in
the page head.

```sh
npx alpine-component-loader preload acl-manifest.json \
  --entry-url /dist/index.min.js \
  --group critical --feature scheduler \
  --out acl-preloads.html
```

Repeat `--tag`, `--group`, and `--feature`. `--json` returns `{ urls, html }`. `--out`, `--dry-run`, and `--force`
control output. Without tags/groups, only the runtime and explicit features are hinted. Invalid selections reject
generation. Each eager dependency gets one explicit hint. See
[modulepreload behavior](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/rel/modulepreload).

Vite `>=5 <9` supports opt-in `preload`, for example
`{ tags: ['initial-card'], groups: ['initial'], features: ['scheduler'] }`. HTML hints use the configured manifest and
import-map delivery base. Integration checks cover pinned Vite 5-8 and development, including Rolldown production
builds. See [Vite migration](https://vite.dev/guide/migration).

Offline accepts `runtime: { entryUrl, features }`, or `--runtime-entry` and repeatable `--runtime-feature`. The shared
graph expands selected components and capabilities. Declare imperative features such as `dynamic`, `debugger`, or
`offline`. Manifest lazy loading, visible hydration, and environmentally paused polling infer `environment`.
Attribute/API activation needs `--feature environment` or `--runtime-feature environment`. Authored assets, remote
policies, and revisions still apply.

Use `core.min.js` with `--entry-url`/`--runtime-entry` for explicit startup. Vite’s
`preload: { entry: 'core', groups: ['initial'] }` selects its `/core` mapping. The default is the root entry. Both
remain mapped.

`preload.entry` selects hints. App code must import `/core` to use [explicit startup](core.md). The `polyfills` selector
includes only the wrapper. Load upstream scripts and initialize polyfills separately. For offline fallback, self-host
vendor files, list them as assets, and pass their URLs to `loadPolyfills()`. See
[polyfill delivery](polyfills.md#self-hosted-delivery).

Selectors include `hydration`, `triggers`, `styles`, `slots`, and `scripts`. Preloads infer manifest options. Explicitly
select content-dependent styles/slots. Offline also inspects local component, loading, and fallback templates and
conservatively includes styles/slots for opaque remote templates. SSR and imperative features require explicit
selection. Shared implementation URLs are deduplicated.
