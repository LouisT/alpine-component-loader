import { readFile } from 'node:fs/promises';
import { normalizeManifest, resolveManifestDependencyTags } from '../dist/runtime/registry.js';
import { moduleClosure } from './module-graph.mjs';

// Load a fresh graph for each generation so rebuilds never reuse stale module edges
const readGraph = async () => JSON.parse(await readFile(new URL('../dist/module-graph.json', import.meta.url), 'utf8'));
// Recognize both delivery families for explicit core entries
const entryPath = (entryUrl) =>
    entryUrl && /\/core(?:\.min)?\.js$/.test(new URL(entryUrl, 'https://acl.invalid/').pathname)
        ? 'core.js'
        : 'index.js';

// Infer only capabilities activated by explicit manifest definitions
export const selectRuntimeModules = async ({
    manifest,
    tags = [],
    groups = [],
    features = [],
    all = false,
    entryUrl,
}) => {
    // Index the validated definitions once for selection and capability inference
    const graph = await readGraph(),
        normalized = normalizeManifest(manifest),
        components = new Map(normalized.components.map((component) => [component.tagName, component])),
        roots = [...tags];
    groups.forEach((group) => {
        if (!manifest.groups?.[group]) throw new TypeError(`Unknown manifest group ${group}`);
        roots.push(...manifest.groups[group]);
    });
    if (all && !roots.length) roots.push(...normalized.order);
    roots.forEach((tag) => {
        if (!components.has(tag)) throw new TypeError(`Unknown component ${tag}`);
    });
    const selected = resolveManifestDependencyTags(normalized, roots),
        capabilities = new Set(features),
        entry = entryPath(entryUrl),
        modules = new Set([entry, 'runtime/loader.js']);
    if (selected.length) modules.add('runtime/registry.js');
    selected.forEach((tag) => {
        // Derive optional roots without importing them into the browser facade
        const component = components.get(tag),
            options = component.options || {};
        capabilities.add('component');
        if (!component.source.startsWith('#')) {
            capabilities.add('templates');
            if (options.cacheTemplates !== false) capabilities.add('cache');
        }
        if (options.data?.src || Number(options.data?.poll) > 0) capabilities.add('data');
        if (options.hydrate && options.hydrate !== 'eager') capabilities.add('hydration');
        if ((options.loading && options.loading !== 'eager') || (options.hydrate && options.hydrate !== 'eager'))
            capabilities.add('triggers');
        if (options.shadow || options.sharedStyleSheets?.length) capabilities.add('styles');
        if (options.executeScripts) capabilities.add('scripts');
        if (options.persist) capabilities.add('persistence');
        if (options.externalCss?.length || options.externalScripts?.length) capabilities.add('assets');
        if (options.form) capabilities.add('form');
        if (options.hydrationScheduler) capabilities.add('scheduler');
        if (
            options.loading === 'lazy' ||
            options.hydrate === 'visible' ||
            (Number(options.data?.poll) > 0 &&
                (options.data?.pauseWhenHidden !== false ||
                    options.data?.pauseWhenOffline !== false ||
                    options.data?.pauseWhenOffscreen))
        )
            capabilities.add('environment');
        if (options.observability) capabilities.add('observability');
        if (options.adaptivePrefetch) capabilities.add('adaptivePrefetch');
    });
    capabilities.forEach((feature) => {
        if (!graph.capabilities[feature]) throw new TypeError(`Unsupported runtime capability ${feature}`);
        graph.capabilities[feature].forEach((path) => modules.add(path));
    });
    return moduleClosure(graph, [...modules]);
};

// Match native module URL resolution including the generated minified family
export const resolveRuntimeModuleUrl = (entryUrl, path) => {
    const relativeEntry = !/^[a-z][a-z\d+.-]*:/i.test(entryUrl),
        entry = new URL(entryUrl, 'https://acl.invalid/');
    if (!/\/(?:index|core)(?:\.min)?\.js$/.test(entry.pathname))
        throw new TypeError('Runtime entryUrl must point to index(.min).js or core(.min).js');
    const url = new URL(entry.pathname.endsWith('.min.js') ? path.replace(/\.js$/, '.min.js') : path, entry);
    if (url.pathname === entry.pathname && entry.searchParams.has('acl-instance'))
        url.searchParams.set('acl-instance', entry.searchParams.get('acl-instance'));
    return relativeEntry ? `${url.pathname}${url.search}` : url.href;
};

// The graph closure already deduplicates paths and includes every eager dependency
const resolveRecords = (entryUrl, paths) =>
    paths
        .map((path) => ({
            path,
            url: resolveRuntimeModuleUrl(entryUrl, path),
        }))
        .sort((a, b) => a.url.localeCompare(b.url));

// A separate path selection can omit the public entry or its eager dependencies
export const resolveRuntimeModuleRecords = async (entryUrl, paths) =>
    resolveRecords(entryUrl, moduleClosure(await readGraph(), [entryPath(entryUrl), ...paths]));

// Use the same selection for both preload and offline builds
export const selectRuntimeModuleRecords = async (options) =>
    resolveRecords(options.entryUrl, await selectRuntimeModules(options));

// Produce explicit dependency hints without fetching or evaluating runtime capabilities
export const generateModulePreloads = async (options) => {
    // Keep the sorted delivery order in the emitted preload links
    const records = await selectRuntimeModuleRecords(options),
        urls = records.map((record) => record.url),
        // Resolve the queued operation and release its resources
        escape = (value) => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
    return {
        urls,
        html: urls.map((url) => `<link rel="modulepreload" href="${escape(url)}">`).join('\n'),
    };
};
