# Lifecycle, events, and dynamic components

A component manages its requests, assets, Alpine tree, timers, subscriptions, and hook cleanup. When you reload it, a
new load replaces the previous work. Use [events](#compatibility-and-acl-events) to follow a host and
[hooks](#hooks-and-owned-cleanup) to attach resources to its lifetime.

## Lifecycle states

| State         | What it means                                                  |
| ------------- | -------------------------------------------------------------- |
| `idle`        | The host has no active load.                                   |
| `deferred`    | Loading or hydration is waiting for its trigger.               |
| `loading`     | ACL is preparing content and initializing the host.            |
| `ready`       | The component has initialized, possibly with fallback content. |
| `deactivated` | The host disconnected. A retained host can become ready again. |
| `destroyed`   | Final teardown released the host's resources.                  |

Eager loading can skip `deferred`. `loading="lazy"` waits for intersection and `loading="idle"` waits for idle time.
Only deferred and loading hosts expose `aria-busy="true"`. Treat the state names as internal implementation details.

## Inline-template discovery lifecycle

Root `start()` scans existing declarative templates. `observeTemplates()` handles later definitions.

[Core](core.md) needs explicit template/built-in registration. Startup completes registration. `loaded` and hydration
events mark initialization. Optional [polyfills](polyfills.md) gate registration without changing events.

`/auto` observes before scanning to catch startup-time insertions. Set
`window.AlpineComponentLoaderConfig.observeTemplates = false` to retain only scanning. `autoStart: false` disables both.

One template observer is active per loader. Replacement cleanup releases only its own observer.
`stopObservingTemplates()` releases the current one. Failures emit phase `template-observer` without unhandled
rejections.

## Progressive SSR hydration

Progressive hydration needs valid [server-rendered markup](ssr.md) and an exact `data-acl-revision` match. Replace
`sha256-…` with the revision from your component manifest. Client-only or stale hosts use normal `loading`.

```js
await AlpineComponentLoader.define('account-card', '/components/account-card.html', {
    shadow: true,
    templateRevision: 'sha256-…',
    hydrate: 'interaction',
});
```

To override the manifest default for a single render, pass a value on the server.

```js
const html = await renderer.render('account-card', {
    props: { accountId: 'acct-7' },
    hydrate: 'media',
    hydrateMedia: '(min-width: 64rem)',
});
```

| `hydrate` mode | Trigger                                                                      |
| -------------- | ---------------------------------------------------------------------------- |
| `eager`        | Hydrate immediately.                                                         |
| `visible`      | First intersection with a `100px` root margin.                               |
| `idle`         | `requestIdleCallback` with a bounded timeout fallback.                       |
| `interaction`  | First pointer hover, touch start, or focus entry. The event is not replayed. |
| `media`        | First match of `hydrateMedia` or the host `hydrate-media` attribute.         |

`data-acl-hydration-state` is `deferred`, `hydrating`, `hydrated`, or `error`. Hydration triggers release resources on
completion, disconnect, reload, or disposal.

Use public events to track the component without reading its private state.

```js
const card = document.querySelector('profile-card');

card.addEventListener('acl:loadstart', (event) => {
    console.log('Started', event.detail.requestId);
});

card.addEventListener('acl:loadend', (event) => {
    console.log('Finished', event.detail.duration);
});

card.addEventListener('acl:error', (event) => {
    console.error(event.detail.phase, event.detail.error);
});
```

Component events bubble and are composed. Loader-wide events, such as prefetch, dispatch on `document` with
feature-specific detail.

## Hooks and owned cleanup

Component hooks are `beforeMount`, `mounted`, `loaded`, `updated`, `activated`, `deactivated`, and `unmounted`. Data
hooks are `beforeFetch` and `afterFetch`. Development state preservation uses `captureState` and `restoreState`.

| Hook           | Runs when                                                               |
| -------------- | ----------------------------------------------------------------------- |
| `beforeMount`  | A load generation begins, before loading UI and resource work.          |
| `mounted`      | Template rendering and Alpine initialization have completed.            |
| `loaded`       | `mounted` has completed and the component is fully ready.               |
| `updated`      | An observed prop or data-control attribute changes after readiness.     |
| `deactivated`  | A retained component is detached and its pausable resources stop.       |
| `activated`    | A retained initialized component is reattached.                         |
| `unmounted`    | Final destruction begins.                                               |
| `beforeFetch`  | The final `RequestInit` is ready and may be replaced.                   |
| `afterFetch`   | A parsed shared response is ready for per-component transformation.     |
| `captureState` | A preserving reload is about to replace the rendered template.          |
| `restoreState` | The replacement has mounted and built-in state restoration is complete. |

An async lifecycle hook can return a cleanup function that ACL keeps until reload or destruction.

```js
AlpineComponentLoader.define('profile-card', '/components/profile-card.html', {
    hooks: {
        async beforeMount({ el, props }) {
            props.startedAt = Date.now();
            await prepareProfile(el);
        },
        mounted({ el }) {
            const onResize = () => el.toggleAttribute('compact', el.clientWidth < 320);
            const observer = new ResizeObserver(onResize);
            observer.observe(el);
            onResize();

            return () => observer.disconnect();
        },
        updated({ name, oldVal, newVal }) {
            console.log(`${name}: ${oldVal} → ${newVal}`);
        },
        unmounted({ el }) {
            console.log('Unmounting', el.localName);
        },
    },
});
```

`updated` follows ready-state attribute changes. Retained hosts run `deactivated` on detachment and `activated` on
reconnection. `unmounted` precedes persistence/Alpine release and final cleanup.

Hook failures emit `acl:error` with `ACL_HOOK_FAILED`, phase `hook`. Notification hooks such as `updated` do not
interrupt attribute handling.

Lifecycle contexts include `el`, `root`, and `props`. `updated` adds `name`, `oldVal`, and `newVal`. Fetch contexts add
`$el`, `$root`, and `$props` aliases. Preservation hooks receive `reason`. `restoreState` takes the snapshot first.

## Compatibility and ACL events

For a normal successful load, ACL initializes Alpine, dispatches `mount`, awaits the `mounted` hook, dispatches
`loaded`, then awaits the `loaded` hook. A successful fallback also dispatches `loaded`. Inspect `event.detail.fallback`
on `acl:loadend` to distinguish fallback content from a normal render.

To check ordering in your application, attach listeners before inserting the host and log the same event names inside
the hooks. For nested components, check `event.target` so a child's bubbling event doesn't signal readiness for its
parent.

```js
card.addEventListener('loaded', (event) => {
    if (event.target !== card) return;
    console.log('Props are ready', event.detail.props);
});
```

### Event reference

| Event                                                              | Dispatch target           | Meaning                                                                                   |
| ------------------------------------------------------------------ | ------------------------- | ----------------------------------------------------------------------------------------- |
| `mount`                                                            | Component host            | Compatibility event after Alpine initialization.                                          |
| `loaded`                                                           | Component host            | Compatibility event before ACL invokes the `loaded` hook.                                 |
| `acl:loadstart`                                                    | Component host            | A component generation started.                                                           |
| `acl:loadend`                                                      | Component host            | A load completed, fell back, failed, or was canceled.                                     |
| `acl:error`                                                        | Component or dynamic host | Typed template, fetch, hook, persistence, sanitizer, asset, hydration, or switch failure. |
| `acl:cachehit`                                                     | Component host            | A shared data response was used.                                                          |
| `acl:cacheevict`                                                   | `document`                | A template entry expired, exceeded capacity, was superseded, or was reclaimed for quota.  |
| `acl:revalidated`                                                  | Component host            | A stale-while-revalidate data refresh arrived.                                            |
| `acl:hydrationstart` / `acl:hydrationend` / `acl:hydrationerror`   | Component host            | Hydration began, finished, or failed.                                                     |
| `acl:boundary-error` / `acl:boundary-retry` / `acl:boundary-reset` | `<acl-boundary>`          | Nearest-boundary failure ownership and recovery.                                          |
| `acl:dev-reload-start` / `acl:dev-reload-end`                      | Component host            | A targeted preserving reload began or ended.                                              |
| `acl:dev-reload`                                                   | `window`                  | Aggregate development-client reload result.                                               |
| `acl:prefetchstart` / `acl:prefetchend` / `acl:prefetchskip`       | `document`                | Adaptive prefetch activity or a connection-policy skip.                                   |
| `acl:a11y`                                                         | Audited component         | Optional accessibility result.                                                            |
| `acl:offline-registered` / `acl:offline-updatefound`               | `window`                  | Offline worker registration or update discovery.                                          |

The compatibility events `mount` and `loaded` carry `{ props }`. Structured component lifecycle detail contains
`component`, `tagName`, `props`, `timestamp`, and phase fields. Observability delivers corresponding unprefixed record
types through `subscribe()`.

Use `{ once: true }` for one-time readiness work and remove long-lived application listeners during route teardown.

## Emit and forward events

Emit a public event with `$emit`.

```html
<button type="button" @click="$props.$emit('profile-follow', { id: $props.user })">Follow</button>
```

`$emit(name, detail)` dispatches from the component host with `bubbles: true` and `composed: true`, so no forwarding
rule is needed.

Native composed events already cross a shadow boundary. To forward other application events, set `events` with a
`forward` name or a source and target mapping.

```js
AlpineComponentLoader.define('profile-card', '/components/profile-card.html', {
    shadow: true,
    attributes: { user: String },
    events: {
        forward: ['profile-follow', { from: 'internal-select', as: 'profile-select', bubbles: true, composed: true }],
    },
});
```

For example, dispatch a bubbling, non-composed event inside the shadow template. The root listener forwards it as
`profile-select` on the host.

```html
<button type="button" @click="$el.dispatchEvent(new CustomEvent('internal-select', {
    bubbles: true, composed: false, detail: { id: $props.user }
}))">Select</button>
```

The host redispatches original detail as a `CustomEvent`. Reload replaces forwarding listeners. Teardown removes them.

In the declarative proxy, encode these rules as strict JSON.

```html
<acl-component
    src="/components/profile-card.html"
    tag="profile-card"
    shadow="true"
    forward-events='[
        "profile-follow",
        { "from": "internal-select", "as": "profile-select" }
    ]'
></acl-component>
```

Strings preserve names and default `bubbles`/`composed` to true. Mappings require `from` and may change `as`, `bubbles`,
or `composed`. Avoid forwarding already-composed events under the same name, which duplicates delivery.

## Cancel, retry, and reload

Choose the operation that matches the problem. Call `cancel()` when work is no longer needed, `retry()` for the current
data request, or `reload()` to rebuild the component. The calls below are independent examples.

```js
const card = document.querySelector('profile-card');

card.cancel('route-changed');
await card.retry();
await card.reload({
    preserveState: true,
    clearTemplate: true,
    clearData: false,
    reason: 'template-update',
});
```

| Reload option   | Default  | Purpose                                                                        |
| --------------- | -------- | ------------------------------------------------------------------------------ |
| `preserveState` | `false`  | Restore public props, controls, focus, selection, and scroll after remounting. |
| `clearTemplate` | `true`   | Remove matching template revisions before loading.                             |
| `clearData`     | `true`   | Invalidate the exact data entry and reset its target.                          |
| `reason`        | `manual` | Label reload events and preservation-hook context.                             |

- `cancel(reason)` aborts deferred, template, asset, Alpine-wait, and data work owned by the current generation.
- `retry()` retries the current component data request when one is configured.
- `reload()` cancels stale work, optionally clears caches, tears down the current Alpine tree and cleanups, and loads a
  new generation.

Preserving reloads capture props, form values, selection, focus, and scroll. Use hooks to preserve any additional
application state.

```js
const hooks = {
    captureState({ el, reason }) {
        return { selectedTab: el.$props.selectedTab, reason };
    },
    restoreState(snapshot, { props }) {
        props.selectedTab = snapshot?.selectedTab ?? 'overview';
    },
};
```

ACL matches controls by `data-acl-preserve-key` first, then by unique `id`, unique `name`, and finally DOM path.

```html
<textarea data-acl-preserve-key="draft"></textarea>
```

Use stable preservation keys. Hooks run only for `preserveState: true`. Failed restoration reports
`ACL_HMR_RESTORE_FAILED` and retries without preservation.

## Error boundaries

You can let ACL discover `<acl-boundary>` lazily or call `registerErrorBoundary()` yourself.

```html
<acl-boundary>
    <account-card></account-card>
    <section slot="fallback" role="alert">Account details are temporarily unavailable.</section>
</acl-boundary>
```

The nearest boundary catches descendant `acl:error` and swaps its default slot for `slot="fallback"`. It exposes
`error`, `errors`, `reset()`, and async `retry()`. Retry reloads failed connected hosts and restores content when all
are ready. Missing authored fallbacks use an accessible retry UI.

The same recovery methods work in application controls.

```js
const boundary = document.querySelector('acl-boundary');

boundary.addEventListener('acl:boundary-error', (event) => {
    console.error('Boundary caught', event.detail.error);
});
boundary.addEventListener('acl:boundary-retry', (event) => {
    console.info('Retry result', event.detail);
});

// In a retry handler, await boundary.retry().
// To dismiss the error without retrying, call boundary.reset().
```

`reset()` clears boundary state only. `retry()` reloads failed hosts first.

## Form-associated components

Enable form association per definition. Only the selected constructors declare `static formAssociated`.

```js
await AlpineComponentLoader.define('quantity-field', '/components/quantity-field.html', {
    shadow: true,
    attributes: {
        quantity: { type: Number, default: 1 },
        restored: String,
        disabledState: Boolean,
    },
    form: {
        value: 'quantity',
        state: 'restored',
        disabled: 'disabledState',
    },
});
```

Mapped props control form value, restoration, and disabled state. Hosts expose reset/disabled/restoration callbacks,
`form`, `labels`, `validity`, `validationMessage`, `willValidate`, `checkValidity()`, `reportValidity()`,
`setFormValue()`, and `setValidity()`.

`$props.$form` provides `form`, `labels`, `setValue(value, state)`, `setValidity()`, `checkValidity()`, and
`reportValidity()`. `setValue()` corresponds to host `setFormValue()`.

Use the component as a form control with a name and value.

```html
<form id="order">
    <quantity-field name="quantity" quantity="2"></quantity-field>
    <button type="reset">Reset</button>
    <button type="submit">Add to order</button>
</form>
```

```html
<!-- quantity-field.html -->
<button type="button" @click="$props.quantity = Math.max(0, $props.quantity - 1)">−</button>
<output x-text="$props.quantity"></output>
<button type="button" @click="$props.quantity += 1">+</button>
```

After the host loads, change the quantity and check `new FormData(document.querySelector('#order')).get('quantity')` in
the console. The submitted value should follow the control.

For custom validation, call `setValidity(flags, message, anchor)` through the host or `$props.$form`, then let the form
invoke `checkValidity()`/`reportValidity()` normally.

Without `ElementInternals`, a hidden input provides submission. A diagnostic notes that native validation, labels, and
callbacks cannot be fully emulated.

## Dynamic components

Set `is` on `<acl-dynamic>` to the name of a registered component.

```html
<acl-dynamic is="profile-card" user="user-1" transition="fade" transition-duration="180"></acl-dynamic>
```

Changing `is` switches the active registered component.

Choose from `auto`, `none`, `fade`, `view`, `scale`, `slide-left`, `slide-right`, or `blur`.

```js
const outlet = document.querySelector('acl-dynamic');
outlet.setAttribute('is', 'account-settings');
```

| Attribute             | Default                     | Purpose                                                                          |
| --------------------- | --------------------------- | -------------------------------------------------------------------------------- |
| `is`                  | none                        | Registered target tag. Removing it destroys active and cached children.          |
| `keep-alive`          | absent                      | Retain inactive children.                                                        |
| `keep-alive-max`      | global `keepAliveMax`       | Maximum inactive entries with least-recently-used eviction.                      |
| `transition`          | global `dynamicTransition`  | `auto`, `view`, `fade`, `scale`, `slide-left`, `slide-right`, `blur`, or `none`. |
| `transition-duration` | global `transitionDuration` | Bounded transition duration in milliseconds.                                     |

Public attributes mirror to active/cached children. Controls `is`, `keep-alive`, `keep-alive-max`, `transition`,
`transition-duration`, and internal markers are not forwarded.

`auto` uses View Transitions or bounded CSS fallback. Reduced motion disables animation. Superseded switches cancel
frames/timers and restore authored styles. Focus moves from the outgoing host to incoming autofocus or the first
focusable control.

The target must already be registered. Invalid or missing targets emit `acl:error` from the dynamic host with
`phase: "dynamic"`.

## Keep-alive behavior

Cache inactive dynamic children with `keep-alive`.

```html
<acl-dynamic is="profile-card" keep-alive keep-alive-max="3"></acl-dynamic>
```

Inactive children pause polling and slot observation and run the `deactivated` hook. Reconnection resumes resources and
runs `activated`. The bounded LRU cache destroys evictions and all children on host disconnect.

Set finite `keep-alive-max` or global `keepAliveMax` for bounded retention. `Infinity` is supported.

A registered component can also keep its initialized Alpine state when removed from the DOM.

```js
const panel = document.querySelector('account-panel');
panel.setAttribute('keep-alive', '');
panel.remove();

// Later:
document.body.appendChild(panel);
```

Detachment pauses polling and Light DOM slot observation and calls `deactivated`. Reattachment resumes owned resources
and calls `activated`.

## Development server and targeted HMR

For hot module replacement (HMR), run the [installed CLI](../README.md#package-and-cli-installation) from the directory
containing `public/`. The development server injects an EventSource client, invalidates changed templates once, and
updates matching hosts, including those with open shadow roots. Try the [HMR example](../examples/hmr/README.md) to
verify state preservation.

```bash
npx alpine-component-loader serve ./public --host 127.0.0.1 --port 4173
```

To integrate a different server, import the public development entry.

```js
import { connectACLDevServer, reloadChangedTemplates } from 'alpine-component-loader/dev';

const result = await reloadChangedTemplates(['/components/profile-card.html', '/components/account-settings.html']);

console.log(result.sources, result.tags, result.reloaded, result.failed);

const connection = connectACLDevServer({
    url: '/__acl_hmr/events',
});

console.log(connection.eventSource);

// Stop native EventSource reconnects during application teardown:
connection.close();
```

`reloadChangedTemplates()` uses `{ preserveState: true, clearTemplate: false, clearData: false, reason: "hmr" }`.
Per-host events precede aggregate `acl:dev-reload`. `connectACLDevServer()` handles template/page messages and optional
page fallback when no hosts match. `eventSource` becomes `null` after `close()`.

## Teardown guarantees

Disconnect delays destruction briefly to permit DOM moves. Once the delay expires, ACL performs the following cleanup.

- Cancels deferred, template, asset, Alpine-wait, and data work.
- Stops polling and detaches visibility/network/intersection signals.
- Disconnects slot observers and releases forwarded-event listeners.
- Flushes and releases persistence.
- Destroys the Alpine tree and runs owned cleanups once.
- Clears rendered content and marks the host destroyed.

See [requests and persistence](data.md) or [lifecycle test helpers](testing.md).
