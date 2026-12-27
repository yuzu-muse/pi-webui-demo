// Mobile layout. The conversation owns the screen; the composer is docked at
// the bottom, the sidebar is a left drawer, and every other surface is a full
// view that replaces the chat. No bottom sheets, no page scroll.

import {
  FileDiffIcon,
  GaugeIcon,
  MenuIcon,
  SearchIcon,
  SettingsIcon,
} from "lucide-react";
import { useEffect, useRef } from "react";
import { ChatThread } from "../components/ai-elements/chat";
import { Composer } from "../components/chat/Composer";
import { ErrorState } from "../components/chat/ErrorState";
import { Sidebar } from "../components/chat/Sidebar";
import { Button } from "../components/ui/button";
import type { SessionRef } from "../lib/session";
import { projectName } from "../lib/session";
import { HomeView } from "./HomeView";
import { PanelRouter } from "./PanelRouter";
import type { ChatViewProps } from "./props";

export function MobileChatView({
  app,
  session,
  onPanel,
  selectedSession,
}: ChatViewProps & { selectedSession: SessionRef | null }) {
  const { location, panel } = app;
  const inChat = panel === "chat";
  const sidebarRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (app.sidebarOpen && !sidebarRef.current?.open)
      sidebarRef.current?.showModal();
  }, [app.sidebarOpen]);
  const headerTitle = location.file
    ? location.title || "Untitled session"
    : "Pi WebUI";

  return (
    <div
      className="flex h-full min-h-0 flex-col bg-background text-foreground"
      onTouchStart={app.onTouchStart}
      onTouchEnd={app.onTouchEnd}
    >
      {/* Demo-only: env-padding spacer replacing the SDK SafeAreaTopScrim. */}
      <div
        aria-hidden="true"
        style={{ height: "env(safe-area-inset-top, 0px)" }}
      />
      {/* Full views carry their own header + back control, so the chat header
          steps aside instead of stacking a second bar on the phone. */}
      {inChat && (
        <header
          className="flex min-h-14 shrink-0 items-center gap-1 border-b border-border bg-background/95 px-2 backdrop-blur sm:px-4"
          style={{ paddingTop: "var(--twsa-safe-area-inset-top)" }}
        >
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Open sidebar"
            title="Open sidebar"
            className="size-12 shrink-0"
            onClick={() => app.setSidebarOpen(true)}
          >
            <MenuIcon aria-hidden />
          </Button>
          <div className="flex min-w-0 flex-1 flex-col items-center">
            <span className="w-full truncate text-center text-small font-medium">
              {headerTitle}
            </span>
            {location.file && (
              <span className="w-full truncate text-center text-caption text-muted-foreground">
                {projectName(location.cwd)}
              </span>
            )}
          </div>
          {location.file && (
            <>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Open context"
                title="Open context"
                className="size-12 shrink-0"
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
                className="relative size-12 shrink-0"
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
            className="size-12 shrink-0"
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
            className="size-12 shrink-0"
            onClick={() => onPanel("settings")}
          >
            <SettingsIcon aria-hidden />
          </Button>
        </header>
      )}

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
        <footer className="shrink-0">
          <Composer
            session={session}
            cwd={location.cwd}
            sessionFile={location.file}
            notice={app.notice}
            onSessionFile={app.adoptFile}
          />
        </footer>
      )}

      {app.sidebarOpen && (
        <dialog
          ref={sidebarRef}
          aria-label="Workspace"
          onClose={() => app.setSidebarOpen(false)}
          className="fixed inset-0 z-40 flex h-full w-full max-w-none border-0 bg-transparent p-0 text-foreground backdrop:bg-background/80"
        >
          <button
            type="button"
            aria-label="Close sidebar"
            className="absolute inset-0"
            onClick={() => app.setSidebarOpen(false)}
          />
          <aside
            className="relative flex h-full w-72 max-w-[85vw] flex-col overscroll-contain border-r border-sidebar-border bg-sidebar text-sidebar-foreground"
            style={{ paddingTop: "var(--twsa-safe-area-inset-top)" }}
          >
            <div className="min-h-0 flex-1">
              <Sidebar
                projects={app.projects.data}
                activeFile={location.file}
                onOpenSession={app.openSession}
                onNewSession={(cwd) => void app.openNewSession(cwd)}
                onClose={() => app.setSidebarOpen(false)}
                onSearch={() => {
                  app.setSidebarOpen(false);
                  onPanel("search");
                }}
                onPeers={() => {
                  app.setSidebarOpen(false);
                  onPanel("messenger");
                }}
                onSettings={() => {
                  app.setSidebarOpen(false);
                  onPanel("settings");
                }}
              />
            </div>
          </aside>
        </dialog>
      )}
    </div>
  );
}
