# Accessibility and debugging

Use the [CLI](#headless-route-audits) to check rendered pages in CI,
[audit a component](#run-the-basic-accessibility-audit) in the browser, or [open the debugger](#inject-the-debugger) to
trace a failed load. These tools are opt-in. The [accessibility example](../examples/a11y/README.md) lets you introduce
and fix known issues.

## Headless route audits

From the root of a project with [ACL installed](../README.md#package-and-cli-installation), install Playwright and
Chromium. The default audit also needs `@axe-core/playwright`. For ACL-only checks, omit that package and add `--no-axe`
to the audit command.

```bash
npm install --save-dev playwright @axe-core/playwright
npx playwright install chromium
npx alpine-component-loader audit / --root public
```

The local example assumes `public/index.html`. For a running preview, replace the URL below with your own. **`--out`
replaces the report file if it exists.**

```bash
npx alpine-component-loader audit https://preview.example.com/account --format sarif --out audit.sarif
```

Repeat `--route` to select routes. Formats are `console`, `json`, `junit`, and `sarif`. `--no-axe` uses only ACL rules
and Playwright. Accessibility violations, console errors, and uncaught page errors cause a non-zero exit.

## Baselines and expiring suppressions

Review the initial report before accepting findings. **`--update-baseline` replaces the baseline** with current
unsuppressed findings and removes resolved entries. Suppressions stay in their own file. Use the same page root and
routes for future comparisons.

```bash
npx alpine-component-loader audit / --root public \
  --baseline .acl/a11y-baseline.json \
  --update-baseline
```

In CI, omit the update flag. Create the optional suppressions file shown below or omit `--suppressions`. The report can
still fail on expired suppressions or console and page errors during a baseline update.

```bash
npx alpine-component-loader audit / --root public \
  --baseline .acl/a11y-baseline.json \
  --suppressions .acl/a11y-suppressions.json \
  --format sarif \
  --out reports/a11y.sarif
```

Fingerprints normalize route path/query, engine, rule, and selector, excluding development origins/ports. With a
baseline, new unsuppressed findings, expired suppressions, and page errors fail. Reports classify findings as `new`,
`unchanged`, `suppressed`, `resolved`, or `expired`.

In the baseline file, each fingerprint identifies a normalized finding.

```json
{
    "version": 1,
    "generatedAt": "2026-07-25T00:00:00.000Z",
    "findings": {
        "Nf7jYQv3JmK8g4Yk4zlLx2qkT6oQzv7r3bL8dC9sP1A": {
            "route": "/account",
            "engine": "axe",
            "rule": "button-name",
            "selector": "#save",
            "severity": "critical",
            "remediation": "Give the button an accessible name."
        }
    }
}
```

Suppressions require an exact rule, reason, and ISO 8601 expiration. To narrow a match, include a route, engine, or
selector.

```json
{
    "suppressions": [
        {
            "rule": "color-contrast",
            "route": "/legacy",
            "engine": "axe",
            "selector": "#third-party-widget",
            "reason": "Vendor replacement tracked in APP-142",
            "expires": "2026-12-31T00:00:00Z"
        }
    ]
}
```

Use a full timestamp with seconds and a time zone, such as the example above. Choose an expiry appropriate for the
exception. To verify a fix, rerun the same routes and check for resolved findings and zero new violations.

The [accessibility example](../examples/a11y/README.md#baseline-and-suppression-workflow) includes ready-to-run baseline
and suppression files plus console/SARIF command lines.

Audits and debugging are opt-in development entries, loaded separately from the runtime.

## Run the basic accessibility audit

After the host emits `loaded`, pass its open shadow root or the host itself to `auditAccessibility()`. The browser entry
provides structural checks without an external audit engine.

```js
import { auditAccessibility } from 'alpine-component-loader/a11y';

const card = document.querySelector('profile-card');
const root = card.shadowRoot || card;
const result = await auditAccessibility(root);

console.log(`Audited in ${result.duration.toFixed(1)} ms`);
console.table(result.violations);
```

Results contain normalized `violations` and total `duration` in milliseconds.

Use the diagnostic selector to locate the affected element, then check the rule, severity, and remediation.

```js
const violation = {
    rule: 'control-name',
    severity: 'serious',
    selector: 'article > button',
    remediation: 'Provide visible text, aria-label, or aria-labelledby.',
}
```

For a synchronous array of violations, call `runBasicAccessibilityAudit(root)`.

```js
import { runBasicAccessibilityAudit } from 'alpine-component-loader/a11y';

const violations = runBasicAccessibilityAudit(document.querySelector('#fixture'));
```

Rules check names, form labels, duplicate IDs, ARIA, focusability, landmarks, and interactive nesting. They do not
establish full accessibility conformance.

## Observe loaded components

Install the observer before loading components. It audits after normal loads and development reloads. By default it
waits 50 ms and does not log findings. This example enables logging.

```js
import AlpineComponentLoader from 'alpine-component-loader';
import { observeAccessibility } from 'alpine-component-loader/a11y';

const observer = observeAccessibility(AlpineComponentLoader, {
    debounce: 50,
    logFindings: true,
});

document.addEventListener('acl:a11y', event => {
    const { tag, violations, duration } = event.detail;
    console.log(tag, violations.length, duration);
});
```

The observer keeps the latest result for each host it audits, including hosts with open shadow roots and those using
Light DOM.

```js
const card = document.querySelector('profile-card');
const immediate = await observer.audit(card);
const latest = observer.getResults(card);

console.assert(immediate === latest);
```

During teardown, disconnect the observer to release listeners and pending work.

```js
observer.disconnect();
```

New audits supersede stale results. Auditor failures do not affect rendering.

Use the observer controller to run audits and retrieve results.

| Member                | Result                                                                                        |
| --------------------- | --------------------------------------------------------------------------------------------- |
| `audit(element)`      | Resolve to a result or `null` for a missing host, disconnected observer, or superseded audit. |
| `getResults(element)` | Return the last completed result for an element, or `null`.                                   |
| `disconnect()`        | Remove owned document listeners and cancel pending observer behavior.                         |
| `loader`              | The loader class supplied to `observeAccessibility()`.                                        |

## Supply a custom auditor

Load your own audit engine first. This example assumes `axe` is available and uses the `card` and `auditAccessibility`
from the basic audit. A custom auditor can replace the built-in checks or extend them by calling `basic(root)`.

```js
const auditor = async (root, { basic }) => {
    const builtIn = basic(root);
    const axeResult = await axe.run(root);
    const axeViolations = axeResult.violations.flatMap(violation =>
        violation.nodes.map(node => ({
            rule: violation.id,
            severity: violation.impact ?? 'moderate',
            selector: node.target.join(' '),
            remediation: violation.help,
        })),
    );

    return [...builtIn, ...axeViolations];
};

const result = await auditAccessibility(card.shadowRoot || card, { auditor });
```

Results accept ACL fields (`rule`, `severity`, `selector`, `remediation`) or common engine fields (`id`, `impact`,
`target`, `help`). Applications load/configure Axe or other engines.

## Mount the floating scanner

Mount one scanner per document. A second mount throws until you call `destroy()` on the first controller. The
`/a11y-scanner` entry adds a launcher and modal results panel.

```js
import { mountAccessibilityScanner } from 'alpine-component-loader/a11y-scanner';

const scanner = mountAccessibilityScanner({
    root: document,
    concurrency: 4,
    button: {
        bottom: 16,
        right: 16,
    },
});
```

Configure the scanner when you mount it.

| Option        | Default               | Contract                                           |
| ------------- | --------------------- | -------------------------------------------------- |
| `root`        | `document`            | Document, element, or open shadow root to scan.    |
| `auditor`     | built-in rules        | Optional application auditor.                      |
| `concurrency` | `4`                   | Positive bound for component audits.               |
| `button`      | bottom-right defaults | Launcher placement and companion-selector offsets. |

Use `scan()` for a background audit or `open()` to show the panel with the same result.

```js
const result = await scanner.scan();
console.log(result.componentCount, result.violationCount, result.errorCount);

await scanner.open();
scanner.close();
console.log(scanner.getResult());
```

The scanner discovers active Light DOM and open Shadow DOM components, bounds concurrency, and isolates failures. The
modal traps focus and restores previous focus on close.

When finished, destroy the scanner to remove its UI and listeners.

```js
scanner.destroy();
```

After destruction, scan/open calls reject. Mount a new scanner to restart tooling.

Use these methods on the scanner controller.

| Member        | Result                                                       |
| ------------- | ------------------------------------------------------------ |
| `scan()`      | Audit without opening the modal.                             |
| `open()`      | Audit as needed, open the modal, and return the page result. |
| `close()`     | Close the modal and restore focus.                           |
| `getResult()` | Return the latest page result or `null`.                     |
| `destroy()`   | Permanently remove UI, listeners, and owned work.            |

## Inject the debugger

Import your active loader and inject the debugger. The overlay shows lifecycle and request activity, cache and data
diagnostics, snapshots, and diffs. It also provides reload and cache controls and virtualized lists.

```js
import AlpineComponentLoader from 'alpine-component-loader';
import ACLDebugger from 'alpine-component-loader/debugger';

ACLDebugger.inject(AlpineComponentLoader);
await AlpineComponentLoader.toggleDebug();
```

Call `toggleDebug()` again to stop it. Injection replaces the loader’s diagnostic stub. Importing alone does not modify
the page.

You can also provide a keyboard-accessible control in your app.

```html
<button id="toggle-acl-debugger" type="button">Toggle component debugger</button>
```

```js
document.querySelector('#toggle-acl-debugger').addEventListener('click', () => {
    void AlpineComponentLoader.toggleDebug();
});
```

The overlay is for local development. Review retention, UI, and authorization before exposing it to end users.

## Create diagnostic snapshots

Capture a snapshot even when the overlay is closed.

```js
import {
    createComponentSnapshot,
    createDiagnosticSnapshot,
    diffDiagnosticSnapshots,
} from 'alpine-component-loader/debugger';

const before = createDiagnosticSnapshot(AlpineComponentLoader);
const component = createComponentSnapshot(document.querySelector('profile-card'));

await document.querySelector('profile-card').reload({ preserveState: true });

const after = createDiagnosticSnapshot(AlpineComponentLoader);
const changes = diffDiagnosticSnapshots(before, after);

console.log(component, changes);
```

`ACLDebugger.getSnapshot(AlpineComponentLoader)` uses an active debugger or builds a static snapshot.

Version-one snapshots include generation metadata, sanitized configuration, tags, cache summaries, and component
diagnostics. Active debuggers may add timeline, requests, stored snapshots, and selection.

## Redaction

Exports redact credential-like names and sensitive URL queries. Use the helper to redact any application data you add.

```js
import { redactDiagnostics } from 'alpine-component-loader/debugger';

const safe = redactDiagnostics({
    url: '/api/profile?token=EXAMPLE_ONLY',
    authorization: 'Bearer EXAMPLE_ONLY',
    status: 'failed',
});
```

ACL excludes fetched payloads and persistence contents. Attached state, DOM text, screenshots, or logs may still be
sensitive. Review reports before sharing.

## Limits of automated tools

Supplement automated results with these manual checks.

- Keyboard-only and switch-device testing.
- Screen-reader testing across supported browser/assistive-technology combinations.
- Contrast checks across all component states and themes.
- Zoom, reflow, reduced-motion, localization, and right-to-left testing.
- Product-specific focus order, announcements, instructions, and error recovery.
- Testing with disabled users.

Findings guide remediation without certifying conformance. Include component audits and page-level checks in testing.

For structured local metrics and redaction guarantees see [Observability](observability.md). For lifecycle cleanup see
[Lifecycle, events, and dynamic components](lifecycle.md).
