import type { Entry } from "./session";
import { str } from "./session";

export function mergeSessionEntries(
  current: Entry[],
  incoming: Entry[],
): Entry[] {
  const merged = [...current];
  const positions = new Map<string, number>();
  for (let index = 0; index < merged.length; index += 1) {
    const id = str(merged[index]?.id);
    if (id && !positions.has(id)) positions.set(id, index);
  }
  for (const entry of incoming) {
    const id = str(entry.id);
    if (!id) {
      merged.push(entry);
      continue;
    }
    const position = positions.get(id);
    if (position === undefined) {
      positions.set(id, merged.length);
      merged.push(entry);
    } else {
      merged[position] = entry;
    }
  }
  return merged;
}
