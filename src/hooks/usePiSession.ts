// Deep module behind both layouts: hydration, the ~1s poll loop, send/steer,
// queue, model state, and session actions. The layouts only pass cwd/file and
// render what comes back.

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "../api";
import {
  CACHE,
  invalidateKeys,
  keysForPrompt,
  keysForRunControl,
  queryKeys,
} from "../lib/query-cache";
import {
  clearRunQueue,
  emptyRunQueue,
  enqueueRunMessage,
  type QueueMode,
  type RunQueueState,
  rollbackRunMessage,
} from "../lib/run-queue";
import type { Entry, Json, Model, ThinkingLevel } from "../lib/session";
import { str, THINKING_LEVELS } from "../lib/session";
import { mergeSessionEntries } from "../lib/session-entries";

type SendInput = { mode: "prompt" | QueueMode; message: string };

export function usePiSession(
  cwd: string,
  file: string | null,
  notice: (message: string) => void,
) {
  const queryClient = useQueryClient();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [draft, setDraft] = useState<Json | null>(null);
  const [text, setText] = useState("");
  const [textError, setTextError] = useState("");
  const [running, setRunningState] = useState(false);
  const [queue, setQueue] = useState<RunQueueState>(emptyRunQueue);
  const [fileQuery, setFileQuery] = useState<string | null>(null);

  // changing cwd clears the previous project's queue
  useEffect(() => {
    setQueue(clearRunQueue);
  }, [cwd]);

  const indexRef = useRef(0);
  const runningRef = useRef(false);
  const promptPendingRef = useRef(false);
  const fileRef = useRef(file);
  useEffect(() => {
    fileRef.current = file;
  }, [file]);
  const previousFileRef = useRef(file);
  const runningChangeRef = useRef<(value: boolean) => void>(() => {});
  const onSessionFileRef = useRef<(file: string) => void>(() => {});

  const setRunning = useCallback((value: boolean) => {
    if (runningRef.current === value) return;
    runningRef.current = value;
    runningChangeRef.current(value);
    setRunningState(value);
  }, []);

  const adoptSessionFile = useCallback((next: string) => {
    onSessionFileRef.current(next);
  }, []);

  // File changes reset the live thread. Hydration comes from the React Query
  // cache; adopting the first file merges disk entries with ones already
  // streamed, switching sessions starts from the cached (or fetched) thread.
  // A hop through Home (file null) must also reset: otherwise the previous
  // session's entries are still in state and merge into the next thread.
  const hydrationPendingRef = useRef(false);
  const entriesLenRef = useRef(0);
  useEffect(() => {
    entriesLenRef.current = entries.length;
  }, [entries.length]);
  useEffect(() => {
    const previous = previousFileRef.current;
    previousFileRef.current = file;
    if (!file || previous === file) return;
    hydrationPendingRef.current = true;
    if (previous !== null || entriesLenRef.current > 0) {
      setEntries([]);
      setDraft(null);
      indexRef.current = 0;
    }
  }, [file]);

  const entriesQuery = useQuery({
    queryKey: file ? queryKeys.entries(file) : ["session-entries", null],
    queryFn: () => api.getEntries({ file: file ?? "" }),
    enabled: Boolean(file),
    ...CACHE.sessionEntries,
  });
  const loadError = entriesQuery.error?.message ?? "";

  useEffect(() => {
    if (!file || !entriesQuery.data) return;
    const disk = entriesQuery.data.entries as Entry[];
    setEntries((prev) => {
      const byId = new Map(prev.map((entry) => [str(entry.id), entry]));
      for (const entry of disk) byId.set(str(entry.id), entry);
      return [...byId.values()];
    });
    if (hydrationPendingRef.current) {
      indexRef.current = Math.max(indexRef.current, disk.length);
      hydrationPendingRef.current = false;
    }
  }, [file, entriesQuery.data]);

  // The ~1s poll exists only while a run is live. Opening a file does one
  // probe so a run started on the other device still turns polling on.
  // a file change must restart the probe even when running is unchanged
  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;
    const tick = async (probe = false) => {
      const activeFile = fileRef.current;
      if (!activeFile || (!runningRef.current && !probe)) return;
      try {
        const data = await api.pollSession({
          file: activeFile,
          cwd,
          sinceIndex: indexRef.current,
        });
        if (cancelled) return;
        if (data.entries.length) {
          setEntries((previous) =>
            mergeSessionEntries(previous, data.entries as Entry[]),
          );
        }
        indexRef.current = data.index;
        setDraft((data.draft as Json | null) ?? null);
        const wasRunning = runningRef.current;
        setRunning(data.running);
        if (wasRunning && !data.running) {
          setQueue(clearRunQueue);
          void invalidateKeys(queryClient, keysForRunControl(cwd, activeFile));
        }
      } catch {
        // Transient poll failure: keep the thread and try again next tick.
      } finally {
        if (!cancelled && runningRef.current) {
          timer = window.setTimeout(() => void tick(), 1000);
        }
      }
    };
    if (running) {
      void tick();
      return () => {
        cancelled = true;
        if (timer !== undefined) {
          window.clearTimeout(timer);
          timer = undefined;
        }
      };
    }
    void tick(true);
    return () => {
      cancelled = true;
      if (timer !== undefined) {
        window.clearTimeout(timer);
        timer = undefined;
      }
    };
  }, [cwd, file, running, queryClient, setRunning]);

  const send = useMutation({
    mutationFn: ({ mode, message }: SendInput) => {
      if (mode === "steer") {
        setQueue((current) => enqueueRunMessage(current, mode, message));
        return api.steer({ cwd, message });
      }
      if (mode === "followUp") {
        setQueue((current) => enqueueRunMessage(current, mode, message));
        return api.followUp({ cwd, message });
      }
      return api.sendPrompt({
        cwd,
        sessionFile: fileRef.current ?? undefined,
        message,
      });
    },
    onSuccess: (response, { mode }) => {
      setText("");
      setFileQuery(null);
      const sessionFile =
        str((response as Json | undefined)?.sessionFile) || fileRef.current;
      if (mode === "prompt") {
        if (sessionFile) adoptSessionFile(sessionFile);
        setRunning(true);
      }
      void invalidateKeys(
        queryClient,
        mode === "prompt"
          ? keysForPrompt(cwd, sessionFile)
          : keysForRunControl(cwd, sessionFile),
      );
    },
    onError: (error: Error, { mode, message }) => {
      if (mode !== "prompt")
        setQueue((current) => rollbackRunMessage(current, mode, message));
      notice(error.message);
    },
  });

  // One prompt at a time, even when several key or click handlers fire for
  // the same keystroke. The ref closes the gap before React re-renders.
  const submitPrompt = useCallback(() => {
    if (promptPendingRef.current || runningRef.current) return;
    if (!text.trim()) {
      setTextError("Write a message before sending.");
      return;
    }
    setTextError("");
    promptPendingRef.current = true;
    void send
      .mutateAsync({ mode: "prompt", message: text.trim() })
      .catch(() => {})
      .finally(() => {
        promptPendingRef.current = false;
      });
  }, [send, text]);

  const stop = useMutation({
    mutationFn: () => api.stopRun({ cwd }),
    onSuccess: () => {
      setQueue(emptyRunQueue());
      setRunning(false);
      void invalidateKeys(queryClient, keysForRunControl(cwd, fileRef.current));
    },
    onError: (error: Error) => notice(error.message),
  });

  const fork = useMutation({
    mutationFn: (entryId: string) => {
      const sessionFile = fileRef.current;
      if (sessionFile === null)
        throw new Error("Open a session before forking.");
      return api.forkSession({ cwd, sessionFile, entryId });
    },
    onSuccess: (response) => {
      const next = str(
        (response as Json).sessionFile ?? (response as Json).file,
      );
      if (next) adoptSessionFile(next);
      void invalidateKeys(
        queryClient,
        keysForPrompt(cwd, next || fileRef.current),
      );
      notice("Forked into a new session.");
    },
    onError: (error: Error) => notice(error.message),
  });

  const compact = useMutation({
    mutationFn: (instructions?: string) => {
      const sessionFile = fileRef.current;
      if (sessionFile === null)
        throw new Error("Open a session before compacting.");
      return api.compactSession({
        cwd,
        sessionFile,
        customInstructions: instructions || undefined,
      });
    },
    onSuccess: () => {
      void invalidateKeys(queryClient, keysForPrompt(cwd, fileRef.current));
      notice("Compaction started. It can take a while on long sessions.");
    },
    onError: (error: Error) => notice(error.message),
  });

  const exportHtml = useMutation({
    mutationFn: () => {
      const sessionFile = fileRef.current;
      if (sessionFile === null)
        throw new Error("Open a session before exporting.");
      return api.exportSession({ cwd, sessionFile });
    },
    onSuccess: (response) =>
      notice(`Exported: ${str((response as Json).outputPath, "done")}`),
    onError: (error: Error) => notice(error.message),
  });

  const models = useQuery({
    queryKey: queryKeys.models(cwd),
    queryFn: () => api.getModels({ cwd }),
    enabled: Boolean(file),
    ...CACHE.models,
  });
  // Pi state changes only through mutations and settled runs, both of which
  // invalidate this key explicitly, so a short staleTime is safe and avoids
  // a backend round trip on every mount.
  const piState = useQuery({
    queryKey: queryKeys.piState(cwd),
    queryFn: () => api.getPiState({ cwd }),
    enabled: Boolean(file),
    ...CACHE.piState,
  });
  const fileResults = useQuery({
    queryKey: queryKeys.files(cwd, fileQuery),
    queryFn: () => api.searchFiles({ cwd, q: fileQuery ?? "" }),
    enabled: fileQuery !== null,
    ...CACHE.files,
  });

  const setModel = useMutation({
    mutationFn: (value: string) => {
      const [provider, ...rest] = value.split("/");
      return api.setModel({
        cwd,
        provider: provider ?? "",
        modelId: rest.join("/"),
      });
    },
    onSuccess: () => void invalidateKeys(queryClient, [queryKeys.piState(cwd)]),
    onError: (error: Error) => notice(error.message),
  });
  const setThinking = useMutation({
    mutationFn: (level: ThinkingLevel) => api.setThinking({ cwd, level }),
    onSuccess: () => void invalidateKeys(queryClient, [queryKeys.piState(cwd)]),
    onError: (error: Error) => notice(error.message),
  });

  const allModels = (models.data?.models ?? []) as Model[];
  const enabled = (models.data?.enabledModels as string[] | undefined) ?? null;
  const matchesEnabled = (model: Model) => {
    if (!enabled) return true;
    const full = `${str(model.provider)}/${str(model.id)}`;
    return enabled.some((pattern) =>
      pattern.endsWith("/*")
        ? full.startsWith(pattern.slice(0, -1))
        : pattern === full || pattern === str(model.id),
    );
  };
  const visibleModels = enabled ? allModels.filter(matchesEnabled) : allModels;
  const modelGroups = useMemo(() => {
    const map = new Map<string, Model[]>();
    for (const model of visibleModels) {
      const provider = str(model.provider, "other");
      map.set(provider, [...(map.get(provider) ?? []), model]);
    }
    return [...map.entries()] as [string, Model[]][];
  }, [visibleModels]);

  const currentModel = (piState.data?.model as Json | undefined) ?? undefined;
  const currentValue = currentModel
    ? `${str(currentModel.provider)}/${str(currentModel.id)}`
    : "";
  const selectedModel = allModels.find(
    (model) => `${str(model.provider)}/${str(model.id)}` === currentValue,
  );
  const thinking = THINKING_LEVELS.includes(
    str(piState.data?.thinkingLevel) as ThinkingLevel,
  )
    ? (str(piState.data?.thinkingLevel) as ThinkingLevel)
    : "medium";

  return {
    entries,
    draft,
    running,
    runningRef,
    runningChangeRef,
    onSessionFileRef,
    setRunning,
    loadError,
    text,
    setText,
    textError,
    setTextError,
    steering: queue.steering,
    followUp: queue.followUp,
    fileQuery,
    setFileQuery,
    fileResults: fileResults.data?.files ?? [],
    filesPending: fileResults.isPending,
    send,
    submitPrompt,
    stop,
    fork,
    compact,
    exportHtml,
    models: modelGroups,
    modelsStale: models.data?.stale === true,
    modelValue: currentValue,
    thinking,
    thinkingDisabled: selectedModel?.reasoning === false,
    setModel,
    setThinking,
  };
}

export type PiSession = ReturnType<typeof usePiSession>;
