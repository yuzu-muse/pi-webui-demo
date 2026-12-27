// Tablet and desktop layout, copied from the sidebar-07 block composition:
// sidebar beside an inset column, header with trigger, vertical separator and
// breadcrumb, actions right. Tablet (768-1023) starts with a narrower sidebar
// and keeps 44px touch targets; desktop (1024+) is dense. Settings, context,
// diff and search replace the column as full views.

import {
  FileDiffIcon,
  GaugeIcon,
  PanelLeftIcon,
  SearchIcon,
  SettingsIcon,
} from "lucide-react";
import {
  type KeyboardEvent,
  type PointerEvent,
  useEffect,
  useRef,
} from "react";
import { ChatThread } from "../components/ai-elements/chat";
import { Composer } from "../components/chat/Composer";
import { ErrorState } from "../components/chat/ErrorState";
import { Sidebar } from "../components/chat/Sidebar";
import { Badge } from "../components/ui/badge";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "../components/ui/breadcrumb";
import { Button } from "../components/ui/button";
import { defaultSidebarWidth, type LayoutTier } from "../lib/breakpoint";
import type { SessionRef } from "../lib/session";
import { projectName } from "../lib/session";
import {
  clampSidebarWidth,
  resizeSidebarWithKey,
  SIDEBAR_MAX_WIDTH,
  SIDEBAR_MIN_WIDTH,
} from "../lib/sidebar-width";
import { HomeView } from "./HomeView";
import { PanelRouter } from "./PanelRouter";
import type { ChatViewProps } from "./props";

export function DesktopChatView({
  app,
  session,
  onPanel,
  selectedSession,
  tier,
}: ChatViewProps & {
  selectedSession: SessionRef | null;
  tier: Exclude<LayoutTier, "phone">;
}) {
  const { sidebarWidth, sidebarDragged } = app;
  const setSidebarWidth = app.setSidebarWidth;
  const dragSidebarWidth = app.dragSidebarWidth;
  const dragging = useRef(false);
  const { location, panel } = app;
  const inChat = panel === "chat";

  // Crossing the tablet/desktop boundary re-defaults the sidebar width,
  // unless the user has dragged it to a width of their own.
  useEffect(() => {
    if (!sidebarDragged) setSidebarWidth(defaultSidebarWidth(tier));
  }, [tier, sidebarDragged, setSidebarWidth]);

  const startResize = (event: PointerEvent) => {
    dragging.current = true;
    app.markSidebarDragged();
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onResize = (event: PointerEvent) => {
    if (!dragging.current) return;
    dragSidebarWidth(clampSidebarWidth(event.clientX));
  };
  const onResizeWithKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    dragSidebarWidth((current) => resizeSidebarWithKey(current, event.key));
  };
  const endResize = (event: PointerEvent) => {
    dragging.current = false;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const headerButton = "size-11 shrink-0 lg:size-9";

  return (
    <div className="flex h-full min-h-0 bg-background text-foreground">
      {!app.sidebarHidden && (
        <aside
          className="relative flex min-h-0 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground"
          style={{ width: sidebarWidth }}
          aria-label="Workspace"
        >
          <Sidebar
            projects={app.projects.data}
            activeFile={location.file}
            onOpenSession={app.openSession}
            onNewSession={(cwd) => void app.openNewSession(cwd)}
            onSearch={() => onPanel("search")}
            onPeers={() => onPanel("messenger")}
            onSettings={() => onPanel("settings")}
          />
          {/* draggable resize handle, not a static divider */}
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize sidebar"
            aria-valuemin={SIDEBAR_MIN_WIDTH}
            aria-valuemax={SIDEBAR_MAX_WIDTH}
            aria-valuenow={sidebarWidth}
            tabIndex={0}
            onKeyDown={onResizeWithKey}
            onPointerDown={startResize}
            onPointerMove={onResize}
            onPointerUp={endResize}
            onPointerCancel={endResize}
            onLostPointerCapture={endResize}
            className="absolute inset-y-0 right-0 w-2 cursor-col-resize touch-none hover:bg-sidebar-accent focus-visible:bg-sidebar-accent focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-sidebar-ring/30 lg:w-1"
          />
        </aside>
      )}

      <div className="@container/main flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="flex min-h-14 shrink-0 items-center gap-2 border-b border-border bg-background/95 px-3 backdrop-blur sm:px-4">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Toggle sidebar"
            title="Toggle sidebar"
            className={headerButton}
            onClick={() => app.setSidebarHidden((value) => !value)}
          >
            <PanelLeftIcon aria-hidden />
          </Button>
          <Breadcrumb className="min-w-0 flex-1 overflow-hidden">
            <BreadcrumbList className="flex-nowrap gap-2 text-small">
              {location.file ? (
                <>
                  <BreadcrumbSeparator className="hidden shrink-0 text-muted-foreground lg:block" />
                  <BreadcrumbItem className="hidden shrink-0 lg:inline-flex">
                    <span className="text-muted-foreground">
                      {projectName(location.cwd)}
                    </span>
                  </BreadcrumbItem>
                  <BreadcrumbSeparator className="shrink-0 text-muted-foreground" />
                  <BreadcrumbItem className="min-w-0">
                    <BreadcrumbPage className="truncate font-medium">
                      {location.title || "Session"}
                    </BreadcrumbPage>
                  </BreadcrumbItem>
                </>
              ) : (
                <BreadcrumbItem className="min-w-0">
                  <BreadcrumbPage className="truncate font-medium">
                    {projectName(location.cwd)} / {location.title || "New chat"}
                  </BreadcrumbPage>
                </BreadcrumbItem>
              )}
            </BreadcrumbList>
          </Breadcrumb>
          <div className="flex shrink-0 items-center gap-2">
            {location.file && inChat && (
              <>
                <Badge
                  variant="secondary"
                  className="hidden max-w-44 truncate font-mono text-caption lg:inline-flex"
                >
                  {session.modelValue.split("/").at(-1)}
                </Badge>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Open context"
                  title="Open context"
                  className={headerButton}
                  onClick={() => onPanel("context")}
                >
                  <GaugeIcon aria-hidden />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Open git changes"
                  title="Open git changes"
                  className={`relative ${headerButton}`}
                  onClick={() => onPanel("diff")}
                >
                  <FileDiffIcon aria-hidden />
                  {app.changedFiles > 0 && (
                    <>
                      <span
                        aria-hidden="true"
                        className="absolute right-1 top-1 size-2 rounded-none bg-sidebar-primary"
                      />
                      <span className="sr-only">
                        {app.changedFiles} changed files
                      </span>
                    </>
                  )}
                </Button>
              </>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Search chats"
              title="Search chats"
              className={headerButton}
              onClick={() => onPanel("search")}
            >
              <SearchIcon aria-hidden />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Open settings"
              title="Open settings"
              className={headerButton}
              onClick={() => onPanel("settings")}
            >
              <SettingsIcon aria-hidden />
            </Button>
          </div>
        </header>

        <main className="relative flex min-h-0 flex-1 flex-col">
          {app.backendDown ? (
            <ErrorState
              title="Bun backend down"
              body="The Pi WebUI service on this VM is not answering. Start it, then retry."
              actionLabel="Retry"
              onAction={() => void app.health.refetch()}
            />
          ) : (
            <>
              {/* Keep the thread mounted under full views so settings, model and
                  thinking changes cannot reset its scroll position. */}
              <div
                className="flex min-h-0 flex-1 flex-col"
                aria-hidden={!inChat}
                inert={!inChat}
              >
                {location.file ? (
                  session.loadError ? (
                    <ErrorState
                      title="Session file unavailable"
                      body={session.loadError}
                      actionLabel="Back to recent chats"
                      onAction={app.goHome}
                    />
                  ) : (
                    <ChatThread
                      key={location.file}
                      entries={session.entries}
                      draft={session.draft}
                      running={session.running}
                      steering={session.steering}
                      followUp={session.followUp}
                      onFork={(id) =>
                        void session.fork.mutateAsync(id).catch(() => {})
                      }
                    />
                  )
                ) : (
                  <HomeView
                    projects={app.projects.data}
                    recent={app.recent.data?.sessions}
                    onOpen={app.openSession}
                    onNew={(cwd) => void app.openNewSession(cwd)}
                  />
                )}
              </div>
              {!inChat && (
                <div className="absolute inset-0 z-10 bg-background">
                  <PanelRouter
                    app={app}
                    session={session}
                    onPanel={onPanel}
                    selectedSession={selectedSession}
                  />
                </div>
              )}
            </>
          )}
        </main>

        {inChat && location.file && !session.loadError && !app.backendDown && (
          <Composer
            session={session}
            cwd={location.cwd}
            sessionFile={location.file}
            notice={app.notice}
            onSessionFile={app.adoptFile}
          />
        )}
      </div>
    </div>
  );
}
