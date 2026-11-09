export function getSafeValue<T>(context: any, key: string, defaultValue: T): T {
    return context.get(key) ?? defaultValue;
}