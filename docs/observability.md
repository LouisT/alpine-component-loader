# Observability

Use `subscribe()` to follow live activity, `getMetrics()` to inspect retained records, and
[exporters](#optional-batching-and-vendor-adapters) to send selected telemetry to an application endpoint. ACL keeps
metrics local unless you attach a transport.

## Quick start

In the [browser setup](../README.md#quick-start), configure the loader before registering components. Retention defaults
to `false`. With an options object, the default buffer holds 200 records, performance marks are off, and diagnostics use
the console. This example turns console logging off.

```js
import AlpineComponentLoader from 'alpine-component-loader';

AlpineComponentLoader.config({
    observability: {
        bufferSize: 200,
        performanceMarks: false,
        logger: false,
    },
});
```

Subscribe before starting a load. This listener logs only errors. Keep the subscription active until teardown.

```js
const unsubscribe = AlpineComponentLoader.subscribe(record => {
    if (record.severity === 'error') {
        console.error(record.type, record.phase, record.detail);
    }
});

// During teardown, call unsubscribe().
```

After a host finishes loading, check `AlpineComponentLoader.getMetrics().totals.loadend`. If totals are empty, check
that you configured the same loader before the load. Subscriptions receive records even without retention.
`observability` controls counters, durations, recent records, performance marks, and logging.

## Record shape

A component load can produce a record like this. Sequence numbers, timings, and request IDs vary.

```js
const record = {
    sequence: 17,
    timestamp: 1760000000000,
    type: 'loadend',
    severity: 'info',
    tagName: 'profile-card',
    phase: 'component',
    requestId: 'profile-card:component:1',
    duration: 23.4,
    status: null,
    detail: { /* redacted event-specific data */ },
}
```

- `sequence` is monotonic for the current loader process.
- `timestamp` is wall-clock milliseconds.
- `type`, `phase`, `severity`, and nullable `tagName` describe the operation.
- `requestId` correlates start/end work when available.
- `duration` and `status` are normalized top-level values when supplied.
- `detail` contains the remaining redacted context.

Records cover loading, hydration, prefetch, cache/revalidation, and errors. Internal warnings/errors use `diagnostic`
records.

## Inspect metrics

Call `getMetrics()` to get a redacted copy of the retained state.

```js
const snapshot = AlpineComponentLoader.getMetrics();

console.table(snapshot.totals);
console.table(snapshot.durations);
console.table(snapshot.recent.slice(-10));
```

The following example shows the aggregate fields with an empty recent-record buffer.

```js
const example = {
    startedAt: 1760000000000,
    totals: { loadstart: 4, loadend: 4 },
    durations: {
        loadend: { count: 4, total: 80, min: 12, max: 31, average: 20 },
    },
    recent: [],
}
```

Snapshots include `startedAt`, `totals`, `durations`, and `recent`. Only finite durations are aggregated. `bufferSize`
bounds recent records without limiting counters or aggregates. Set it to `0` to retain aggregates only. The snapshot
redactor limits arrays to 50 items, including `recent`. For a continuous stream, use `subscribe()`.

Reset metrics while keeping subscribers connected.

```js
AlpineComponentLoader.clearMetrics();
```

Resetting clears totals, durations, and recent records and refreshes `startedAt`. Sequence numbers remain monotonic.

## Logging

Diagnostics default to matching console methods. Set `logger: false` to keep records without sending them to the
console.

```js
AlpineComponentLoader.config({
    observability: {
        bufferSize: 100,
        logger: false,
    },
});
```

Supply a function to receive every diagnostic record. The following two alternatives assume an application logging
service named `applicationLog`.

```js
AlpineComponentLoader.config({
    observability: {
        logger(record) {
            applicationLog.write({
                level: record.severity,
                message: record.detail.message,
                component: record.tagName,
                error: record.detail.error,
            });
        },
    },
});
```

You can also supply a method for each log level.

```js
AlpineComponentLoader.config({
    observability: {
        logger: {
            debug: record => applicationLog.debug(record),
            info: record => applicationLog.info(record),
            warn: record => applicationLog.warn(record),
            error: record => applicationLog.error(record),
        },
    },
});
```

Subscriber and logger exceptions cannot fail component loads or block other listeners.

`logger` accepts `false`, a function, or an object with optional `debug`, `info`, `warn`, and `error` methods. Level
methods receive matching severities only.

## Optional batching and vendor adapters

Review [redaction](#redaction-guarantees) before sending records. Provide an endpoint that accepts a JSON object
containing `version: 1` and a `records` array. Attach the exporter to the loader whose activity you want to send.

```js
import {
    connectExporter,
    createBeaconExporter,
} from 'alpine-component-loader/observability-exporters';

const exporter = createBeaconExporter({
    url: '/telemetry/acl',
    batchSize: 20,
    flushInterval: 5000,
    maxQueue: 200,
    retries: 2,
});

const connection = connectExporter(AlpineComponentLoader, exporter);

// Route/application teardown:
await connection.dispose();
```

Pass your `send(records)` function and queue settings to `createBatchExporter()`.

| Option          | Default      | Contract                                                                  |
| --------------- | ------------ | ------------------------------------------------------------------------- |
| `batchSize`     | `20`         | Positive records per delivery attempt.                                    |
| `flushInterval` | `5000`       | Non-negative timer interval in milliseconds. `0` disables timed flushing. |
| `maxQueue`      | `200`        | Positive retained-record bound. Oldest queued records are dropped first.  |
| `retries`       | `2`          | Non-negative retries after a failed send.                                 |
| `retryDelay`    | `250`        | Initial exponential retry delay in milliseconds.                          |
| `target`        | `globalThis` | Optional `EventTarget` that owns the `pagehide` flush listener.           |

`createBeaconExporter()` requires `url`. For each batch it tries `sendBeacon` when available and no custom `headers` are
set. If beacon delivery is unavailable or declined, it uses a keepalive POST through `fetch`. You can supply `navigator`
and `fetch` implementations. The queue flushes on batch size, timer, or `pagehide`.

`flush()` attempts delivery. If retries are exhausted, the active queue restores the batch subject to `maxQueue` and
stops that flush. A resolved flush does not prove receipt. Check your endpoint for delivery. `connection.dispose()`
unsubscribes, removes listeners, and attempts final delivery.

For an existing transport, use the generic queue.

```js
import {
    connectExporter,
    createBatchExporter,
} from 'alpine-component-loader/observability-exporters';

const exporter = createBatchExporter({
    batchSize: 50,
    flushInterval: 10_000,
    maxQueue: 500,
    retries: 3,
    retryDelay: 250,
    async send(records) {
        await applicationTelemetry.writeBatch(records);
    },
});

const connection = connectExporter(AlpineComponentLoader, exporter);
await connection.flush();
```

`maxQueue` bounds retained records. Failed sends follow the configured retry policy. Exporter errors stay isolated from
component work.

Pass your own clients to the vendor adapters. ACL adds no SDK dependencies.

```js
import {
    createOpenTelemetryExporter,
    createSentryExporter,
} from 'alpine-component-loader/observability-exporters';

const otel = createOpenTelemetryExporter({ tracer, meter, logger });
const sentry = createSentryExporter({ client: Sentry });

const otelConnection = connectExporter(AlpineComponentLoader, otel);
const sentryConnection = connectExporter(AlpineComponentLoader, sentry);
```

OpenTelemetry accepts tracer, meter, and logger objects. Its `maxSpans` defaults to 200. Dispose both connections during
teardown. Sentry captures errors as messages and other records as breadcrumbs. Calls are isolated from component work
and receive the same redacted records as `subscribe()`.

## Performance measures

To mirror related start and end records in the Performance API, enable `performanceMarks`.

```js
AlpineComponentLoader.config({
    observability: {
        bufferSize: 200,
        performanceMarks: true,
    },
});

const observer = new PerformanceObserver(list => {
    for (const entry of list.getEntriesByType('measure')) {
        if (entry.name.startsWith('acl:')) console.log(entry.name, entry.duration);
    }
});

observer.observe({ type: 'measure', buffered: true });
```

Request IDs correlate measures with application entries. Marks are cleared after measurement. Unsupported or rejected
instrumentation does not interrupt loading.

Disconnect each observer when you finish using it.

```js
observer.disconnect();
```

## Redaction guarantees

ACL recursively redacts structured detail before storing it, notifying subscribers, or logging it.

- Credential-like keys such as authorization, cookie, password, secret, token, and API key are replaced.
- Request bodies, payloads, props, and persistence fields are replaced.
- For parsable strings in URL or source fields, ACL masks the query string and preserves paths and fragments.
- Errors are reduced to name, message, code, phase, status, and retryability.
- Arrays are bounded and circular references are replaced.

Keep payloads, raw headers, stored values, credentials, and user data out of application logs. Review error messages,
free text, URL paths, and fragments before exporting. Field-based redaction cannot identify every sensitive string.

## DOM events versus observability records

Many operations produce both a document event and a corresponding observability record.

```js
document.addEventListener('acl:prefetchskip', event => {
    updateNetworkHint(event.detail.reason);
});

const unsubscribe = AlpineComponentLoader.subscribe(record => {
    if (record.type === 'prefetchskip') aggregatePrefetchSkip(record.detail.reason);
});
```

Use DOM events for UI behavior and subscriptions/metrics for diagnostics. Component events may bubble through the
document.

## Debugger integration

Use the optional debugger to inspect loader state, activity, and snapshots.

```js
import ACLDebugger from 'alpine-component-loader/debugger';

ACLDebugger.inject(AlpineComponentLoader);
await AlpineComponentLoader.toggleDebug();
```

Debugger exports apply additional redaction to timeline and request activity. Raw fetched or persisted values are
excluded.

Use the debugger for interactive inspection and `getMetrics()` for local summaries. Neither sends data automatically.

## Operational guidance

- Bound `bufferSize` and application logger buffers.
- Unsubscribe temporary tools after use.
- Enable performance marks when profiling.
- Clear metrics between repeatable scenarios.
- Local metrics do not guarantee delivery or serve as billing/security audit data.

For interactive inspection see [Accessibility and debugging](accessibility-and-debugging.md). For errors and cache
remedies see [API reference and troubleshooting](api.md).
