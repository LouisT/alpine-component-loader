# Security and Trusted Types

Treat templates as application code. ACL sanitizes browser and server-rendered markup by default, but Alpine directives,
styles, and custom elements remain active. Use trusted template sources and keep untrusted values in data. Report
vulnerabilities privately through the [security policy](../SECURITY.md).

URL templates, selectors, declarative templates, and inline definitions all use the configured rendering policy. For
example, this definition uses the defaults.

```js
AlpineComponentLoader.define('safe-inline-card', {
    template: '<article><h2>Hello</h2><slot></slot></article>',
});
```

Inline strings are parsed as detached content through the effective Trusted Types policy. Sanitization and
`executeScripts` rules still apply.

[`/core`](core.md) uses the same security contracts. The [polyfill entry](polyfills.md) injects upstream classic scripts
using `trustedTypesPolicy.createScriptURL()` and `nonce`. Component parsing uses a separate method,
`security.trustedTypesPolicy.createHTML()`. CSP must allow nested bundle scripts and ShadyCSS styles. ShadyCSS receives
sanitized content.

## Default sanitization

The browser sanitizer checks descendants and nested `<template>` content. It removes the following items.

- HTML and SVG `<script>` elements.
- Inline event-handler attributes such as `onclick`.
- `<base>` and refresh `<meta http-equiv="refresh">` elements.
- `srcdoc`.
- Executable `javascript:`, `vbscript:`, and executable HTML/SVG data URLs.
- The entire `srcset` attribute if any candidate fails a URL check.

URL checks cover navigation, media, forms, objects, and SVG through the attributes `href`, `src`, `xlink:href`,
`action`, `formaction`, `poster`, and `data`.

You can still use Alpine directives, ordinary `data-*` and ARIA attributes, styles, SVG, and custom elements.

```html
<article x-data="{ open: false }">
    <button type="button" @click="open = !open" :aria-expanded="open">Details</button>
    <p x-show="open">Safe Alpine behavior remains declarative.</p>
</article>
```

Checks normalize control characters, whitespace, casing, and decoded entities. Obfuscated executable URLs are rejected
before application policy.

## Add a URL allowlist

Use `security.urlPolicy` to further restrict URLs in the attributes checked by the built-in sanitizer. The example
allows the page origin and one example CDN. Substitute your trusted origin. Review template sources, external scripts,
and data endpoints separately.

```js
AlpineComponentLoader.config({
    security: {
        urlPolicy(value, { element, attribute, tagName }) {
            const url = new URL(value, location.origin);
            const allowedOrigin = url.origin === location.origin || url.origin === 'https://cdn.example.com';

            if (!allowedOrigin) {
                console.warn(`Blocked ${attribute} on ${element.localName} in <${tagName}>`);
            }
            return allowedOrigin;
        },
    },
});
```

`false` or an exception removes the attribute. Custom policy cannot restore executable URLs rejected by ACL. Resolve
relative URLs against a trusted base.

## Trusted Types

If your Content Security Policy (CSP) enforces
[Trusted Types](https://developer.mozilla.org/en-US/docs/Web/API/Trusted_Types_API), provide a policy that your
application owns and that the page permits. The example assumes `sanitizeTemplateHTML` is your reviewed HTML
transformation and that CSP permits the policy name `acl`.

```js
const policy = trustedTypes.createPolicy('acl', {
    createHTML: (html) => sanitizeTemplateHTML(html),
});

AlpineComponentLoader.config({
    security: { trustedTypesPolicy: policy },
});
```

ACL uses the policy output for HTML parsing, then applies the configured sanitizer. Keep the policy name and
implementation under application control.

Parsing blocked by Trusted Types without a configured policy reports `ACL_TRUSTED_TYPES_REQUIRED` with phase `sanitize`.

The `security` fields are `trustedTypesPolicy` for HTML parsing and `urlPolicy` for URL restrictions after
executable-protocol checks.

## Custom sanitizer

**A custom sanitizer replaces the built-in browser sanitizer for that definition.** It owns removal of scripts,
handlers, `srcdoc`, refresh and base elements, and executable URLs, including in nested templates. Returned HTML goes
through Trusted Types parsing without another built-in sanitization pass.

The callback receives a detached `DocumentFragment` and context. It may mutate the fragment, return a node or fragment,
or return HTML. In this example, supply a reviewed `sanitizeFragment` implementation that enforces your full policy
before adding application-specific rules.

```js
await AlpineComponentLoader.define('profile-card', '/components/profile-card.html', {
    async sanitize(fragment, context) {
        const clean = await sanitizeFragment(fragment, context);
        clean.querySelectorAll('[data-private]').forEach((node) => node.remove());
        clean.querySelectorAll('a[target="_blank"]').forEach((link) => {
            link.rel = 'noopener noreferrer';
        });
        return clean;
    },
});
```

Context includes `el`, `root`, `props`, and `tagName`. URL policy also receives `element` and `attribute`. Treat context
as read-only and limit mutations to the detached fragment.

## Sanitization and script execution are separate

Configure `sanitize` and `executeScripts` independently.

- With default sanitization, scripts are removed before rendering.
- With `executeScripts: false` (the default), any script left by a custom sanitizer is also removed.
- A script executes only when it survives the selected sanitizer and `executeScripts: true` recreates it in the rendered
  root.

**Do not use the following opt-out with user-authored, remote, or tenant-controlled templates.** Prefer application
modules, Alpine data registrations, and reviewed `externalScripts` dependencies. The example disables sanitization and
enables template scripts for a trusted local widget.

```js
await AlpineComponentLoader.define('trusted-vendor-widget', '/trusted/widget.html', {
    sanitize: false,
    executeScripts: true,
});
```

## CSP-compatible components

Use the [Alpine CSP build](https://alpinejs.dev/advanced/csp) when your policy requires it. Register behavior in an
application module before `Alpine.start()` or during `alpine:init` and reference it by name in the template.

```js
Alpine.data('profileCard', () => ({
    open: false,
    toggle() {
        this.open = !this.open;
    },
}));
```

```html
<article x-data="profileCard">
    <button type="button" @click="toggle">Toggle</button>
    <p x-show="open">Profile details</p>
</article>
```

Deliver nonces/integrity through application assets or supported descriptors. Avoid `unsafe-inline`, executable template
URLs, and dynamic code construction.

ACL respects page CSP. Strict CSP adds a boundary around templates, modules, assets, and API connections.

## SSR and hydration parity

SSR applies equivalent executable-markup checks to templates and slot HTML, removing scripts, handlers, base/refresh
elements, `srcdoc`, and executable URLs.

```js
import { createSSRRenderer } from 'alpine-component-loader/ssr';

const appOrigin = 'https://app.example.com';
const renderer = createSSRRenderer({
    manifest,
    root,
    security: {
        urlPolicy(value) {
            const url = new URL(value, appOrigin);
            return url.origin === appOrigin || url.origin === 'https://cdn.example.com';
        },
    },
});
```

Replace the example origins with your application and asset origins. Use the same rules on the server and client. The
browser applies the configured sanitizer to hydrated content before initializing Alpine.

SSR URL policy receives serializable element and attribute names. Shared policies should use names and URLs so they can
run without browser APIs.

## Repository security automation

After [repository setup and build](../README.md#develop-from-a-checkout), run the following checks from the repository
root. The dependency audit needs registry access. The parity test requires Chromium, available with
`npm run playwright:install -- chromium`.

```bash
npm run security:static
npm run security:audit
npx playwright test tests/sanitizer-parity.spec.js --project=chromium
```

Static checks scan `src/`, `server/`, and `bin/` for dynamic code and unsafe parsing. Seeded property tests compare
browser/SSR sanitizer output for executable markup, SVG, nested templates, unusual quoting, and malformed HTML.

[CI](../.github/workflows/ci.yml) runs static checks and browser tests on pull requests, pushes to `main`, and manual
runs. The additional security workflows use separate repository variables.

| Workflow                                                        | Behavior                                                                                                                                                                                                                      |
| --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [CodeQL](../.github/workflows/codeql.yml)                       | Runs on pull requests, pushes to `main`, and a weekly schedule. By default it retains SARIF as the `codeql-results` artifact. Set `ACL_CODEQL_UPLOAD_ENABLED=true` after enabling GitHub Advanced Security to upload results. |
| [Dependency review](../.github/workflows/dependency-review.yml) | On pull requests, the workflow explains when review is disabled. Set `ACL_DEPENDENCY_REVIEW_ENABLED=true` after enabling GitHub Advanced Security to run the review with a moderate severity threshold.                       |

## Failure handling

Listen for `acl:error` to catch sanitizer and Trusted Types failures.

```js
addEventListener('acl:error', (event) => {
    if (event.detail.phase === 'sanitize') {
        reportTemplateSecurityFailure(event.detail.error);
    }
});
```

Exclude templates, credentials, headers, and user data from logs. Observability/debugger exports redact credential-like
fields and sensitive queries.

## Security checklist

- Keep `sanitize: true` and `executeScripts: false` for ordinary components.
- Treat remote template hosts and custom resolvers as part of the trusted computing base.
- Use HTTPS and integrity metadata for third-party assets where practical.
- Add an application URL allowlist when templates do not need arbitrary navigation or media origins.
- Use a strict CSP and Trusted Types policy appropriate to the application.
- Regenerate and verify SSR template revisions after trusted template changes.
- Test nested `<template>` content, SVG attributes, `srcset`, slots, and fallback/loading templates.

For server-specific path and network controls see [Static SSR and hydration](ssr.md). For redaction behavior see
[Observability](observability.md).
