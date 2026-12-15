// Select only native browser exports and retain package order within each delivery group
export const browserPackageEntries = (manifest, { first = [], last = [] } = {}) => {
    const name = String(manifest.name || ''),
        entries = [],
        order = [...first, '', ...last];
    if (!name) throw new TypeError('package.json must define a package name.');
    // Server entries and package metadata have no browser URL
    for (const [subpath, definition] of Object.entries(manifest.exports || {})) {
        const target = typeof definition === 'string' ? definition : definition?.import;
        if (typeof target !== 'string' || !target.startsWith('./dist/') || !target.endsWith('.js')) continue;
        const specifier = subpath === '.' ? name : name + subpath.slice(1);
        entries.push([specifier, target.slice('./dist/'.length)]);
    }
    if (!entries.some(([specifier]) => specifier === name))
        throw new TypeError('package.json must expose the browser distribution root.');
    // Only reorder explicitly requested groups, including their nested entry points
    const rank = ([specifier]) => {
        const group = specifier.slice(name.length + 1).split('/')[0] || '.';
        return order.indexOf(order.includes(group) ? group : '');
    };
    return entries.sort((left, right) => rank(left) - rank(right));
};
