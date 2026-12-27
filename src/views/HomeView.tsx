// First screen: recent chats, then projects to start one. Rows are the
// prebuilt Item component; loading is Skeleton, empty is Empty. The list
// scrolls inside the panel; the page never scrolls. Grids respond to the
// main column's container width, so tablet and desktop widen without the
// sidebar eating the breakpoint.

import {
  GitBranchIcon,
  MessageSquareIcon,
  MessageSquarePlusIcon,
} from "lucide-react";
import { Badge } from "../components/ui/badge";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "../components/ui/empty";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "../components/ui/item";
import { Skeleton } from "../components/ui/skeleton";
import type { Projects, SessionRef } from "../lib/session";
import { projectName, relTime } from "../lib/session";

type Recent = {
  file: string;
  sessionId: string;
  cwd: string;
  title: string;
  preview: string;
  updatedAt: string;
  branchCount: number;
};

function RowSkeletons({ count }: { count: number }) {
  return (
    <div
      className="flex flex-col gap-2"
      role="status"
      aria-label="Loading chats"
    >
      {Array.from({ length: count }, (_, index) => (
        // fixed placeholder rows
        <Skeleton
          key={index}
          className="h-16 w-full motion-reduce:animate-none"
        />
      ))}
    </div>
  );
}

export function HomeView({
  projects,
  recent,
  onOpen,
  onNew,
}: {
  projects: Projects | undefined;
  recent: Recent[] | undefined;
  onOpen: (session: SessionRef) => void;
  onNew: (cwd: string) => void;
}) {
  const toRef = (session: Recent): SessionRef =>
    ({
      file: session.file,
      id: session.sessionId,
      cwd: session.cwd,
      title: session.title,
      timestamp: session.updatedAt,
      preview: session.preview,
      branches: [],
    }) as SessionRef;

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-3 py-6 sm:px-6 lg:max-w-5xl lg:px-8 lg:py-8">
        <header className="flex flex-col gap-1">
          <h1 className="text-display font-semibold">Recent chats</h1>
          <p className="text-body text-muted-foreground">
            Pick up where Pi left off, on this device or the other one.
          </p>
        </header>

        {recent === undefined ? (
          <RowSkeletons count={4} />
        ) : recent.length === 0 ? (
          <Empty className="border border-border bg-card text-card-foreground">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <MessageSquarePlusIcon />
              </EmptyMedia>
              <EmptyTitle>No chats yet</EmptyTitle>
              <EmptyDescription>
                Start a chat in a project below. The first prompt creates the
                session.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <section className="flex flex-col gap-2">
            <h2 className="text-caption font-medium uppercase tracking-wide text-muted-foreground">
              Continue
            </h2>
            <ItemGroup className="grid grid-cols-1 gap-2 @3xl/main:grid-cols-2">
              {recent.map((session) => (
                <Item
                  key={session.file}
                  variant="outline"
                  size="sm"
                  className="min-h-16 cursor-pointer text-left hover:bg-accent hover:text-accent-foreground"
                  render={
                    <button
                      type="button"
                      aria-label={`Open chat ${(session.title || "Untitled session").slice(0, 80)}`}
                      onClick={() => onOpen(toRef(session))}
                    />
                  }
                >
                  <ItemMedia
                    variant="icon"
                    className="size-8 shrink-0 bg-accent text-accent-foreground"
                  >
                    <MessageSquareIcon />
                  </ItemMedia>
                  <ItemContent className="min-w-0 gap-0.5">
                    <ItemTitle className="block w-full truncate text-body font-medium">
                      {session.title || "Untitled session"}
                    </ItemTitle>
                    {session.preview && (
                      <ItemDescription className="w-full truncate text-small">
                        {session.preview}
                      </ItemDescription>
                    )}
                    <span className="flex items-center gap-1.5 text-caption text-muted-foreground">
                      <span className="truncate">
                        {projectName(session.cwd)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="shrink-0 tabular-nums">
                        {relTime(session.updatedAt)}
                      </span>
                      {session.branchCount > 1 && (
                        <Badge
                          variant="secondary"
                          className="shrink-0 tabular-nums"
                        >
                          <GitBranchIcon aria-hidden="true" />
                          {session.branchCount}
                        </Badge>
                      )}
                    </span>
                  </ItemContent>
                </Item>
              ))}
            </ItemGroup>
          </section>
        )}

        <section className="flex flex-col gap-2">
          <h2 className="text-caption font-medium uppercase tracking-wide text-muted-foreground">
            Start in a project
          </h2>
          {!projects && <RowSkeletons count={2} />}
          <ItemGroup className="grid grid-cols-1 gap-2 @xl/main:grid-cols-2 @4xl/main:grid-cols-3">
            {(projects?.directories ?? [])
              .filter((project) => !project.system)
              .map((project) => (
                <Item
                  key={project.path}
                  variant="outline"
                  size="sm"
                  className="min-h-14 cursor-pointer text-left hover:bg-accent hover:text-accent-foreground"
                  render={
                    <button
                      type="button"
                      aria-label={`New chat in ${project.name}`}
                      onClick={() => void onNew(project.path)}
                    />
                  }
                >
                  <ItemMedia
                    variant="icon"
                    className="size-8 shrink-0 bg-accent text-accent-foreground"
                  >
                    <MessageSquarePlusIcon />
                  </ItemMedia>
                  <ItemContent className="min-w-0 gap-0">
                    <ItemTitle className="block w-full truncate text-body font-normal">
                      {project.name}
                    </ItemTitle>
                    <ItemDescription className="text-caption tabular-nums">
                      {project.sessions.length}{" "}
                      {project.sessions.length === 1 ? "session" : "sessions"}
                    </ItemDescription>
                  </ItemContent>
                </Item>
              ))}
          </ItemGroup>
        </section>
      </div>
    </div>
  );
}
