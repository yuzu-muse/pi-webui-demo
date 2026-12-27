// Root state shared by the two layouts and the full views.

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  type SetStateAction,
  type TouchEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { api } from "../api";
import {
  CACHE,
  invalidateEverything,
  invalidateKeys,
  keysForPrompt,
  queryKeys,
} from "../lib/query-cache";
import { defaultSidebarWidth, layoutTier } from "../lib/breakpoint";
import type { SessionRef, SubagentRunRef } from "../lib/session";
import { str } from "../lib/session";
import { clampSidebarWidth } from "../lib/sidebar-width";

export type Panel =
  | "chat"
  | "settings"
  | "context"
  | "diff"
  | "search"
  | "session"
  | "subagents"
  | "subagent-transcript"
  | "messenger";

export type ChatLocation = { cwd: string; file: string | null; title: string };

// Session restore (ui_state key "session-restore"): versioned JSON with a
// 1000-char server cap, a 30-day expiry, and validated one-shot restore.
// Only cwd/file/panel/sidebarHidden/dragged sidebarWidth are persisted -
// never composer drafts, search text, or the mobile drawer.
const SESSION_RESTORE_KEY = "session-restore";
const SESSION_RESTORE_MAX_AGE_MS = 30 * 24 * 60 * 60_000;
const DEFAULT_CWD = "/home/hatch/workspace";
const RESTORE_PANELS: Panel[] = [
  "chat",
  "settings",
  "context",
  "diff",
  "search",
  "session",
  "subagents",
  "subagent-transcript",
  "messenger",
];
type RestoredState = {
  cwd: string;
  file: string | null;
  panel: Panel;
  sidebarHidden: boolean;
  sidebarWidth?: number;
};

export function useAppState() {
  const queryClient = useQueryClient();
  const [location, setLocationState] = useState<ChatLocation>({
    cwd: DEFAULT_CWD,
    file: null,
    title: "New chat",
  });
  const [panel, setPanelState] = useState<Panel>("chat");
  const [subagentRun, setSubagentRun] = useState<SubagentRunRef | null>(null);
  const [selectedSession, setSelectedSessionState] =
    useState<SessionRef | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarHidden, setSidebarHiddenState] = useState(false);
  const [noticeText, setNoticeText] = useState("");
  const [sidebarWidth, setSidebarWidthState] = useState(() =>
    defaultSidebarWidth(layoutTier(window.innerWidth)),
  );
  const [sidebarDragged, setSidebarDraggedState] = useState(false);

  // Restore guards: touched = user changed state before the saved value
  // landed (their state wins); restored = the one-shot restore has run, so
  // the debounced save may write. lastSaved skips unchanged states.
  const touchedRef = useRef(false);
  const restoredRef = useRef(false);
  const lastSavedStateRef = useRef<string | null>(null);
  const setLocation = useCallback((action: SetStateAction<ChatLocation>) => {
    touchedRef.current = true;
    setLocationState(action);
  }, []);
  const setPanel = useCallback((action: SetStateAction<Panel>) => {
    touchedRef.current = true;
    setPanelState(action);
  }, []);
  const setSidebarHidden = useCallback((action: SetStateAction<boolean>) => {
    touchedRef.current = true;
    setSidebarHiddenState(action);
  }, []);
  const setSelectedSession = useCallback(
    (action: SetStateAction<SessionRef | null>) => {
      touchedRef.current = true;
      setSelectedSessionState(action);
    },
    [],
  );
  // Tier re-defaulting uses the raw width setter (not a user drag); only
  // dragSidebarWidth/markSidebarDragged count as dragged for restore.
  const setSidebarWidth = setSidebarWidthState;
  const markSidebarDragged = useCallback(() => {
    touchedRef.current = true;
    setSidebarDraggedState(true);
  }, []);
  const dragSidebarWidth = useCallback((action: SetStateAction<number>) => {
    touchedRef.current = true;
    setSidebarDraggedState(true);
    setSidebarWidthState(action);
  }, []);

  const notice = useCallback((message: string) => {
    setNoticeText(message);
    window.setTimeout(() => setNoticeText(""), 5000);
  }, []);

  const health = useQuery({
    queryKey: queryKeys.health,
    queryFn: () => api.health({}),
    refetchInterval: 30_000,
  });
  const backendDown = health.data?.backendDown === true;
  const projects = useQuery({
    queryKey: queryKeys.projects,
    queryFn: () => api.getProjects({}),
    enabled: !backendDown,
    ...CACHE.projects,
  });
  const recent = useQuery({
    queryKey: queryKeys.recent,
    queryFn: () => api.getRecentSessions({ limit: 30 }),
    enabled: !backendDown,
    ...CACHE.recent,
  });
  const gitDiff = useQuery({
    queryKey: queryKeys.gitDiff(location.cwd),
    queryFn: () => api.getGitDiff({ cwd: location.cwd }),
    enabled: !backendDown && location.file !== null,
    ...CACHE.gitDiff,
  });
  const restoreQuery = useQuery({
    queryKey: queryKeys.uiState(SESSION_RESTORE_KEY),
    queryFn: () => api.getUiState({ key: SESSION_RESTORE_KEY }),
    enabled: !backendDown,
    ...CACHE.uiState,
  });
  const { mutate: persistRestore } = useMutation({
    mutationFn: (value: string) =>
      api.setUiState({ key: SESSION_RESTORE_KEY, value }),
    onSuccess: (_data, value) => {
      queryClient.setQueryData(queryKeys.uiState(SESSION_RESTORE_KEY), {
        key: SESSION_RESTORE_KEY,
        value,
      });
    },
  });

  const backendDownRef = useRef<boolean | undefined>(undefined);
  useEffect(() => {
    const previous = backendDownRef.current;
    backendDownRef.current = backendDown;
    if (previous === true && !backendDown)
      void invalidateEverything(queryClient);
  }, [backendDown, queryClient]);

  // The latest session_info title wins everywhere: keep the location title
  // in step with the projects index for the open file.
  useEffect(() => {
    if (!location.file || !projects.data) return;
    const found = projects.data.directories
      .flatMap((dir) => dir.sessions)
      .find((session) => session.file === location.file);
    if (found?.title && found.title !== location.title) {
      setLocation((current) =>
        current.file === found.file && current.title !== found.title
          ? { ...current, title: found.title }
          : current,
      );
    }
  }, [projects.data, location.file, location.title]);

  // One-shot validated restore: applied once when the saved ui_state and
  // (for a saved file) the projects index have both landed, unless the
  // user already changed state (touchedRef - their state wins). Width is
  // restored only when the saved state carries one, i.e. it was dragged;
  // otherwise the tier default applies and nothing is written back.
  useEffect(() => {
    if (restoredRef.current) return;
    if (restoreQuery.isError) {
      restoredRef.current = true;
      return;
    }
    const raw = restoreQuery.data?.value;
    if (raw === undefined) return;
    if (raw === null) {
      restoredRef.current = true;
      return;
    }
    let parsed: { v?: unknown; savedAt?: unknown; state?: unknown };
    try {
      parsed = JSON.parse(raw) as typeof parsed;
    } catch {
      restoredRef.current = true;
      return;
    }
    const savedAt = parsed.savedAt;
    const age = typeof savedAt === "number" ? Date.now() - savedAt : Number.NaN;
    if (
      parsed.v !== 1 ||
      !Number.isFinite(age) ||
      age < 0 ||
      age > SESSION_RESTORE_MAX_AGE_MS
    ) {
      restoredRef.current = true;
      return;
    }
    const state = parsed.state as Partial<RestoredState> | null;
    if (
      !state ||
      typeof state.cwd !== "string" ||
      !(typeof state.file === "string" || state.file === null)
    ) {
      restoredRef.current = true;
      return;
    }
    if (touchedRef.current) {
      restoredRef.current = true;
      return;
    }
    const projectsReady = projects.data !== undefined || projects.isError;
    if (state.file !== null && !projectsReady) return;
    const directories = projects.data?.directories ?? [];
    let validatedCwd = state.cwd;
    let validatedFile: string | null = null;
    let validatedTitle = "New chat";
    let resolved: SessionRef | null = null;
    if (state.file !== null) {
      resolved =
        directories
          .flatMap((dir) => dir.sessions)
          .find((session) => session.file === state.file) ?? null;
      if (resolved && resolved.cwd === validatedCwd) {
        validatedFile = resolved.file;
        validatedTitle = resolved.title;
      } else if (
        projects.data &&
        !directories.some((dir) => dir.path === validatedCwd)
      ) {
        validatedCwd = DEFAULT_CWD;
      }
    } else if (
      projects.data &&
      !directories.some((dir) => dir.path === validatedCwd)
    ) {
      validatedCwd = DEFAULT_CWD;
    }
    const savedPanel = RESTORE_PANELS.includes(state.panel as Panel)
      ? (state.panel as Panel)
      : "chat";
    const panelRequiresFile =
      savedPanel === "context" ||
      savedPanel === "diff" ||
      savedPanel === "session" ||
      savedPanel === "subagents";
    const validatedPanel: Panel =
      savedPanel === "subagent-transcript" ||
      (panelRequiresFile && validatedFile === null)
        ? "chat"
        : savedPanel;
    const validatedHidden = state.sidebarHidden === true;
    const validatedWidth =
      typeof state.sidebarWidth === "number" &&
      Number.isFinite(state.sidebarWidth)
        ? clampSidebarWidth(state.sidebarWidth)
        : undefined;
    restoredRef.current = true;
    setLocationState({
      cwd: validatedCwd,
      file: validatedFile,
      title: validatedTitle,
    });
    setPanelState(validatedPanel);
    setSidebarHiddenState(validatedHidden);
    setSelectedSessionState(resolved && validatedFile ? resolved : null);
    if (validatedWidth !== undefined) {
      setSidebarWidthState(validatedWidth);
      setSidebarDraggedState(true);
    }
    const validatedState: RestoredState = {
      cwd: validatedCwd,
      file: validatedFile,
      panel: validatedPanel,
      sidebarHidden: validatedHidden,
      ...(validatedWidth !== undefined ? { sidebarWidth: validatedWidth } : {}),
    };
    lastSavedStateRef.current = JSON.stringify(validatedState);
  }, [
    restoreQuery.data?.value,
    restoreQuery.isError,
    projects.data,
    projects.isError,
  ]);

  // Debounced save (400ms), skipped until restore has run and skipped when
  // the persisted state is unchanged. sidebarWidth is included only when
  // the user actually dragged the sidebar.
  useEffect(() => {
    if (!restoredRef.current) return;
    const state: RestoredState = {
      cwd: location.cwd,
      file: location.file,
      panel,
      sidebarHidden,
      ...(sidebarDragged ? { sidebarWidth } : {}),
    };
    const serialized = JSON.stringify(state);
    if (serialized === lastSavedStateRef.current) return;
    const timer = window.setTimeout(() => {
      lastSavedStateRef.current = serialized;
      const blob = JSON.stringify({ v: 1, savedAt: Date.now(), state });
      if (blob.length >= 1000) return;
      persistRestore(blob);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [
    location.cwd,
    location.file,
    panel,
    sidebarHidden,
    sidebarWidth,
    sidebarDragged,
    persistRestore,
  ]);

  const openSubagentRun = useCallback((run: SubagentRunRef) => {
    setSubagentRun(run);
    setPanel("subagent-transcript");
  }, []);

  const openSession = useCallback((session: SessionRef) => {
    setLocation({ cwd: session.cwd, file: session.file, title: session.title });
    setPanel("chat");
    setSidebarOpen(false);
  }, []);

  const openNewSession = useCallback(
    async (cwd: string) => {
      try {
        const response = (await api.newSession({ cwd })) as Record<
          string,
          unknown
        >;
        let file = str(response.sessionFile ?? response.file) || null;
        if (!file) {
          const fresh = await queryClient.fetchQuery({
            queryKey: queryKeys.projects,
            queryFn: () => api.getProjects({}),
            ...CACHE.projects,
          });
          const sessions = fresh.directories
            .filter((dir) => dir.path === cwd)
            .flatMap((dir) => dir.sessions)
            .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
          file = sessions[0]?.file ?? null;
        }
        setLocation({ cwd, file, title: "New session" });
        setPanel("chat");
        setSidebarOpen(false);
        void invalidateKeys(queryClient, keysForPrompt(cwd, file));
      } catch (error) {
        notice((error as Error).message);
      }
    },
    [notice, queryClient],
  );

  const goHome = useCallback(() => {
    setLocation((current) => ({ ...current, file: null, title: "New chat" }));
    setPanel("chat");
    setSidebarOpen(false);
  }, []);

  const refreshAll = useCallback(
    () => void invalidateEverything(queryClient),
    [queryClient],
  );
  const currentCwdRef = useRef(location.cwd);
  useEffect(() => {
    currentCwdRef.current = location.cwd;
  }, [location.cwd]);
  const adoptFile = useCallback(
    (file: string) => {
      setLocation((current) => ({ ...current, file }));
      void invalidateKeys(
        queryClient,
        keysForPrompt(currentCwdRef.current, file),
      );
    },
    [queryClient],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPanel((current) => (current === "search" ? "chat" : "search"));
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "b") {
        event.preventDefault();
        if (window.innerWidth >= 768) setSidebarHidden((value) => !value);
        else setSidebarOpen((value) => !value);
      }
      if (event.key === "Escape") {
        setSidebarOpen(false);
        setPanel((current) =>
          current === "subagent-transcript"
            ? "subagents"
            : current === "search" ||
                current === "settings" ||
                current === "context" ||
                current === "diff" ||
                current === "session" ||
                current === "subagents" ||
                current === "messenger"
              ? "chat"
              : current,
        );
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Left-edge swipe opens the mobile sidebar.
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (event: TouchEvent) => {
    const touch = event.touches[0];
    if (touch) touchStart.current = { x: touch.clientX, y: touch.clientY };
  };
  const onTouchEnd = (event: TouchEvent) => {
    const start = touchStart.current;
    touchStart.current = null;
    const touch = event.changedTouches[0];
    if (!start || !touch) return;
    if (
      start.x < 24 &&
      touch.clientX - start.x > 60 &&
      Math.abs(touch.clientY - start.y) < 60
    )
      setSidebarOpen(true);
  };

  return {
    location,
    panel,
    setPanel,
    subagentRun,
    setSubagentRun,
    openSubagentRun,
    selectedSession,
    setSelectedSession,
    sidebarOpen,
    setSidebarOpen,
    sidebarHidden,
    setSidebarHidden,
    sidebarWidth,
    sidebarDragged,
    setSidebarWidth,
    dragSidebarWidth,
    markSidebarDragged,
    noticeText,
    notice,
    backendDown,
    health,
    projects,
    recent,
    gitDiff,
    openSession,
    openNewSession,
    goHome,
    refreshAll,
    adoptFile,
    onTouchStart,
    onTouchEnd,
    changedFiles: gitDiff.data?.files.length ?? 0,
  };
}

export type AppState = ReturnType<typeof useAppState>;
