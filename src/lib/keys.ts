// Stable React keys for value lists that can reorder or filter.
// Identical values get an occurrence suffix so sibling keys stay unique.

export function withStableKeys<T>(
  values: readonly T[],
  identify: (value: T) => string,
) {
  const seen = new Map<string, number>();
  return values.map((value) => {
    const id = identify(value);
    const occurrence = seen.get(id) ?? 0;
    seen.set(id, occurrence + 1);
    return { value, key: occurrence === 0 ? id : `${id}\u0000${occurrence}` };
  });
}
