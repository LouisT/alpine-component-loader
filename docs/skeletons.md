# Skeleton loading UI

A skeleton reserves space for a component before its content is ready. ACL measures the rendered page at mobile and
desktop sizes. It needs working components and realistic, non-sensitive fixture data. A component manifest alone cannot
supply the dimensions.

## Quick start

Use Node.js 22+ and the [installed ACL CLI](../README.md#package-and-cli-installation). Run the commands from a project
with `public/index.html` and its assets under `public/`. If the project does not already have Playwright and Chromium,
install them first.

```bash
npm install --save-dev playwright
npx playwright install chromium
```

To generate a standalone stylesheet, pass a local HTML file or application directory.

```bash
npx alpine-component-loader skeleton ./public \
  --out-dir ./public/skeletons
```

Load the stylesheet between your base styles and the loader script.

```html
<head>
    <link rel="stylesheet" href="/styles.css">
    <link rel="stylesheet" href="/skeletons/acl-skeletons.css">
    <script type="module" src="/app.js"></script>
</head>
```

CSS matches hosts before definition and while `aria-busy="true"`, stopping when ready. No registration is required.

Check the CLI summary for the captured tags and `public/skeletons/acl-skeletons.css`. Reload with network throttling and
confirm that the placeholder appears while the host is busy and disappears once ready. Check both viewport sizes.
Regenerate and publish skeletons when the layout changes.

## What capture does

Choose one of three capture targets.

- A directory, which ACL serves temporarily with its `index.html` as the entry page.
- An HTML file served from the local root. For root-relative assets, set `--root ./public` and use `index.html` as the
  target, or pass the directory as above.
- An `http:` or `https:` URL, which ACL captures directly.

The generator repeats these steps for each selected route.

1. Opens the page at the mobile and desktop viewports.
2. Disables animation, waits for fonts, scrolls the page, and activates lazy or deferred components.
3. Waits for at least one visible instance of each discovered ACL component type to reach the `ready` state.
4. Captures the first visible, non-zero-size instance of each tag at each viewport.
5. Writes the requested artifacts only after capture succeeds.

Masks/fragments contain anonymous rectangles, excluding text, form values, URLs, IDs, events, and DOM structure.
Dimensions reflect fixture data. Use realistic, non-sensitive states.

The first capturable instance of each tag wins per viewport. Later variants produce warnings. Use separate tags or
targeted fixture pages for different layouts.

## Choose an output mode

| Mode            | Generated files                                                | Use it when                                                                                 |
| --------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `css` (default) | `acl-skeletons.css`                                            | You want a placeholder before loader JavaScript runs and the simplest integration.          |
| `manifest`      | `acl-skeletons.generated.js` and `acl-skeletons.generated.css` | You want ACL to mount generated loading markup through its normal loading-UI lifecycle.     |
| `both`          | All three files                                                | You want to evaluate or publish both delivery choices. Integrate only one choice on a page. |

### Standalone CSS mode

```bash
npx alpine-component-loader skeleton ./public --mode css
```

Link `acl-skeletons.css` in the head. It reserves host dimensions, hides unfinished children, and paints responsive SVG
masks. Reduced-motion preferences disable shimmer.

Use CSS custom properties to adjust the colors.

```css
:root {
    --acl-skeleton-base: #dbe3ec;
    --acl-skeleton-highlight: rgba(255, 255, 255, 0.7);
}
```

### Manifest mode

```bash
npx alpine-component-loader skeleton ./public \
  --mode manifest \
  --out-dir ./public/skeletons
```

In an app with CSS imports, load the reservation stylesheet and register the generated manifest before starting ACL. For
native browser modules, replace the CSS import with
`<link rel="stylesheet" href="/skeletons/acl-skeletons.generated.css">` in the page head.

```js
import AlpineComponentLoader from 'alpine-component-loader';
import skeletons from './skeletons/acl-skeletons.generated.js';
import './skeletons/acl-skeletons.generated.css';

await AlpineComponentLoader.registerSkeletonManifest(skeletons);
await AlpineComponentLoader.start();
```

The manifest supplies fallback `loadingHtml`. Authored component/global `loadingTemplate` or `loadingHtml` takes
precedence. Registration applies only to future loads.

## Capture routes and components

Without `--route`, capture uses the entry page. Repeat the flag for each route. The list replaces the default entry, so
include that page if needed.

```bash
npx alpine-component-loader skeleton ./public \
  --route / \
  --route /account \
  --route /settings \
  --out-dir ./public/skeletons
```

Routes resolve against the temporary server or remote origin and must work without an existing signed-in session.

Select exact tags with repeated flags or comma-separated lists.

```bash
npx alpine-component-loader skeleton ./public \
  --include account-card,account-nav \
  --exclude admin-panel
```

`--include` makes missing requested components fail capture, useful for fixtures.

## Responsive capture

Defaults are mobile `390x844`, desktop `1440x900`, and breakpoint `768px`. Choose viewport sizes and a breakpoint that
match your layout.

```bash
npx alpine-component-loader skeleton ./public \
  --mobile 412x915 \
  --desktop 1600x1000 \
  --breakpoint 800
```

Geometry switches at the breakpoint. If only one viewport succeeds, ACL warns and reuses that capture at both sizes.

## Failures and safe regeneration

By default, route, readiness, or missing-component failures prevent writes and preserve previous artifacts.
**`--allow-partial` can replace complete output with a subset.** Use it only if partial results are acceptable. Capture
still needs at least one usable component.

```bash
npx alpine-component-loader skeleton ./public \
  --route / \
  --route /optional-preview \
  --allow-partial
```

ACL-marked generated files can be replaced automatically. Unrecognized outputs require `--force`.

Use these checks to diagnose a failed capture.

- Run `npx playwright install chromium` if the browser is missing.
- Confirm the target works when served and that its scripts, component templates, fonts, and fixture APIs are reachable.
- Confirm at least one selected component is visible, has non-zero dimensions, and reaches ACL's `ready` state.
- If initialization or data loading exceeds the default 15,000 ms timeout, retry with a larger positive value such as
  `--timeout 30000`.
- Use `--include` with a small, deterministic fixture page to isolate a component.

See the [CLI reference](manifests-and-cli.md#cli-option-reference),
[authored loading/fallback UI](components.md#loading-and-fallback-ui), and
[skeleton registration API](api.md#skeleton-manifests).
