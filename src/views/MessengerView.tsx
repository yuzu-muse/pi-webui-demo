// Peers registered in the pi_messenger registry on this VM, as a full view.

import { useQuery } from "@tanstack/react-query";
import { RotateCwIcon, UsersIcon } from "lucide-react";
import { api } from "../api";
import { PanelHeader } from "../components/chat/PanelHeader";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import {
  Empty,
  EmptyContent,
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
import { projectName } from "../lib/session";

export function MessengerView({ onBack }: { onBack: () => void }) {
  const query = useQuery({
    queryKey: ["messenger"],
    queryFn: () => api.getMessenger({}),
    staleTime: 30_000,
    gcTime: 5 * 60_000,
  });
  const available = query.data?.available === true;
  const peers = query.data?.peers ?? [];

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PanelHeader title="Peers" onBack={onBack} />
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 lg:px-8">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
          {query.isPending ? (
            <div
              className="flex flex-col gap-2"
              role="status"
              aria-label="Loading peers"
            >
              {Array.from({ length: 3 }, (_, index) => (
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
                  <UsersIcon />
                </EmptyMedia>
                <EmptyTitle>Peers unavailable</EmptyTitle>
                <EmptyDescription>{query.error.message}</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button
                  onClick={() => void query.refetch()}
                  className="min-h-11"
                >
                  <RotateCwIcon data-icon="inline-start" /> Retry
                </Button>
              </EmptyContent>
            </Empty>
          ) : !available || peers.length === 0 ? (
            <Empty className="border border-border bg-card py-10 text-card-foreground">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <UsersIcon />
                </EmptyMedia>
                <EmptyTitle>No peers registered</EmptyTitle>
                <EmptyDescription>
                  The messenger registry lives on this VM. Peers appear here
                  once a Pi session registers itself.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <ItemGroup className="gap-2">
              {peers.map((peer, index) => (
                <Item
                  key={peer.sessionId ?? peer.name ?? `peer-${index}`}
                  variant="outline"
                  size="sm"
                  className="min-h-11 text-left"
                >
                  <ItemMedia
                    variant="icon"
                    className="size-8 shrink-0 bg-accent text-accent-foreground"
                  >
                    <UsersIcon />
                  </ItemMedia>
                  <ItemContent className="min-w-0 gap-0.5">
                    <ItemTitle className="block w-full truncate text-body font-normal">
                      {peer.name ?? "Peer"}
                    </ItemTitle>
                    <ItemDescription className="flex flex-wrap items-center gap-1.5 text-caption tabular-nums">
                      {peer.model && <span>{peer.model}</span>}
                      {peer.model && peer.cwd && (
                        <span aria-hidden="true">·</span>
                      )}
                      {peer.cwd && <span>{projectName(peer.cwd)}</span>}
                    </ItemDescription>
                    {peer.statusMessage && (
                      <span className="truncate text-small text-muted-foreground">
                        {peer.statusMessage}
                      </span>
                    )}
                    {peer.reservations && peer.reservations.length > 0 && (
                      <span className="flex flex-wrap gap-1 pt-0.5">
                        {peer.reservations.map((reservation, rIndex) => (
                          <Badge
                            key={`${reservation.pattern ?? "reservation"}-${rIndex}`}
                            variant="secondary"
                            className="max-w-full truncate"
                            title={reservation.reason ?? undefined}
                          >
                            {reservation.pattern ?? "reserved"}
                          </Badge>
                        ))}
                      </span>
                    )}
                  </ItemContent>
                </Item>
              ))}
            </ItemGroup>
          )}
        </div>
      </div>
    </div>
  );
}
