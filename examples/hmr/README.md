# SSE HMR example

Test hot module replacement (HMR) over server-sent events (SSE). The development server injects an EventSource client
and serves both the application and HMR modules from `/__acl_hmr/modules/*.min.js`.

## Test a template change

After [repository setup](../README.md#run-an-example), run these commands from the repository root.

```bash
npm run build
npm run example:hmr
```

1. Open <http://127.0.0.1:4173/>. Change the counter and type a draft. Leave some text selected in the focused input.
2. Edit the displayed text in [live-card.html](components/live-card.html) and save.
3. Check that the new text appears while the counter, draft, focus, and selection survive. No application connection
   code is required.

The equivalent command is `npm run serve -- examples/hmr/`. Append `--port 5000` if port 4173 is busy. From inside
`examples/hmr/`, use `npm run serve` or `npm run serve -- index.html --port 5000`.

A late `template[x-acl="auto-observed-note"]` upgrades its existing host. Set
`window.AlpineComponentLoaderConfig.observeTemplates = false` before importing `/auto` to retain only the initial scan.

## What triggers a reload

The SSE endpoint is `/__acl_hmr/events`. Editing a component broadcasts a message like this one.

```json
{
    "type": "acl:template-changed",
    "source": "/components/live-card.html",
    "fallback": true
}
```

The injected client requests a reload that preserves state.

```javascript
await element.reload({
    preserveState: true,
    clearTemplate: false,
    clearData: false,
    reason: 'hmr',
});
```

Calling `element.reload()` without options remains a hard reload.

For stable inline templates, the server announces a revision so the client can fetch changed bodies while preserving
state. Markup, identities, contracts, malformed/conflicting markers, or inactive ID templates trigger a page reload.
Both declaration spellings use `kind: "component"`.

If nothing changes, check for an open event stream at `/__acl_hmr/events` and confirm that the edited template URL
matches the event source. Reload the page through the ACL development server and repeat the edit.

The dev client targets the default registry. For independent ownership and disposal, use `createLoader()` as in the
[Playground](../playground/README.md).

The [Vite starter](../../starters/vite/README.md) uses the same targeted reload path through its injected virtual HMR
client.

## Startup entry and fallback APIs

`/auto` demonstrates late-template discovery. Core requires [explicit registration/observation](../../docs/core.md).

Await optional polyfills before dynamically importing `/auto`, then await `startAutoLoader()` for registration. See
[polyfill bootstrap](../../docs/polyfills.md).

## Transformation and cancellation probes

**Mount transformation probe** enables trusted scripts, scoped CSS, slots, and a preserved input. Edit
`components/transform-card.html` or select **Reload while preserving draft**. Other templates retain normal
sanitization.

**Reload/Remove a pending request** uses an isolated abort-aware transport to verify final-owner cancellation and
stale-content exclusion. `?polyfills=1&fallback=1` gates startup and forces the self-hosted ShadyDOM demo.
