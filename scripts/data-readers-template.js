// Read boolean attributes using explicit false and zero spellings as opt-outs
export const readBooleanAttribute = (element, name, fallback = false) => {
    if (!element?.hasAttribute?.(name)) return fallback === true;
    const value = element.getAttribute(name);
    return value !== 'false' && value !== '0';
};

// Warn once per invalid value even when a polling loop reads the same attribute repeatedly
const invalidAttributes = new WeakMap();
// Report through the current owner so custom loggers receive the same warning
export const invalidAttribute = (element, name, fallback, owner) => {
    const raw = element.getAttribute(name),
        reported = invalidAttributes.get(element) || new Map();
    if (owner && reported.get(name) !== raw) {
        reported.set(name, raw);
        invalidAttributes.set(element, reported);
        owner._report('warn', '[ACL] Invalid ' + name + '. Using the configured default.', null, {
            tagName: element.localName,
            phase: 'config',
        });
    }
    return fallback;
};

// Read a nonnegative number with the stricter bounds used by version and jitter controls
export const readNumberAttribute = (element, name, fallback, owner) => {
    const raw = element.getAttribute(name);
    if (raw == null) return fallback;
    const value = Number(raw);
    if (
        raw.trim() &&
        Number.isFinite(value) &&
        value >= 0 &&
        (name !== 'persist-version' || (Number.isInteger(value) && value >= 1)) &&
        (name !== 'data-retry-jitter' || value <= 1)
    )
        return value;
    return invalidAttribute(element, name, fallback, owner);
};

// Share descriptor choices across definitions and live hosts
export const readEnumAttribute = (element, name, fallback, owner) => {
    const value = element.getAttribute(name);
    if (value == null) return fallback;
    return attributeChoices[name].includes(value) ? value : invalidAttribute(element, name, fallback, owner);
};
