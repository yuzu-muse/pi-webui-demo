// React Query cache policy for Pi WebUI.
//
// Everything Pi serves comes from disk files or a local backend, so reads
// are cached aggressively and freshness comes from explicit invalidation:
// every mutation lists the keys it affects below, and a settled run
// invalidates the live keys. Only the health probe and the ~1s session poll
// bypass this cache. Disk-backed queries do not refetch on window focus;
// the invalidation paths are the source of truth.

import type { QueryClient } from "@tanstack/react-query";

export const CACHE = {
  projects: {
    staleTime: 5 * 60_000,
    gcTime: 60 * 60_000,
    refetchOnWindowFocus: false,
  },
  recent: {
    staleTime: 2 * 60_000,
    gcTime: 30 * 60_000,
    refetchOnWindowFocus: false,
  },
  sessionEntries: {
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
    refetchOnWindowFocus: false,
  },
  models: {
    staleTime: 10 * 60_000,
    gcTime: 60 * 60_000,
    refetchOnWindowFocus: false,
  },
  settings: {
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
    refetchOnWindowFocus: false,
  },
  uiState: {
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
    refetchOnWindowFocus: false,
  },
  contextFiles: {
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
    refetchOnWindowFocus: false,
  },
  files: { staleTime: 2 * 60_000, gcTime: 10 * 60_000 },
  gitDiff: { staleTime: 30_000, gcTime: 10 * 60_000 },
  stats: { staleTime: 30_000, gcTime: 10 * 60_000 },
  piState: { staleTime: 15_000, gcTime: 5 * 60_000 },
} as const;

export const queryKeys = {
  health: ["health"] as const,
  projects: ["projects"] as const,
  recent: ["recent"] as const,
  entries: (file: string) => ["session-entries", file] as const,
  models: (cwd: string) => ["models", cwd] as const,
  piState: (cwd: string) => ["pi-state", cwd] as const,
  settings: (cwd: string) => ["settings", cwd] as const,
  uiState: (key: string) => ["ui-state", key] as const,
  files: (cwd: string, q: string | null) => ["files", cwd, q] as const,
  gitDiff: (cwd: string) => ["git-diff", cwd] as const,
  stats: (cwd: string) => ["stats", cwd] as const,
  contextFiles: (cwd: string) => ["context-files", cwd] as const,
};

export type CacheQueryKey = readonly unknown[];
type Invalidator = Pick<QueryClient, "invalidateQueries">;

export async function invalidateKeys(
  client: Invalidator,
  keys: readonly CacheQueryKey[],
): Promise<void> {
  await Promise.all(
    keys.map((queryKey) => client.invalidateQueries({ queryKey })),
  );
}

export async function invalidateEverything(client: Invalidator): Promise<void> {
  await client.invalidateQueries();
}

/** Keys affected by a prompt or by adopting a newly created session file. */
export function keysForPrompt(
  cwd: string,
  file: string | null,
): CacheQueryKey[] {
  return [
    queryKeys.projects,
    queryKeys.recent,
    queryKeys.piState(cwd),
    queryKeys.stats(cwd),
    queryKeys.gitDiff(cwd),
    ...(file ? [queryKeys.entries(file)] : []),
  ];
}

/** Keys affected by steer, follow-up, stop or compaction on a live session. */
export function keysForRunControl(
  cwd: string,
  file: string | null,
): CacheQueryKey[] {
  return [
    queryKeys.piState(cwd),
    queryKeys.stats(cwd),
    ...(file ? [queryKeys.entries(file)] : []),
  ];
}

/** A settings save can change defaults for every cwd, so use key prefixes. */
export function keysForSettingsSave(): CacheQueryKey[] {
  return [["settings"], ["models"], ["pi-state"], ["projects"], ["recent"]];
}
