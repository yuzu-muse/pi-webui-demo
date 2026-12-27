// Read-only transcript of one subagent run. Entries come from the same
// getEntries action as the main thread; there is no composer and no fork.

import { useQuery } from "@tanstack/react-query";
import { api } from "../api";
import { ChatThread } from "../components/ai-elements/chat";
import { PanelHeader } from "../components/chat/PanelHeader";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "../components/ui/empty";
import { Skeleton } from "../components/ui/skeleton";
import { CACHE, queryKeys } from "../lib/query-cache";
import type { Entry } from "../lib/session";

export function SubagentTranscriptView({
  sessionFile,
  title,
  onBack,
}: {
  sessionFile: string;
  title: string;
  onBack: () => void;
}) {
  const query = useQuery({
    queryKey: queryKeys.entries(sessionFile),
    queryFn: () => api.getEntries({ file: sessionFile }),
    ...CACHE.sessionEntries,
  });

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PanelHeader title={title || "Subagent"} onBack={onBack} />
      <div className="min-h-0 flex-1">
        {query.isPending ? (
          <div
            className="mx-auto flex w-full max-w-3xl flex-col gap-2 px-4 py-6"
            role="status"
            aria-label="Loading transcript"
          >
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton
                key={index}
                className="h-16 w-full motion-reduce:animate-none"
              />
            ))}
          </div>
        ) : query.isError ? (
          <div className="px-4 py-6">
            <Empty className="mx-auto max-w-3xl border border-border bg-card py-10 text-card-foreground">
              <EmptyHeader>
                <EmptyTitle>Transcript unavailable</EmptyTitle>
                <EmptyDescription>{query.error.message}</EmptyDescription>
              </EmptyHeader>
            </Empty>
          </div>
        ) : (
          <ChatThread
            entries={(query.data?.entries ?? []) as Entry[]}
            draft={null}
            running={false}
            steering={[]}
            followUp={[]}
            readOnly
            onFork={() => {}}
          />
        )}
      </div>
    </div>
  );
}
