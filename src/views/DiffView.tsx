// Diff is a full page: file tree on the left, split diff on the right on
// desktop, single column on mobile. Revert asks through the Confirmation
// pattern before calling the real action.

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileDiffIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { api } from "../api";
import { Confirmation } from "../components/ai-elements/confirmation";
import { FileTree } from "../components/ai-elements/file-tree";
import { PanelHeader } from "../components/chat/PanelHeader";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import {
  CodeBlock,
  CodeBlockContent,
  CodeBlockLine,
} from "../components/ui/code-block";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "../components/ui/empty";
import { Skeleton } from "../components/ui/skeleton";
import { Spinner } from "../components/ui/spinner";
import { patchFor } from "../lib/git-diff";
import { withStableKeys } from "../lib/keys";
import { CACHE, queryKeys } from "../lib/query-cache";
import { str } from "../lib/session";

function DiffLines({ patch }: { patch: string }) {
  return (
    <CodeBlockContent className="max-h-[70vh] font-mono text-caption">
      {withStableKeys(patch.split("\n"), (line) => line).map(
        ({ value: line, key }) => (
          <CodeBlockLine
            key={key}
            variant={
              line.startsWith("+")
                ? "added"
                : line.startsWith("-")
                  ? "removed"
                  : "default"
            }
          >
            {line.startsWith("+") || line.startsWith("-")
              ? line.slice(1)
              : line}
          </CodeBlockLine>
        ),
      )}
    </CodeBlockContent>
  );
}

export function DiffView({
  cwd,
  onBack,
  notice,
}: {
  cwd: string;
  onBack: () => void;
  notice: (message: string) => void;
}) {
  const queryClient = useQueryClient();
  const diff = useQuery({
    queryKey: queryKeys.gitDiff(cwd),
    queryFn: () => api.getGitDiff({ cwd }),
    ...CACHE.gitDiff,
  });
  const [selected, setSelected] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const revert = useMutation({
    mutationFn: (path: string) => api.revertFile({ cwd, path }),
    onSuccess: (_response, path) => {
      setConfirming(null);
      notice(`Reverted ${path}`);
      void queryClient.invalidateQueries({ queryKey: queryKeys.gitDiff(cwd) });
    },
    onError: (error: Error) => notice(error.message),
  });

  const files = useMemo(() => diff.data?.files ?? [], [diff.data?.files]);
  const paths = useMemo(() => files.map((file) => file.path), [files]);
  const patch = str(diff.data?.patch ?? diff.data?.diff);
  const active = selected ?? paths[0] ?? null;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PanelHeader title="Git changes" onBack={onBack}>
        <Badge variant="secondary" className="shrink-0 tabular-nums">
          {files.length} files
        </Badge>
      </PanelHeader>
      {!files.length && !diff.isPending ? (
        <div className="flex min-h-0 flex-1 items-center justify-center px-4">
          <Empty className="max-w-sm border border-border bg-card py-10 text-card-foreground">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <FileDiffIcon />
              </EmptyMedia>
              <EmptyTitle>Working tree is clean</EmptyTitle>
              <EmptyDescription>
                Edits Pi makes in this project show up here as a reviewable
                diff.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        </div>
      ) : (
        <div className="grid min-h-0 flex-1 gap-4 overflow-y-auto p-4 sm:px-6 md:overflow-hidden md:grid-cols-[minmax(200px,260px)_minmax(0,1fr)] lg:grid-cols-[minmax(220px,300px)_minmax(0,1fr)]">
          <aside className="min-h-0 shrink-0 overflow-y-auto border-b border-border pb-3 md:border-b-0 md:border-r md:pr-3">
            <FileTree paths={paths} selected={active} onSelect={setSelected} />
            {diff.isPending && (
              <div
                className="flex flex-col gap-2 px-1 py-3"
                role="status"
                aria-label="Loading diff"
              >
                {Array.from({ length: 5 }, (_, index) => (
                  // fixed placeholder rows
                  <Skeleton
                    key={index}
                    className="h-8 w-full motion-reduce:animate-none"
                  />
                ))}
              </div>
            )}
          </aside>
          <section className="flex min-h-0 min-w-0 flex-col gap-3 overflow-y-auto">
            {active && (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <FileDiffIcon className="shrink-0 text-muted-foreground" />
                  <span className="min-w-0 flex-1 truncate font-mono text-small">
                    {active}
                  </span>
                  {confirming === active ? (
                    <Confirmation
                      title={`Revert ${active}?`}
                      description="This discards the uncommitted changes in this file."
                      approveLabel="Confirm revert"
                      denyLabel="Keep changes"
                      onApprove={() =>
                        void revert.mutateAsync(active).catch(() => {})
                      }
                      onDeny={() => setConfirming(null)}
                    />
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setConfirming(active)}
                      className="min-h-11 lg:min-h-9"
                      disabled={revert.isPending}
                    >
                      {revert.isPending && <Spinner data-icon="inline-start" />}
                      Revert
                    </Button>
                  )}
                </div>
                <CodeBlock>
                  <DiffLines patch={patchFor(active, patch)} />
                </CodeBlock>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
