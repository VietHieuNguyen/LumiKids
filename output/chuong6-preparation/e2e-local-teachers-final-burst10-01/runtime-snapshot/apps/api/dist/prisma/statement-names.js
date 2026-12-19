export function createStatementNameGenerator() {
    const names = new Map();
    return (query) => {
        const key = JSON.stringify([query.sql, query.argTypes ?? []]);
        const existing = names.get(key);
        if (existing)
            return existing;
        if (names.size >= 128)
            return '';
        const name = 'lumikids_' + (names.size + 1);
        names.set(key, name);
        return name;
    };
}
//# sourceMappingURL=statement-names.js.map