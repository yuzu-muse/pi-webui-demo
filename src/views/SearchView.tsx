// Session search as a full view, not a command dialog.

import { SearchIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { PanelHeader } from "../components/chat/PanelHeader";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "../components/ui/empty";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "../components/ui/input-group";
import { Item, ItemContent, ItemGroup, ItemTitle } from "../components/ui/item";
import { Badge } from "../components/ui/badge";
import { Skeleton } from "../components/ui/skeleton";
import type { Projects, SessionRef } from "../lib/session";
import { projectName, relTime } from "../lib/session";

export function SearchView({
  projects,
  onBack,
  onOpen,
}: {
  projects: Projects | undefined;
  onBack: () => void;
  onOpen: (session: SessionRef) => void;
}) {
  const [query, setQuery] = useState("");
  const all = useMemo(
    () =>
      (projects?.directories ?? []).flatMap((directory) => directory.sessions),
    [projects],
  );
  const byFileOrId = useMemo(() => {
    const map = new Map<string, SessionRef>();
    for (const session of all) {
      map.set(session.file, session);
      map.set(session.id, session);
    }
    return map;
  }, [all]);
  const parentTitleOf = (session: SessionRef) =>
    session.parentSession
      ? (byFileOrId.get(session.parentSession)?.title ?? "")
      : "";
  const hits = all
    .filter((session) => {
      const isSubagent = Boolean(session.parentSession || session.agentRole);
      const haystack = [
        session.title,
        session.cwd,
        session.file,
        session.preview ?? "",
        session.agentRole ?? "",
        parentTitleOf(session),
        isSubagent ? "subagent" : "",
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(query.toLowerCase());
    })
    .slice(0, 30);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PanelHeader title="Search chats" onBack={onBack} />
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 lg:px-8">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
          <InputGroup>
            <InputGroupInput
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label="Search sessions"
              placeholder="Search by title, project or file"
              className="min-h-12 text-body"
            />
            <InputGroupAddon>
              <SearchIcon />
            </InputGroupAddon>
          </InputGroup>
          {!projects ? (
            <div
              className="flex flex-col gap-2"
              role="status"
              aria-label="Loading chats"
            >
              {Array.from({ length: 5 }, (_, index) => (
                // fixed placeholder rows
                <Skeleton
                  key={index}
                  className="h-14 w-full motion-reduce:animate-none"
                />
              ))}
            </div>
          ) : hits.length > 0 ? (
            <ItemGroup className="gap-0 divide-y divide-border px-1">
              {hits.map((session) => (
                <Item
                  key={session.file}
                  size="sm"
                  className="min-h-14 cursor-pointer px-2.5 text-left hover:bg-accent hover:text-accent-foreground"
                  render={
                    <button
                      type="button"
                      aria-label={`Open chat ${(session.title || "Untitled session").slice(0, 80)}`}
                      onClick={() => onOpen(session)}
                    />
                  }
                >
                  <ItemContent className="min-w-0 gap-0.5">
                    <ItemTitle className="block w-full truncate text-body font-normal">
                      {session.title || "Untitled session"}
                    </ItemTitle>
                    <span className="flex items-center gap-1.5 text-caption tabular-nums text-muted-foreground">
                      <span className="truncate">
                        {projectName(session.cwd)} ·{" "}
                        {relTime(session.timestamp)}
                      </span>
                      {session.parentSession && (
                        <Badge variant="secondary" className="shrink-0">
                          {session.agentRole ?? "subagent"}
                        </Badge>
                      )}
                    </span>
                  </ItemContent>
                </Item>
              ))}
            </ItemGroup>
          ) : (
            <Empty className="border border-border bg-card py-10 text-card-foreground">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <SearchIcon />
                </EmptyMedia>
                <EmptyTitle>No chats match</EmptyTitle>
                <EmptyDescription>
                  Try a shorter word, or a project name instead of the full
                  path.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
        </div>
      </div>
    </div>
  );
}
