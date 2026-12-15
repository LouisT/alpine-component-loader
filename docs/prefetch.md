# Adaptive prefetch

Prefetch loads templates before a component mounts. It never calls the component's data endpoint. Use
[manual prefetch](#manual-prefetch) for a known navigation or [adaptive prefetch](#observe-opt-in-targets) for signals
such as hover, keyboard focus, or visibility.

## Try one template

After [defining a component](components.md#quick-start), run the following code in your application module. Check the
Network panel for the template request or inspect the latest load if it was already cached.

```js
await AlpineComponentLoader.prefetch('profile-card');
console.log(AlpineComponentLoader.getTemplateLoadInfo('/components/profile-card.html'));
```

## Prepare a dependency graph

For related tags, [install the CLI](../README.md#package-and-cli-installation) and run these commands from the project
root. The example assumes `components/profile-card.html` contains `<avatar-image>` and its sidecar assigns it to
`profile`.

```bash
npx alpine-component-loader manifest components --out acl-manifest.json
npx alpine-component-loader validate acl-manifest.json
```

The resulting manifest should contain the following relationships. This excerpt omits generated revisions.

```json
{
  "version": 1,
  "components": {
    "avatar-image": "components/avatar-image.html",
    "profile-card": {
      "source": "components/profile-card.html",
      "dependencies": ["avatar-image"]
    }
  },
  "groups": {
    "profile": ["profile-card"]
  }
}
```

The generator infers dependencies, including nested templates, but not groups. Declare groups and explicit dependencies
in `<tag>.acl.json` sidecars, then run `manifest --update`. See [manifest tooling](manifests-and-cli.md).

Before prefetching, pass the parsed manifest to the loader.

```js
const response = await fetch('/acl-manifest.json');
if (!response.ok) throw new Error(`Manifest request failed: ${response.status}`);

const manifest = await response.json();
await AlpineComponentLoader.registerManifest(manifest);
await AlpineComponentLoader.start();
```

## Prefetch during registration

To warm a startup group, use this registration call in place of the one above, before `start()`.

```js
const result = await AlpineComponentLoader.registerManifest(manifest, {
    prefetch: ['profile'],
    concurrency: 2,
});
await AlpineComponentLoader.start();

for (const [tag, outcome] of Object.entries(result.prefetched)) {
    if (outcome.status === 'rejected') console.warn(`Could not prefetch <${tag}>`, outcome.reason);
}
```

`true` selects every registered component. Arrays can mix groups and tags. Dependencies expand first, duplicates are
removed, and each template settles independently.

## Manual prefetch

Choose the method that fetches only what you need.

```js
await AlpineComponentLoader.prefetch('profile-card');

const selected = await AlpineComponentLoader.prefetchAll(['avatar-image', 'profile-card'], {
    concurrency: 2,
});

const graph = await AlpineComponentLoader.prefetchGraph(['profile-card'], {
    concurrency: 2,
    includeRoots: true,
});
```

- `prefetch(tag)` loads one registered template and rejects if loading fails. An unknown tag logs a warning and resolves
  to `undefined`.
- `prefetchAll(tags)` returns a result per requested tag. Omit `tags` to select all registered tags.
- `prefetchGraph(roots)` recursively loads manifest dependencies before the roots. Set `includeRoots: false` to warm
  dependencies only.

Both batch methods default to four concurrent tasks. The loader also limits speculative downloads with
`prefetchConcurrency` (default `4`). Pass `{ signal: controller.signal }` with an `AbortController` to cancel your
request. Other subscribers can keep a shared download active.

Manual calls bypass connection heuristics. Use them for committed navigation and avoid unnecessary requests.

## Observe opt-in targets

Add a component tag or manifest group to links, buttons, or other targets.

```html
<a href="/profile" data-acl-prefetch="profile">Open profile</a>
<button type="button" data-acl-prefetch="avatar-image, profile-card">Preview</button>
```

Register components before starting observation.

```js
const controller = await AlpineComponentLoader.observePrefetch({
    triggers: ['hover', 'focus', 'viewport'],
    hoverDelay: 75,
    rootMargin: '200px',
    concurrency: 2,
});

// A direct adaptive request uses the same group/tag resolution and connection gates.
const results = await controller.prefetch('profile');

// During application teardown:
controller.disconnect();
```

`controller.prefetch(target, { signal })` accepts an optional cancellation signal and resolves to results keyed by tag.
It returns an empty object when disconnected, skipped, or already satisfied. Call `disconnect()` during teardown.

A new `observePrefetch()` disconnects the previous loader-owned controller. `stopObservingPrefetch()` also releases it.

Configure adaptive observation with the following options.

| Option             | Default                | Contract                                                               |
| ------------------ | ---------------------- | ---------------------------------------------------------------------- |
| `root`             | `document`             | Discovery and delegated hover/focus scope.                             |
| `selector`         | `[data-acl-prefetch]`  | Candidate target selector.                                             |
| `triggers`         | hover, focus, viewport | Any combination of `hover`, `focus`, `viewport`/`visible`, and `idle`. |
| `hoverDelay`       | `75`                   | Non-negative pointer dwell time in milliseconds.                       |
| `rootMargin`       | `200px`                | IntersectionObserver margin used by viewport triggers.                 |
| `concurrency`      | `2`                    | Positive bound for each selected dependency graph.                     |
| `respectDataSaver` | `true`                 | Skip speculative work on save-data/constrained connections.            |
| `intersectionRoot` | `null`                 | Optional element/document root for viewport observation.               |

Default triggers are hover (75 ms delay), focus, and viewport (200 px margin). Include `idle` to process marked targets
when the browser is idle.

```js
const controller = await AlpineComponentLoader.observePrefetch({
    triggers: ['focus', 'visible', 'idle'],
    respectDataSaver: true,
});
```

`viewport` and `visible` are aliases. Without `IntersectionObserver`, hover, focus, and idle still work.

## Dynamic content and scoped observation

A mutation observer discovers new targets. Limit observation and event listeners to a specific area when needed.

```js
const panel = document.querySelector('#account-panel');
const controller = await AlpineComponentLoader.observePrefetch({
    root: panel,
    selector: 'a[data-acl-prefetch]',
    intersectionRoot: panel,
    rootMargin: '100px',
});
```

Custom selectors still require `data-acl-prefetch`, unless the target itself is a registered component. An empty value
on a component host selects its tag.

Targets are unobserved after intersection. Removing targets or ancestors releases observations and hover timers.
Reinsertion allows another attempt. Repeated `disconnect()` is safe.

## Connection gates and events

ACL skips adaptive prefetch under the following conditions.

- `navigator.onLine === false` (`offline`).
- Data saver is enabled (`save-data`).
- Effective connection type is `slow-2g` or `2g` (`constrained-network`).
- A token names neither a registered component nor a manifest group (`unknown-target`).

`respectDataSaver: false` bypasses the save-data and connection-speed checks. Offline and unknown-target checks still
apply.

Attach listeners to `document` before observation. Focus a marked link and check for a start and end event or a skip
reason.

```js
document.addEventListener('acl:prefetchstart', event => console.log(event.detail.tags));
document.addEventListener('acl:prefetchend', event => console.log(event.detail.fulfilled));
document.addEventListener('acl:prefetchskip', event => console.log(event.detail.reason));
```

Adaptive prefetch loads templates and dependencies, never data endpoints. Failed tags can retry. Successful tags are not
repeated by the same controller.

## Troubleshooting

### A group does nothing

Check `acl:prefetchskip` on `document`. For `unknown-target`, verify the registered group name and members. Supply
`prefetch: ['group-name']` during registration. Retry and look for `acl:prefetchend`.

### A nested component is missing

Declare the child in `dependencies`. Prefetch follows the manifest graph.

### Observation keeps running after navigation

During teardown, call `disconnect()` or `stopObservingPrefetch()` to release timers, listeners, observers, and idle
work.

For template cache details see [Data, caching, polling, and persistence](data.md).
