// AI Elements Queue: the steering and follow-up messages waiting on a turn.
// Pi reports the queue when a run is stopped, and the composer records items
// as they are queued, so the rows always reflect real pending messages.

import {
  CornerDownRightIcon,
  ListChecksIcon,
  ListTodoIcon,
} from "lucide-react";
import { withStableKeys } from "../../lib/keys";
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "../ui/trace";

export function Queue({
  steering,
  followUp,
}: {
  steering: string[];
  followUp: string[];
}) {
  if (!steering.length && !followUp.length) return null;
  return (
    <Trace className="rounded-none border border-border bg-card p-2 text-card-foreground">
      {steering.length > 0 && (
        <TraceCollapsible defaultOpen>
          <TraceCollapsibleTrigger>
            <TraceLine>
              <TraceIcon>
                <CornerDownRightIcon />
              </TraceIcon>
              <TraceTitle>{steering.length} steering this turn</TraceTitle>
            </TraceLine>
          </TraceCollapsibleTrigger>
          <TraceCollapsibleContent>
            <Trace>
              {withStableKeys(steering, (message) => message).map(
                ({ value: message, key }) => (
                  <TraceLine key={key}>
                    <TraceIcon>
                      <ListTodoIcon />
                    </TraceIcon>
                    <TraceTitle className="whitespace-normal text-small">
                      {message}
                    </TraceTitle>
                  </TraceLine>
                ),
              )}
            </Trace>
          </TraceCollapsibleContent>
        </TraceCollapsible>
      )}
      {followUp.length > 0 && (
        <TraceCollapsible defaultOpen>
          <TraceCollapsibleTrigger>
            <TraceLine>
              <TraceIcon>
                <ListChecksIcon />
              </TraceIcon>
              <TraceTitle>{followUp.length} follow-ups queued</TraceTitle>
            </TraceLine>
          </TraceCollapsibleTrigger>
          <TraceCollapsibleContent>
            <Trace>
              {withStableKeys(followUp, (message) => message).map(
                ({ value: message, key }) => (
                  <TraceLine key={key}>
                    <TraceIcon>
                      <CornerDownRightIcon />
                    </TraceIcon>
                    <TraceTitle className="whitespace-normal text-small">
                      {message}
                    </TraceTitle>
                  </TraceLine>
                ),
              )}
            </Trace>
          </TraceCollapsibleContent>
        </TraceCollapsible>
      )}
    </Trace>
  );
}
