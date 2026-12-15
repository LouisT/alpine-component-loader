# Accessibility auditing example

Inspect a Shadow DOM component with automatic audits, a scanner dialog, a custom asynchronous rule, and the ACL
debugger.

## Run the interactive audit

From the repository root, [install the development dependencies](../README.md#run-an-example) and run the following
commands.

```bash
npm run build
npm run example:a11y
```

Open <http://127.0.0.1:4173/>. Start with the default URL so automatic auditing and the scanner are active. The clean
page uses `core.min.js`. For on-demand loading, see [manual activation](#manual-activation-and-runtime-accessibility).

1. **Introduce issues** adds 18 built-in violations and one custom ownership violation.
2. Confirm that the status reads **19 violations**. Inspect results and the latest `acl:a11y` event.
3. **A11y Audit** scans all active components.
4. **Open debugger** records a fresh audit. Select `<a11y-demo-card>` to inspect its Accessibility panel.
5. **Fix issues** returns to zero violations.

For a static copy, `npm run stage -- a11y` replaces `_site/` after a successful build and capture. The staged page uses
`/examples/a11y/`, direct minified imports, and the repository's Alpine pin. Additional
[staging selections](../README.md#static-deployment-artifacts) share the runtime and catalog.

## Connect an application rule

The automatic observer combines basic rules with an async application rule. Supply `runApplicationRules` for your own
application or see [app.js](app.js) for the demo's auditor.

```javascript
const audits = ACLA11y.observe(AlpineComponentLoader, {
    debounce: 0,
    logFindings: false,
    async auditor(root, { basic }) {
        return [...basic(root), ...(await runApplicationRules(root))];
    },
});
```

Call `audits.disconnect()` when the application no longer needs automatic audits.

Use the same custom auditor in the scanner.

```javascript
const scanner = ACLA11yScanner.mount({ auditor: applicationAuditor });
```

Call `scanner.destroy()` to remove its button, modal, and listeners.

## Headless CI audit

The repository dependencies include Playwright and the axe integration. Install Chromium with
`npm run playwright:install -- chromium` if needed. Run the local CLI from the repository root. These commands start
their own server. The equivalent installed command is `npx alpine-component-loader audit`.

```bash
node ./bin/alpine-component-loader.mjs audit / \
  --root examples/a11y \
  --format sarif \
  --out test-results/a11y.sarif
```

The clean page passes. Use `--route` for more pages, `--format` for console/JSON/JUnit/SARIF, or `--no-axe` for ACL-only
rules. Page errors affect the report and exit status.

## Baseline and suppression workflow

Review findings before updating the [baseline](acl-a11y-baseline.json). The
[suppression file](acl-a11y-suppressions.json) shows a scoped, expiring exception. The following command **replaces the
baseline**. Run it only after reviewing the results.

```bash
node ./bin/alpine-component-loader.mjs audit / \
  --root examples/a11y \
  --baseline examples/a11y/acl-a11y-baseline.json \
  --suppressions examples/a11y/acl-a11y-suppressions.json \
  --update-baseline
```

For CI, keep the same files and omit `--update-baseline`.

```bash
node ./bin/alpine-component-loader.mjs audit / \
  --root examples/a11y \
  --baseline examples/a11y/acl-a11y-baseline.json \
  --suppressions examples/a11y/acl-a11y-suppressions.json \
  --format sarif \
  --out test-results/a11y.sarif
```

CI fails on new unsuppressed findings, expired suppressions, or page errors. Fingerprints normalize route, engine, rule,
and selector. Suppressions need a reason and ISO expiry. Reports classify new, unchanged, suppressed, resolved, and
expired findings.

## Startup entry and fallback APIs

`app.js` uses core and explicit registration. Audit/debugger entries share its default loader. See
[core startup](../../docs/core.md).

For fallback APIs, await `loadPolyfills()` before dynamically importing `app.js`. See
[polyfill bootstrap and CSP](../../docs/polyfills.md).

## Manual activation and runtime accessibility

`?tools=manual` renders first, then loads tools through **Run audit**, **Activate scanner**, and **Open debugger**.
Default startup enables automatic audits and the scanner. Teardown releases both.

Experiments cover announcements, retry, scheduling, and pooled subscriptions while retaining keyboard focus.
`?polyfills=1` runs the self-hosted bootstrap before Alpine/application code.
