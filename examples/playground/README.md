# Playground

Edit an Alpine dashboard and compare live updates with a fresh preview. The workbench has inline declarative controls
and runs the Northstar sample in an iframe.

**Run only trusted code.** The preview shares the page's origin. The iframe isolates layout and styles but gives
JavaScript access to the same origin as the workbench.

## Run the Playground

After [repository setup](../README.md#run-an-example), run these commands from the repository root.

```bash
npm run build
npm run example:playground
```

Open <http://127.0.0.1:4173/>. The redirect retains `/examples/playground/`, matching the GitHub Pages artifact.

Change a CSS color and choose **Run preview**. The preview should update without losing the selected theme. Change the
page HTML to compare a full restart.

The dashboard demonstrates nested components, typed props, collections, slots, Shadow DOM, stores, events, theming, and
observability.

## Editable sources

Edits run after a short delay. Choose **Run preview** or press `Ctrl+Enter` or `Command+Enter` to run immediately.

| Editor     | What to change                                              | What happens                                                                        |
| ---------- | ----------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Page HTML  | Hosts, attributes, and supplied slots                       | Recreates the iframe document, custom-element registry, Alpine stores, and scanner. |
| Components | Root and nested templates                                   | Patches the template and reloads affected instances while preserving state.         |
| CSS        | Layout and theme tokens                                     | Replaces the preview stylesheet.                                                    |
| JavaScript | Stores, hot reload actions, configuration, and registration | Disposes the previous module and updates the running Alpine app.                    |

Page HTML takes priority. HMR requires stable component identities/contracts. Adding/removing templates or changing
their attributes keeps the last good preview and requests a full Page HTML run.

JavaScript receives `Alpine`, `AlpineComponentLoader`, `createLoader`, and `playgroundHot`. Use `playgroundHot.signal`
for listeners and `playgroundHot.dispose(callback)` for sync/async cleanup, which runs in reverse order before the next
execution.

`demo-theme-toggle` binds to the `theme` store. Full boots reset to light mode. Incremental updates preserve stores,
local state, focus, selection, and scroll.

## Accessibility auditing

**Audit accessibility** scans both documents with ACL rules. Separate summaries track findings, errors, and stale
results. Each document has a keyboard-accessible scanner modal.

Audits are manual. Successful updates mark results stale. One scanner failure leaves the other document's result intact.

Also test keyboard/screen-reader use, contrast, zoom/reflow, reduced motion, localization, and usability with disabled
people.

## Drafts and execution

**Show diagnostics** displays 50 console entries, update mode, and redacted metrics. Drafts use `acl-playground:v5`. V4
drafts remain untouched. **Reset sample** confirms before restoring a fresh light-mode preview.

## Static staging

[Staging](../README.md#static-deployment-artifacts) rebuilds and replaces `_site/` on success. `npm run staging`
includes all four static examples and a catalog. Use `npm run staging -- playground` for Playground alone. Staging links
responsive skeletons and direct minified ACL imports. The workbench and previews load the same pinned Alpine version
from the CDN.

```html
<script defer src="https://cdn.jsdelivr.net/npm/alpinejs@3.17.6/dist/cdn.min.js"></script>
```

The artifact does not contain a local Alpine package, so a fresh visit requires network access to jsDelivr.

## Startup entry and fallback APIs

Root discovers workbench templates. `createLoader()` isolates previews. Core shares the default context and is not a
substitute for isolation. See [entry selection](../../docs/core.md).

Each iframe needs its own polyfill bootstrap before Alpine/application imports. The workbench bootstrap does not
initialize previews. See [polyfill usage](../../docs/polyfills.md).

## Capability samples and preview bootstrap

**Load selected sample** replaces all four sources after confirmation. Samples cover core, transformations, scheduling,
and isolated loaders. **Reset sample** restores Northstar.

**Await polyfills inside preview** gates each iframe and is saved with its entry choice. Diagnostics show shared
implementation URLs and isolated loader state. Runtime experiments use disposable documents.
