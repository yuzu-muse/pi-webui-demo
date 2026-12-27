// AI Elements Reasoning: a Trace line that opens while the model thinks and
// folds shut as "Thought" once the answer starts.

import { CircleCheckIcon, LoaderCircleIcon } from "lucide-react";
import { useState } from "react";
import {
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "../ui/trace";

export function Reasoning({
  text,
  running,
  duration,
}: {
  text: string;
  running: boolean;
  duration?: string;
}) {
  const [open, setOpen] = useState<boolean>();
  const line = (
    <TraceLine status={running ? "running" : undefined}>
      <TraceIcon>
        {running ? (
          <LoaderCircleIcon className="animate-spin motion-reduce:animate-none" />
        ) : (
          <CircleCheckIcon />
        )}
      </TraceIcon>
      <TraceTitle>
        {running
          ? "Thinking"
          : duration
            ? `Thought for ${duration}`
            : "Thought"}
      </TraceTitle>
    </TraceLine>
  );

  if (!text) return line;
  return (
    <TraceCollapsible open={open ?? running} onOpenChange={setOpen}>
      <TraceCollapsibleTrigger>{line}</TraceCollapsibleTrigger>
      <TraceCollapsibleContent className="whitespace-pre-wrap text-small text-muted-foreground">
        {text}
      </TraceCollapsibleContent>
    </TraceCollapsible>
  );
}
