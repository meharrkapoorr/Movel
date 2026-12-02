const day = 24 * 60 * 60 * 1000;

function workDateOffset(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
    const input = new Date(value);
    if (isNaN(input) || input.toISOString().slice(0, 10) !== value) return NaN;
    const now = new Date();
    const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    return (input.getTime() - today) / day;
}

module.exports = workDateOffset;
