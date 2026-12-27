// Subagent runs launched from the open session, as a full view. Rows with a
// session file open the read-only subagent transcript panel.

import { useQuery } from "@tanstack/react-query";
import { BotIcon } from "lucide-react";
import { type ApiResponse, api } from "../api";
import { PanelHeader } from "../components/chat/PanelHeader";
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

export type SubagentRun = ApiResponse<
  typeof api,
  "getSubagents"
>["runs"][number];

function formatDuration(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms)) return "";
  const totalSeconds = Math.round(ms / 1000);
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes < 60) return seconds ? `${minutes}m ${seconds}s` : `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
}

function formatTokens(total: number | null | undefined): string {
  if (total === null || total === undefined || !Number.isFinite(total))
    return "";
  if (total < 1000) return `${total} tokens`;
  const thousands = total / 1000;
  const rounded =
    thousands >= 100
      ? String(Math.round(thousands))
      : String(Math.round(thousands * 10) / 10).replace(/\.0$/, "");
  return `${rounded}k tokens`;
}

function metaLine(run: SubagentRun): string {
  const parts: string[] = [];
  if (run.model) parts.push(run.model);
  if (run.thinking) parts.push(run.thinking);
  const duration = formatDuration(run.durationMs);
  if (duration) parts.push(duration);
  if (run.turnCount !== null && run.turnCount !== undefined)
    parts.push(`${run.turnCount} ${run.turnCount === 1 ? "turn" : "turns"}`);
  if (run.toolCount !== null && run.toolCount !== undefined)
    parts.push(
      `${run.toolCount} ${run.toolCount === 1 ? "tool use" : "tool uses"}`,
    );
  const tokens = formatTokens(run.totalTokens);
  if (tokens) parts.push(tokens);
  return parts.join(" · ");
}

function stateText(raw: string): string {
  const normalized = raw.toLowerCase();
  if (normalized === "complete" || normalized === "completed")
    return raw === "done" ? "done" : `done (${raw})`;
  return raw || "unknown";
}

export function SubagentsView({
  file,
  onBack,
  onOpenRun,
}: {
  file: string;
  onBack: () => void;
  onOpenRun: (run: SubagentRun) => void;
}) {
  const query = useQuery({
    queryKey: ["subagents", file],
    queryFn: () => api.getSubagents({ file }),
    staleTime: 30_000,
    gcTime: 5 * 60_000,
  });
  const runs = query.data?.runs ?? [];

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PanelHeader title="Subagents" onBack={onBack} />
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 lg:px-8">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
          {query.isPending ? (
            <div
              className="flex flex-col gap-2"
              role="status"
              aria-label="Loading subagents"
            >
              {Array.from({ length: 4 }, (_, index) => (
                <Skeleton
                  key={index}
                  className="h-16 w-full motion-reduce:animate-none"
                />
              ))}
            </div>
          ) : query.isError ? (
            <Empty className="border border-border bg-card py-10 text-card-foreground">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <BotIcon />
                </EmptyMedia>
                <EmptyTitle>Subagents unavailable</EmptyTitle>
                <EmptyDescription>{query.error.message}</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : runs.length === 0 ? (
            <Empty className="border border-border bg-card py-10 text-card-foreground">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <BotIcon />
                </EmptyMedia>
                <EmptyTitle>No subagents yet</EmptyTitle>
                <EmptyDescription>
                  Runs launched from this session will appear here.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <ItemGroup className="gap-2">
              {runs.map((run, index) => {
                const title = run.agent ?? run.label ?? "Subagent";
                const subtitle = run.taskSummary ?? run.label ?? "";
                const meta = metaLine(run);
                const clickable = Boolean(run.sessionFile);
                const row = (
                  <>
                    <ItemMedia
                      variant="icon"
                      className="size-8 shrink-0 bg-accent text-accent-foreground"
                    >
                      <BotIcon />
                    </ItemMedia>
                    <ItemContent className="min-w-0 gap-0.5">
                      <span className="flex items-center gap-2">
                        <ItemTitle className="min-w-0 truncate text-body font-normal">
                          {title}
                        </ItemTitle>
                        <Badge
                          variant="secondary"
                          className="shrink-0"
                          data-state={run.state}
                        >
                          {stateText(run.state)}
                        </Badge>
                      </span>
                      {subtitle && (
                        <ItemDescription className="w-full truncate text-small">
                          {subtitle}
                        </ItemDescription>
                      )}
                      {meta && (
                        <span className="truncate text-caption tabular-nums text-muted-foreground">
                          {meta}
                        </span>
                      )}
                    </ItemContent>
                  </>
                );
                return clickable ? (
                  <Item
                    key={run.runId ?? `${run.sessionFile}-${index}`}
                    variant="outline"
                    size="sm"
                    className="min-h-11 cursor-pointer text-left hover:bg-accent hover:text-accent-foreground"
                    render={
                      <button
                        type="button"
                        aria-label={`Open subagent transcript ${title}`}
                        onClick={() => onOpenRun(run)}
                      />
                    }
                  >
                    {row}
                  </Item>
                ) : (
                  <Item
                    key={run.runId ?? `run-${index}`}
                    variant="outline"
                    size="sm"
                    className="min-h-11 text-left"
                  >
                    {row}
                  </Item>
                );
              })}
            </ItemGroup>
          )}
        </div>
      </div>
    </div>
  );
}
