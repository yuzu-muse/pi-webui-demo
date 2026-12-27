// AI Elements Stack Trace: a failed tool call with its frames, copied from the
// shadcn docs pattern and kept in the Trace family.

import { CircleXIcon, FileCodeIcon, LayersIcon } from "lucide-react";
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "../ui/trace";

function parseFrame(line: string) {
  const match = /^at (.+) \((.+):(\d+):(\d+)\)$/.exec(line);
  return {
    line,
    name: match?.[1] ?? "",
    file: match?.[2] ?? "",
    lineNumber: match?.[3] ?? "",
    internal: line.includes("node_modules") || line.includes("node:"),
  };
}

export function StackTrace({ stack }: { stack: string }) {
  const [error, ...raw] = stack.split("\n").map((line) => line.trim());
  const frames = raw.map(parseFrame);
  const own = frames.filter((frame) => !frame.internal);
  const internal = frames.filter((frame) => frame.internal);

  return (
    <TraceCollapsible defaultOpen>
      <TraceCollapsibleTrigger>
        <TraceLine status="error">
          <TraceIcon>
            <CircleXIcon />
          </TraceIcon>
          <TraceTitle className="font-mono text-caption">
            Failed: {error}
          </TraceTitle>
        </TraceLine>
      </TraceCollapsibleTrigger>
      <TraceCollapsibleContent className="flex flex-col gap-2">
        <p className="font-mono text-caption text-destructive">{error}</p>
        <Trace>
          {own.map((frame) => (
            <TraceLine key={frame.line}>
              <TraceIcon>
                <FileCodeIcon />
              </TraceIcon>
              <TraceTitle className="font-mono text-caption">
                {frame.name} in {frame.file}:{frame.lineNumber}
              </TraceTitle>
            </TraceLine>
          ))}
          {internal.length > 0 && (
            <TraceCollapsible>
              <TraceCollapsibleTrigger>
                <TraceLine>
                  <TraceIcon>
                    <LayersIcon />
                  </TraceIcon>
                  <TraceTitle>{internal.length} framework frames</TraceTitle>
                </TraceLine>
              </TraceCollapsibleTrigger>
              <TraceCollapsibleContent>
                <ol className="flex flex-col gap-1 overflow-x-auto rounded-none border border-border bg-card p-3 font-mono text-caption text-card-foreground">
                  {internal.map((frame) => (
                    <li key={frame.line} className="whitespace-nowrap">
                      {frame.line}
                    </li>
                  ))}
                </ol>
              </TraceCollapsibleContent>
            </TraceCollapsible>
          )}
        </Trace>
      </TraceCollapsibleContent>
    </TraceCollapsible>
  );
}
