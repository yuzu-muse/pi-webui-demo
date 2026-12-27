// Context is a full page: token/cost meter, loaded instruction files,
// capabilities, compact and export.

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileTextIcon, HistoryIcon } from "lucide-react";
import { useState } from "react";
import { api } from "../api";
import { ContextMeter } from "../components/ai-elements/context";
import { PanelHeader } from "../components/chat/PanelHeader";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "../components/ui/card";
import { CodeBlock, CodeBlockContent } from "../components/ui/code-block";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "../components/ui/item";
import { Skeleton } from "../components/ui/skeleton";
import { Spinner } from "../components/ui/spinner";
import { Textarea } from "../components/ui/textarea";
import {
  CACHE,
  invalidateKeys,
  keysForRunControl,
  queryKeys,
} from "../lib/query-cache";
import type { Json } from "../lib/session";
import { str } from "../lib/session";

export function ContextView({
  cwd,
  sessionFile,
  onBack,
  notice,
}: {
  cwd: string;
  sessionFile: string;
  onBack: () => void;
  notice: (message: string) => void;
}) {
  const [instructions, setInstructions] = useState("");
  const queryClient = useQueryClient();
  const stats = useQuery({
    queryKey: queryKeys.stats(cwd),
    queryFn: () => api.getSessionStats({ cwd }),
    ...CACHE.stats,
  });
  const state = useQuery({
    queryKey: queryKeys.piState(cwd),
    queryFn: () => api.getPiState({ cwd }),
    ...CACHE.piState,
  });
  const files = useQuery({
    queryKey: queryKeys.contextFiles(cwd),
    queryFn: () => api.getContextFiles({ cwd }),
    ...CACHE.contextFiles,
  });
  const compact = useMutation({
    mutationFn: () =>
      api.compactSession({
        cwd,
        sessionFile,
        customInstructions: instructions.trim() || undefined,
      }),
    onSuccess: () => {
      notice("Compaction started. It can take a while on long sessions.");
      void invalidateKeys(queryClient, [
        ...keysForRunControl(cwd, null),
        ["session-entries"],
      ]);
    },
    onError: (error: Error) => notice(error.message),
  });
  const exportHtml = useMutation({
    mutationFn: () => api.exportSession({ cwd, sessionFile }),
    onSuccess: (response) =>
      notice(`Exported: ${str((response as Json).outputPath, "done")}`),
    onError: (error: Error) => notice(error.message),
  });
  const capabilities =
    (state.data?.capabilities as Json | undefined) ??
    (stats.data?.capabilities as Json | undefined);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PanelHeader title="Context" onBack={onBack} />
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6 lg:px-8">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-8">
          {stats.data ? (
            <ContextMeter stats={stats.data as Record<string, unknown>} />
          ) : stats.isPending ? (
            <div
              className="flex flex-col gap-3"
              role="status"
              aria-label="Loading usage"
            >
              <Skeleton className="h-7 w-48 motion-reduce:animate-none" />
              <Skeleton className="h-2 w-full motion-reduce:animate-none" />
              <Skeleton className="h-24 w-full motion-reduce:animate-none" />
            </div>
          ) : (
            <p className="text-body text-muted-foreground">
              {stats.error?.message}
            </p>
          )}
          <p className="text-small text-muted-foreground">
            Hy4 on OpenCode Go is the free model in use; the dollar figure is
            the API-equivalent cost.
          </p>

          <section className="flex flex-col gap-2">
            <h2 className="text-title font-semibold">Instruction files</h2>
            <ItemGroup className="gap-2">
              {(files.data?.files ?? []).map((file) => (
                <Item
                  key={file.path}
                  variant="outline"
                  size="sm"
                  className="min-h-11"
                >
                  <ItemMedia variant="icon">
                    <FileTextIcon />
                  </ItemMedia>
                  <ItemContent className="min-w-0">
                    <ItemTitle className="block w-full truncate font-mono text-small font-normal">
                      {file.path}
                    </ItemTitle>
                  </ItemContent>
                  <ItemActions>
                    <Badge variant="secondary">{file.scope}</Badge>
                  </ItemActions>
                </Item>
              ))}
            </ItemGroup>
            {files.data?.files.length === 0 && (
              <p className="text-body text-muted-foreground">
                None found for this directory.
              </p>
            )}
            {files.isPending && (
              <div
                className="flex flex-col gap-2"
                role="status"
                aria-label="Loading files"
              >
                <Skeleton className="h-11 w-full motion-reduce:animate-none" />
                <Skeleton className="h-11 w-full motion-reduce:animate-none" />
              </div>
            )}
            <p className="text-small text-muted-foreground">
              Standing rules apply to every run: never commit or push unless
              asked, Bun only, uv only, trash not rm -rf, smallest complete
              change.
            </p>
          </section>

          {capabilities && (
            <section className="flex flex-col gap-2">
              <h2 className="text-title font-semibold">Capabilities</h2>
              <CodeBlock>
                <CodeBlockContent
                  wrap
                  className="max-h-72 font-mono text-caption"
                >
                  {JSON.stringify(capabilities, null, 2).slice(0, 3000)}
                </CodeBlockContent>
              </CodeBlock>
            </section>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-title font-semibold">
                Compact and export
              </CardTitle>
              <CardDescription className="text-small">
                Compaction summarises older turns to free context. Export writes
                the session as HTML.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Textarea
                value={instructions}
                onChange={(event) => setInstructions(event.target.value)}
                rows={2}
                aria-label="Custom compaction instructions"
                placeholder="Optional: what to keep in the summary"
                className="text-body"
              />
            </CardContent>
            <CardFooter className="flex-wrap gap-2">
              <Button
                onClick={() => void compact.mutateAsync().catch(() => {})}
                disabled={compact.isPending}
                className="min-h-11 lg:min-h-9"
              >
                {compact.isPending ? (
                  <Spinner data-icon="inline-start" />
                ) : (
                  <HistoryIcon data-icon="inline-start" />
                )}
                Compact now
              </Button>
              <Button
                variant="outline"
                onClick={() => void exportHtml.mutateAsync().catch(() => {})}
                disabled={exportHtml.isPending}
                className="min-h-11 lg:min-h-9"
              >
                {exportHtml.isPending ? (
                  <Spinner data-icon="inline-start" />
                ) : (
                  <FileTextIcon data-icon="inline-start" />
                )}
                Export HTML
              </Button>
            </CardFooter>
          </Card>
        </div>
      </div>
    </div>
  );
}
