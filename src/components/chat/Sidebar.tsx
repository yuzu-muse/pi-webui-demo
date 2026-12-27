// Shared workspace sidebar. Desktop mounts it inline; mobile mounts the same
// component inside the left drawer. Layout follows the pi-webui demo: brand
// block, solid New chat, boxed search, uppercase group labels, session rows
// with icon and relative time, footer pinned to the bottom edge.

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BotIcon,
  MessageSquareIcon,
  MessagesSquareIcon,
  PlusIcon,
  SearchIcon,
  SettingsIcon,
  TerminalIcon,
  UsersIcon,
  XIcon,
} from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { api } from "../../api";
import { CACHE, queryKeys } from "../../lib/query-cache";
import type { Project, Projects, SessionRef } from "../../lib/session";
import { relTime } from "../../lib/session";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "../ui/empty";
import { Field, FieldLabel } from "../ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "../ui/input-group";
import { Kbd, KbdGroup } from "../ui/kbd";
import { Skeleton } from "../ui/skeleton";
import { Switch } from "../ui/switch";

const SHOW_ALL_STORAGE_KEY = "pi-webui:show-all-directories";
// The same setting persisted server-side (ui_state table) so it follows the
// user across devices. The localStorage key above is only the legacy source
// for a one-time first-load migration.
const SHOW_ALL_UI_KEY = "show-all-directories";
// Subagent sessions (parentSession or agentRole set) are hidden by default;
// the toggle persists server-side under this ui_state key. No legacy
// localStorage key ever existed for it, so it seeds from false.
const SHOW_SUBAGENTS_UI_KEY = "show-subagents";

function isSubagentSession(session: SessionRef): boolean {
  return Boolean(session.parentSession || session.agentRole);
}

function readLegacyShowAll(): boolean {
  try {
    return window.localStorage.getItem(SHOW_ALL_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

function SessionRow({
  session,
  active,
  nested = false,
  orphan = false,
  depth = 0,
  onOpen,
}: {
  session: SessionRef;
  active: boolean;
  nested?: boolean;
  orphan?: boolean;
  depth?: number;
  onOpen: () => void;
}) {
  const queryClient = useQueryClient();
  // Warm the entries cache on hover/focus so opening the chat is instant.
  const prefetch = () => {
    void queryClient.prefetchQuery({
      queryKey: queryKeys.entries(session.file),
      queryFn: () => api.getEntries({ file: session.file }),
      ...CACHE.sessionEntries,
    });
  };
  return (
    <Button
      variant="ghost"
      size="sm"
      aria-label={`Open chat ${(session.title || "Untitled session").slice(0, 80)}`}
      onClick={onOpen}
      onMouseEnter={prefetch}
      onFocus={prefetch}
      data-active={active ? "true" : undefined}
      className={`min-h-11 w-full justify-start gap-2 px-2 py-2 font-normal text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground data-[active=true]:bg-sidebar-accent data-[active=true]:text-sidebar-accent-foreground ${nested ? (depth > 1 ? "pl-12" : "pl-6") : ""}`}
    >
      {nested || orphan ? (
        <BotIcon
          aria-hidden="true"
          data-icon="inline-start"
          className="text-muted-foreground"
        />
      ) : (
        <MessageSquareIcon
          aria-hidden="true"
          data-icon="inline-start"
          className="text-muted-foreground"
        />
      )}
      <span className="min-w-0 flex-1 truncate text-left text-small">
        {session.title || "Untitled session"}
      </span>
      {session.agentRole ? (
        <Badge variant="secondary" className="shrink-0">
          {session.agentRole}
        </Badge>
      ) : orphan ? (
        <Badge variant="secondary" className="shrink-0">
          subagent
        </Badge>
      ) : null}
      <span className="shrink-0 text-caption tabular-nums text-muted-foreground">
        {relTime(session.timestamp)}
      </span>
      {active && (
        <span
          aria-hidden="true"
          className="size-1.5 shrink-0 animate-pulse rounded-none bg-sidebar-primary motion-reduce:animate-none"
        />
      )}
    </Button>
  );
}

function ProjectGroup({
  project,
  activeFile,
  showSubagents,
  onOpen,
}: {
  project: Project;
  activeFile: string | null;
  showSubagents: boolean;
  onOpen: (session: SessionRef) => void;
}) {
  if (project.sessions.length === 0) return null;
  const byFile = new Map(
    project.sessions.map((session) => [session.file, session]),
  );
  const childrenByParent = new Map<string, SessionRef[]>();
  for (const session of project.sessions) {
    const parent = session.parentSession;
    if (parent && byFile.has(parent)) {
      childrenByParent.set(parent, [
        ...(childrenByParent.get(parent) ?? []),
        session,
      ]);
    }
  }
  // When subagents are hidden, the active session row is never hidden:
  // an active descendant is rendered flat under its visible ancestor.
  const findActiveDescendant = (root: SessionRef): SessionRef | null => {
    for (const child of childrenByParent.get(root.file) ?? []) {
      if (child.file === activeFile) return child;
      const deeper = findActiveDescendant(child);
      if (deeper) return deeper;
    }
    return null;
  };
  const renderSession = (session: SessionRef, depth: number): ReactNode[] => {
    const nested = depth > 0;
    const orphan =
      Boolean(session.parentSession) &&
      !nested &&
      !byFile.has(session.parentSession ?? "");
    const rows: ReactNode[] = [
      <SessionRow
        key={session.file}
        session={session}
        active={session.file === activeFile}
        nested={nested}
        orphan={orphan}
        depth={depth}
        onOpen={() => onOpen(session)}
      />,
    ];
    if (showSubagents) {
      for (const child of childrenByParent.get(session.file) ?? [])
        rows.push(...renderSession(child, depth + 1));
    } else if (session.file !== activeFile) {
      const activeDescendant = findActiveDescendant(session);
      if (activeDescendant)
        rows.push(
          <SessionRow
            key={activeDescendant.file}
            session={activeDescendant}
            active
            nested
            orphan={false}
            depth={depth + 1}
            onOpen={() => onOpen(activeDescendant)}
          />,
        );
    }
    return rows;
  };
  const roots = project.sessions.filter((session) => {
    if (session.parentSession && byFile.has(session.parentSession))
      return false;
    if (!showSubagents && isSubagentSession(session))
      return (
        session.file === activeFile || findActiveDescendant(session) !== null
      );
    return true;
  });
  return (
    <section className="flex flex-col">
      <p className="truncate px-2 pb-1 pt-3 text-caption font-medium uppercase tracking-wide text-muted-foreground">
        {project.name}
      </p>
      {roots.flatMap((session) => renderSession(session, 0))}
    </section>
  );
}

export function Sidebar({
  projects,
  activeFile,
  onOpenSession,
  onNewSession,
  onSearch,
  onPeers,
  onSettings,
  onClose,
}: {
  projects: Projects | undefined;
  activeFile: string | null;
  onOpenSession: (session: SessionRef) => void;
  onNewSession: (cwd: string) => void;
  onSearch: () => void;
  onPeers: () => void;
  onSettings: () => void;
  onClose?: () => void;
}) {
  // In-memory state is the session source; the server value wins once it
  // loads. Until then the legacy localStorage value seeds the first render
  // so the list does not flash between directory sets.
  const [showAll, setShowAll] = useState(readLegacyShowAll);
  const uiStateQuery = useQuery({
    queryKey: queryKeys.uiState(SHOW_ALL_UI_KEY),
    queryFn: () => api.getUiState({ key: SHOW_ALL_UI_KEY }),
    ...CACHE.uiState,
  });
  const queryClient = useQueryClient();
  const { mutate: persistShowAll } = useMutation({
    mutationFn: (value: boolean) =>
      api.setUiState({ key: SHOW_ALL_UI_KEY, value: String(value) }),
    // Refresh the cached server value so a remount (mobile drawer) within
    // the uiState stale window does not revert the toggle.
    onSuccess: (_data, value) => {
      queryClient.setQueryData(queryKeys.uiState(SHOW_ALL_UI_KEY), {
        key: SHOW_ALL_UI_KEY,
        value: String(value),
      });
    },
    // A failed write leaves the in-memory toggle working for this session.
  });
  const migratedRef = useRef(false);
  const touchedRef = useRef(false);
  const serverShowAll = uiStateQuery.data?.value;
  useEffect(() => {
    if (serverShowAll === undefined || migratedRef.current) return;
    migratedRef.current = true;
    try {
      if (touchedRef.current) {
        // The user toggled before the fetch resolved; their write wins and
        // the arriving server value must not overwrite it.
        window.localStorage.removeItem(SHOW_ALL_STORAGE_KEY);
        return;
      }
      if (serverShowAll !== null) {
        setShowAll(serverShowAll === "true");
        window.localStorage.removeItem(SHOW_ALL_STORAGE_KEY);
      } else {
        // First load against an empty server: seed from the legacy
        // localStorage value once, and drop the legacy key only after
        // that seed write succeeds.
        const legacy = window.localStorage.getItem(SHOW_ALL_STORAGE_KEY);
        if (legacy !== null) {
          const legacyValue = legacy === "true";
          setShowAll(legacyValue);
          persistShowAll(legacyValue, {
            onSuccess: () => {
              try {
                window.localStorage.removeItem(SHOW_ALL_STORAGE_KEY);
              } catch {}
            },
          });
        }
      }
    } catch {
      // Storage can be blocked; the toggle still works for this session.
    }
  }, [serverShowAll, persistShowAll]);

  const toggleShowAll = (next: boolean) => {
    touchedRef.current = true;
    setShowAll(next);
    persistShowAll(next);
  };

  // Same pattern as show-all above (server-wins, touched guard, onSuccess
  // setQueryData), minus the legacy localStorage seed: default hidden.
  const [showSubagents, setShowSubagents] = useState(false);
  const subagentsQuery = useQuery({
    queryKey: queryKeys.uiState(SHOW_SUBAGENTS_UI_KEY),
    queryFn: () => api.getUiState({ key: SHOW_SUBAGENTS_UI_KEY }),
    ...CACHE.uiState,
  });
  const { mutate: persistShowSubagents } = useMutation({
    mutationFn: (value: boolean) =>
      api.setUiState({ key: SHOW_SUBAGENTS_UI_KEY, value: String(value) }),
    onSuccess: (_data, value) => {
      queryClient.setQueryData(queryKeys.uiState(SHOW_SUBAGENTS_UI_KEY), {
        key: SHOW_SUBAGENTS_UI_KEY,
        value: String(value),
      });
    },
  });
  const subagentsMigratedRef = useRef(false);
  const subagentsTouchedRef = useRef(false);
  const serverShowSubagents = subagentsQuery.data?.value;
  useEffect(() => {
    if (serverShowSubagents === undefined || subagentsMigratedRef.current)
      return;
    subagentsMigratedRef.current = true;
    if (subagentsTouchedRef.current) return;
    if (serverShowSubagents !== null)
      setShowSubagents(serverShowSubagents === "true");
  }, [serverShowSubagents]);

  const toggleShowSubagents = (next: boolean) => {
    subagentsTouchedRef.current = true;
    setShowSubagents(next);
    persistShowSubagents(next);
  };

  const directories = (projects?.directories ?? []).filter(
    (project) => showAll || !project.system,
  );
  const defaultCwd = directories[0]?.path ?? "/home/hatch/workspace";
  const sessionCount = directories.reduce(
    (total, project) => total + project.sessions.length,
    0,
  );
  // Hidden subagents over the show-all-filtered directories, excluding the
  // active session (whose row is always shown).
  const hiddenSubagentCount = showSubagents
    ? 0
    : directories.reduce(
        (total, project) =>
          total +
          project.sessions.filter(
            (session) =>
              isSubagentSession(session) && session.file !== activeFile,
          ).length,
        0,
      );
  return (
    <div className="flex h-full min-h-0 flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex items-center gap-2 px-4 pb-3 pt-4">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-none bg-sidebar-primary text-sidebar-primary-foreground">
          <TerminalIcon aria-hidden="true" className="size-4" />
        </span>
        <div className="min-w-0">
          {/* Demo chrome: badge + static subtitle (Space shows the count alone). */}
          <p className="flex items-center gap-2 text-small font-semibold">
            <span className="truncate">Pi WebUI</span>
            <Badge variant="secondary" className="shrink-0">
              Demo
            </Badge>
          </p>
          <p className="truncate text-caption text-muted-foreground">
            {projects
              ? `${sessionCount} ${sessionCount === 1 ? "session" : "sessions"} · static demo`
              : "Workspace"}
          </p>
        </div>
        {onClose && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="ml-auto size-11 shrink-0"
            onClick={onClose}
            aria-label="Close sidebar"
            title="Close sidebar"
          >
            <XIcon aria-hidden />
          </Button>
        )}
      </div>
      <div className="px-3 pb-3">
        <Button
          className="h-11 w-full justify-start gap-2"
          onClick={() => void onNewSession(defaultCwd)}
        >
          <PlusIcon aria-hidden data-icon="inline-start" /> New chat
        </Button>
      </div>
      <div className="px-3 pb-3">
        <InputGroup className="h-11 border-sidebar-border bg-sidebar-accent/50 text-sidebar-foreground">
          <InputGroupInput
            readOnly
            placeholder="Search sessions"
            aria-label="Search chats"
            onClick={onSearch}
            onFocus={onSearch}
          />
          <InputGroupAddon>
            <SearchIcon aria-hidden />
          </InputGroupAddon>
          <InputGroupAddon align="inline-end">
            <KbdGroup aria-hidden="true">
              <Kbd>⌘</Kbd>
              <Kbd>K</Kbd>
            </KbdGroup>
          </InputGroupAddon>
        </InputGroup>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {directories.map((project) => (
          <ProjectGroup
            key={project.path}
            project={project}
            activeFile={activeFile}
            showSubagents={showSubagents}
            onOpen={onOpenSession}
          />
        ))}
        {!projects && (
          <div
            className="flex flex-col gap-2 px-1 py-3"
            role="status"
            aria-label="Loading workspace"
          >
            {Array.from({ length: 6 }, (_, index) => (
              <Skeleton
                // fixed placeholder rows
                key={index}
                className="h-9 bg-sidebar-accent motion-reduce:animate-none"
                style={{ width: `${88 - (index % 3) * 14}%` }}
              />
            ))}
          </div>
        )}
        {projects &&
          directories.every((project) => project.sessions.length === 0) && (
            <Empty className="px-2 py-8">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <MessagesSquareIcon aria-hidden />
                </EmptyMedia>
                <EmptyTitle>No chats yet</EmptyTitle>
                <EmptyDescription>
                  Start one with New chat above.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
      </div>
      <div className="mt-auto border-t border-sidebar-border p-2">
        <Field orientation="horizontal" className="min-h-11 px-2">
          <FieldLabel
            htmlFor="show-all-directories"
            className="text-small font-normal"
          >
            Show all directories
          </FieldLabel>
          <Switch
            id="show-all-directories"
            aria-label="Show all directories"
            size="sm"
            checked={showAll}
            onCheckedChange={toggleShowAll}
          />
        </Field>
        <Field orientation="horizontal" className="min-h-11 px-2">
          <FieldLabel
            htmlFor="show-subagents"
            className="flex items-center gap-2 text-small font-normal"
          >
            Show subagent sessions
            {!showSubagents && hiddenSubagentCount > 0 && (
              <Badge variant="secondary">{hiddenSubagentCount} hidden</Badge>
            )}
          </FieldLabel>
          <Switch
            id="show-subagents"
            aria-label="Show subagent sessions"
            size="sm"
            checked={showSubagents}
            onCheckedChange={toggleShowSubagents}
          />
        </Field>
        <Button
          variant="ghost"
          size="sm"
          onClick={onPeers}
          className="min-h-11 w-full justify-start px-2 font-normal hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground"
        >
          <UsersIcon aria-hidden data-icon="inline-start" /> Peers
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={onSettings}
          className="min-h-11 w-full justify-start px-2 font-normal hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground"
        >
          <SettingsIcon aria-hidden data-icon="inline-start" /> Settings
        </Button>
        <p className="px-2 pb-1 pt-1 text-caption text-muted-foreground">
          Static demo — mock data only.
        </p>
      </div>
    </div>
  );
}
