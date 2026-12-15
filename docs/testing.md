# Testing utilities

Use `alpine-component-loader/testing` inside a browser to mount a component, wait for readiness, record events, and mock
fetch. Importing the module is SSR-safe. Mounting requires DOM APIs. For runner-managed setup, see the
[Playwright fixture](#playwright-fixture) or [Vitest Browser Mode fixture](#vitest-browser-mode-fixture).

## Running browser tests

### In this repository

Use Node.js 22.12+ and npm. From the repository root, install locked dependencies on a fresh checkout and build the
modules used by the tests.

```bash
npm ci
npm run build
npm run test:browser
```

The browser scripts install or check their matching Playwright browser versions automatically. Choose a script for the
coverage you need.

| Command                       | Browsers                      |
| ----------------------------- | ----------------------------- |
| `npm run test:browser`        | Chromium                      |
| `npm run test:other-browsers` | Firefox and WebKit            |
| `npm run test:cross-browser`  | Chromium, Firefox, and WebKit |

To install separately, run `npm run playwright:install -- chromium firefox webkit`. Select one engine to limit the
download. Linux CI can use `npm run playwright:install:ci -- chromium` to include system dependencies. For a direct run
after building, install the matching browsers first.

```bash
npx playwright install chromium
npx playwright test tests/testing-integrations.spec.js --project=chromium
```

The integration test checks fixture isolation, event recording, and reset. Use `npx playwright test` for all projects
after installing all three engines.

### In your application

Expose Alpine.js `>=3.14 <4` as `window.Alpine` and start it once per fixture page. Make the testing entry resolvable in
the browser. Import the helpers used below from a browser test module.

```js
import {
    createACLTestHarness,
    installFetchMock,
    mountComponent,
    recordACLEvents,
    waitForComponent,
} from 'alpine-component-loader/testing';
```

Playwright callbacks run in Node. Invoke DOM helpers in page code or `page.evaluate()` with a browser-resolvable support
module. Browser-mode runners can import directly.

## Mount, update, and unmount

By default, `mountComponent()` creates a unique inline tag, starts or reuses the loader, mounts the element, and waits
for the requested state.

```js
const mounted = await mountComponent({
    template: `
        <article>
            <h2 x-text="$props.name"></h2>
            <slot></slot>
        </article>
    `,
    options: {
        shadow: true,
        attributes: {
            name: { type: String, required: true },
            count: Number,
        },
    },
    attributes: { name: 'Ada' },
    properties: { count: 3 },
    slots: '<p>Maintainer</p>',
});

try {
    console.assert(mounted.element.shadowRoot.querySelector('h2').textContent === 'Ada');

    await mounted.update({
        attributes: { name: 'Grace' },
        properties: { count: 4 },
    });

    await mounted.reload({ preserveState: true, clearTemplate: false });
} finally {
    await mounted.unmount();
}
```

Use these options to customize a mount.

| Option       | Default             | Contract                                                    |
| ------------ | ------------------- | ----------------------------------------------------------- |
| `loader`     | shared loader       | Loader class used for definition and startup.               |
| `tagName`    | unique `acl-test-*` | Explicit custom-element name when a stable tag is required. |
| `template`   | empty               | Inline component markup.                                    |
| `options`    | `{}`                | Component definition options.                               |
| `attributes` | `{}`                | Initial HTML attribute values.                              |
| `properties` | `{}`                | Initial direct property values.                             |
| `slots`      | `{}`                | Default string/node or named slot map.                      |
| `container`  | `document.body`     | Parent that owns the mounted host.                          |
| `state`      | `ready`             | Lifecycle state awaited after insertion.                    |
| `timeout`    | `2000`              | Wait deadline in milliseconds.                              |
| `signal`     | none                | Abort signal for the lifecycle wait.                        |

Mount handles expose `element`, `update(values)`, `reload(options)`, and `unmount()`.

For `attributes`, `true` adds the attribute. A value of `false`, `null`, or `undefined` omits or removes it.
`properties` are assigned directly. Pass strings, nodes, arrays, or a record of default and named slots.

```js
const mounted = await mountComponent({
    template: '<slot name="avatar"></slot><slot></slot>',
    options: { shadow: true },
    slots: {
        avatar: '<img src="/avatar.webp" alt="">',
        default: ['<p>Maintainer</p>', document.createTextNode('Active')],
    },
});
```

`unmount()` is idempotent and waits for destruction. Call it in `finally` or runner cleanup.

## Avoid custom-element collisions

Custom elements cannot be unregistered. Let ACL generate a new tag for each repeated test.

```js
const first = await mountComponent({ template: '<p>First</p>' });
const second = await mountComponent({ template: '<p>Second</p>' });

try {
    console.assert(first.element.localName !== second.element.localName);
} finally {
    await Promise.all([first.unmount(), second.unmount()]);
}
```

Use explicit `tagName` only when needed. Never redefine it with another class or template.

Supply a `container` to keep mounts under one fixture.

```js
const fixture = document.querySelector('#test-fixture');
const mounted = await mountComponent({
    container: fixture,
    template: '<p>Scoped fixture</p>',
});
```

## Wait for lifecycle states

Use `waitForComponent()` to wait for `ready`, `error`, or `destroyed`. It supports timeouts and cancellation.

```js
const card = document.querySelector('profile-card');
await waitForComponent(card, { state: 'ready', timeout: 3000 });

card.remove();
await waitForComponent(card, { state: 'destroyed', timeout: 1000 });
```

Options are `state`, positive `timeout`, and optional `signal`. Matching states resolve immediately. All outcomes
release timers and listeners.

Cancel a pending wait when its test or route ends.

```js
const controller = new AbortController();
const waiting = waitForComponent(card, {
    state: 'ready',
    timeout: 5000,
    signal: controller.signal,
});

controller.abort('test-finished');
await waiting.catch(error => console.assert(error.name === 'AbortError'));
```

A state match resolves to the element. When an `error` waiter catches `acl:error`, it resolves to the event detail. An
already idle host with `$props.$error` also matches. An abort rejects with `AbortError`. Timeouts reject with the
requested state in the message.

## Record ACL events

Start recording before you trigger the action under test.

```js
const recorder = recordACLEvents(document, [
    'acl:loadstart',
    'acl:loadend',
    'acl:error',
]);

let mounted;
try {
    mounted = await mountComponent({ template: '<p>Ready</p>' });
    const loadEnd = await recorder.waitFor('acl:loadend');

    console.assert(loadEnd.detail.tagName === mounted.element.localName);
    console.assert(recorder.records.map(event => event.type).includes('acl:loadstart'));

    recorder.clear();
} finally {
    recorder.stop();
    await mounted?.unmount();
}
```

The recorder exposes the live `records` array, `waitFor(name)`, `clear()`, and `stop()`.

Default events cover loads, errors, cache/revalidation, and hydration. `waitFor(name, { timeout })` resolves to the
first matching recorded event or waits up to 2,000 ms by default. Call `clear()` before an action if you want the next
event of the same type. Idempotent `stop()` removes listeners and rejects pending waits.

## Mock successful requests

Use `installFetchMock()` to replace the target’s `fetch` and record requests. Match URLs with exact strings, regular
expressions, or callbacks.

```js
const profileUrl = new URL('/api/profile', location.href).href;
const mock = installFetchMock([
    {
        match: profileUrl,
        method: 'GET',
        response: { id: 'user-1', name: 'Ada' },
        headers: { 'cache-control': 'max-age=60' },
    },
]);

let mounted;
try {
    mounted = await mountComponent({
        template: '<p x-text="$props.$data?.name"></p>',
        options: { data: { src: '/api/profile', cacheStrategy: 'no-store' } },
    });
    console.assert(mock.requests.length === 1);
    console.assert(mock.requests[0].method === 'GET');
    console.assert(mounted.element.textContent.includes('Ada'));
} finally {
    mock.restore();
    await mounted?.unmount();
}
```

Objects become JSON responses with a content type. Return a `Response` for streams or custom status/headers.

Choose a response for each mock route.

| Field      | Contract                                                        |
| ---------- | --------------------------------------------------------------- |
| `match`    | Exact URL, regular expression, or normalized-request predicate. |
| `url`      | URL/regular-expression shorthand when `match` is omitted.       |
| `method`   | Optional case-insensitive HTTP method filter.                   |
| `response` | Value, `Response`, or sync/async response factory.              |
| `body`     | Fallback response body when `response` is absent.               |
| `status`   | Response status, defaulting to `200`.                           |
| `headers`  | Additional response headers.                                    |
| `delay`    | Abort-aware response delay in milliseconds.                     |

## Mock errors, delays, and cancellation

Use a fresh endpoint or bypass the component cache so a previous success cannot hide the request. This route always
returns HTTP 503. Wait for the error state and verify that one retry produces two requests.

```js
const harness = createACLTestHarness();
try {
    const mock = harness.mockFetch([
        {
            match: /\/api\/profile$/,
            status: 503,
            body: { error: 'temporarily unavailable' },
            headers: { 'retry-after': '0' },
        },
    ]);
    await harness.mount({
        template: '<p>Profile</p>',
        state: 'error',
        options: {
            data: { src: '/api/profile', retries: 1, retryDelay: 0, cacheStrategy: 'no-store' },
        },
    });
    console.assert(mock.requests.length === 2);
} finally {
    await harness.cleanup();
}
```

A delayed mock rejects with `AbortError` when the caller cancels the request.

```js
const mock = installFetchMock([
    { match: /\/api\/slow$/, delay: 1000, response: { ready: true } },
]);

try {
    const controller = new AbortController();
    const request = fetch('/api/slow', { signal: controller.signal });
    controller.abort('superseded');
    await request.catch(error => console.assert(error.name === 'AbortError'));
} finally {
    mock.restore();
}
```

Manage requests through the returned controller.

| Member              | Result                                                                                             |
| ------------------- | -------------------------------------------------------------------------------------------------- |
| `requests`          | Live normalized request records containing `url`, `method`, `headers`, and the original `request`. |
| `reset(nextRoutes)` | Clear request history and optionally replace the route table.                                      |
| `restore()`         | Restore the target's original `fetch`. Safe to call during cleanup.                                |

Unmatched requests throw with method/URL, preventing accidental network access.

## Automatic test harness

By default, `createACLTestHarness()` owns an isolated loader, mounts, recorders, and fetch mocks. Use
`harness.assertLifecycle()` or `assertLifecycleSequence()` to check event order. Both allow unrelated events between
matches unless you pass `{ exact: true }`.

```js
const harness = createACLTestHarness();
try {
    const events = harness.record(document, ['acl:loadstart', 'acl:loadend']);
    await harness.mount({ template: '<p>ready</p>' });
    harness.assertLifecycle(events.records, ['acl:loadstart', 'acl:loadend']);
} finally {
    await harness.cleanup();
}
```

The harness exposes `loader`, `mount()`, `record()`, `mockFetch()`, and `assertLifecycle()`. Set `container` to scope
mounts and `loaderOptions` for newly created loaders. Supplying an existing `loader` changes the default `disposeLoader`
from `true` to `false`.

- `reset()` unmounts components, stops recorders, and restores fetch. With `disposeLoader: true` it disposes the loader
  and creates a fresh one. Otherwise it keeps the loader and clears metrics and data cache. It returns the active
  loader.
- `cleanup()` releases the same resources and disposes the loader only when configured to do so. It permanently closes
  the harness. Repeated cleanup is safe.

## Playwright fixture

Install the optional `@playwright/test` peer (`>=1.61 <2`) and the browser you intend to use. The example assumes
`test-app/index.html` starts Alpine. Import `createACLPlaywrightTest()` from `/testing/playwright` to get the `acl`
fixture and an optional worker-scoped `aclServer`.

```js
import { createACLPlaywrightTest, expect } from 'alpine-component-loader/testing/playwright';

const test = createACLPlaywrightTest({
    server: { root: 'test-app' },
    route: '/',
});

test('resets loader state', async ({ acl }) => {
    expect(await acl.metrics()).toBeDefined();
    await acl.reset();
});
```

Pass these options to the fixture factory.

| Option      | Contract                                                                                                                  |
| ----------- | ------------------------------------------------------------------------------------------------------------------------- |
| `server`    | `false` or options forwarded to `startACLTestServer()`.                                                                   |
| `route`     | With a server, the fixture navigates here before installing the harness. Defaults to `/`.                                 |
| `moduleUrl` | Required without a packaged server. The fixture skips navigation in that case. Supply a browser-resolvable testing entry. |

`acl` exposes `page`, nullable `server`, `reset()`, and `metrics()`. `aclServer` exposes `origin`, `url`, `root`,
`indexPath`, and `close()`.

The server fixture uses `/testing/server`’s `startACLTestServer()`, an ephemeral loopback port, no file watching, and
worker-end cleanup.

Direct servers default to `watchFiles: false`. When enabled, debounce is 75 ms and safety scans run every 5,000 ms. Set
`watchPollInterval` to `0` to disable scans.

```js
import { startACLTestServer } from 'alpine-component-loader/testing/server';

const server = await startACLTestServer({
    root: 'test-app',
    watchFiles: true,
    watchDebounce: 50,
    watchPollInterval: 0,
});

try {
    console.log(server.url);
    // Run tests against server.url here.
} finally {
    await server.close();
}
```

Server options are `root`, `index`, `host`, `port`, `watchFiles`, `watchDebounce`, `watchPollInterval`, and
`injectAllHtml`. Results include `origin`/`url`, resolved `root`, `indexPath`, `indexUrl`, live `clients`, and async
`close()`.

[`tests/testing-integrations.spec.js`](../tests/testing-integrations.spec.js) demonstrates server setup, isolated
loaders, metrics, recorder cleanup, reset, and disposal.

## Vitest Browser Mode fixture

Pass your Vitest hooks to `createACLVitestFixture()`. The helper works without importing a particular Vitest release.

```js
import { afterEach, beforeEach, expect, it } from 'vitest';
import { createACLVitestFixture } from 'alpine-component-loader/testing/vitest';

const acl = createACLVitestFixture({ beforeEach, afterEach });

it('mounts a component', async () => {
    const mounted = await acl.current.mount({ template: '<p>ready</p>' });
    expect(mounted.element.textContent).toContain('ready');
});
```

Hooks must include `beforeEach` and `afterEach`. `current` exposes a fresh harness during each test, cleaned afterward.

Use this adapter in Vitest Browser Mode for real DOM, Custom Elements, and Cache APIs.

## Manual Playwright integration pattern

For an existing app server, set Playwright’s `baseURL` to that server. Serve `/test-fixture.html` with Alpine
initialized and a browser mapping for `alpine-component-loader/testing`. Expose this module from the application.

```js
// public/test-support/acl-testing.js
export * from 'alpine-component-loader/testing';
```

Then invoke the helper in the page.

```js
import { expect, test } from '@playwright/test';

test('profile-card renders declared props', async ({ page }) => {
    await page.goto('/test-fixture.html');

    const result = await page.evaluate(async () => {
        const { mountComponent } = await import('/test-support/acl-testing.js');
        const mounted = await mountComponent({
            template: '<h2 x-data="{ props: $el.$props }" x-text="props.name"></h2>',
            options: { attributes: { name: String } },
            attributes: { name: 'Ada' },
        });

        try {
            return mounted.element.textContent;
        } finally {
            await mounted.unmount();
        }
    });

    expect(result).toContain('Ada');
});
```

The server/bundler must resolve package specifiers in the browser. Use the packaged fixture or this manual pattern for
an existing app server.

## Cleanup checklist

- `await mounted.unmount()` for every mount.
- `recorder.stop()` for every event recorder.
- `mock.restore()` for every fetch mock.
- Abort pending waits owned by a canceled test.
- Avoid reusing explicit custom-element names with different definitions.
- Prefer `createLoader()` or `createACLTestHarness()` when tests change loader configuration.

For lifecycle event order see [Lifecycle, events, and dynamic components](lifecycle.md). For request behavior see
[Data, caching, polling, and persistence](data.md).
