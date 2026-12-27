// AI Elements Tool: a Trace line for a tool call. Known tools collapse to a
// one-line summary headline and expand onto summary rows plus the output
// returned by the Pi session; unknown tools fall back to raw input JSON.

import { CircleAlertIcon, LoaderCircleIcon, WrenchIcon } from "lucide-react";
import type { Json } from "../../lib/session";
import { looksLikeStack } from "../../lib/session";
import { summarizeTool } from "../../lib/tool-summary";
import {
  CodeBlock,
  CodeBlockContent,
  CodeBlockHeader,
  CodeBlockTitle,
} from "../ui/code-block";
import {
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "../ui/trace";
import { StackTrace } from "./stack-trace";

function json(value: Json): string {
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

function SummaryLines({
  lines,
}: {
  lines: { label: string; value: string }[];
}) {
  return (
    <div className="flex flex-col gap-1 border border-border bg-card px-3 py-2 text-card-foreground">
      {lines.map((line, index) => (
        <div key={`${line.label}-${index}`} className="flex gap-2 text-small">
          <span className="shrink-0 font-medium text-muted-foreground">
            {line.label}
          </span>
          <span className="min-w-0 whitespace-pre-wrap break-words">
            {line.value}
          </span>
        </div>
      ))}
    </div>
  );
}

export function ToolRow({
  name,
  args,
  details,
  result,
  running = false,
  failed = false,
  terminal = false,
}: {
  name: string;
  args: Json;
  details?: Json | null;
  result?: string;
  running?: boolean;
  failed?: boolean;
  terminal?: boolean;
}) {
  const summary = terminal ? null : summarizeTool(name, args, details, result);
  const label = terminal
    ? str(args.command) || name
    : (summary?.headline ?? name);
  const icon = terminal ? null : <WrenchIcon />;
  const line = (
    <TraceLine status={running ? "running" : failed ? "error" : undefined}>
      <TraceIcon>
        {running ? (
          <LoaderCircleIcon className="animate-spin motion-reduce:animate-none" />
        ) : failed ? (
          <CircleAlertIcon />
        ) : (
          icon
        )}
      </TraceIcon>
      <TraceTitle className="font-mono text-small">
        {running ? "Running" : failed ? "Failed to run" : "Ran"} {label}
      </TraceTitle>
    </TraceLine>
  );

  const hasLines = Boolean(summary?.lines.length);
  const showInput = !hasLines;
  if (result === undefined && !showInput) return line;
  if (result === undefined && !running) return line;
  return (
    <TraceCollapsible defaultOpen={running || failed}>
      <TraceCollapsibleTrigger>{line}</TraceCollapsibleTrigger>
      <TraceCollapsibleContent className="flex flex-col gap-2">
        {hasLines && summary && <SummaryLines lines={summary.lines} />}
        {showInput && (
          <CodeBlock size="sm">
            <CodeBlockHeader>
              <CodeBlockTitle className="text-caption">Input</CodeBlockTitle>
            </CodeBlockHeader>
            <CodeBlockContent wrap className="max-h-40 font-mono text-caption">
              {json(args)}
            </CodeBlockContent>
          </CodeBlock>
        )}
        {result !== undefined &&
          (looksLikeStack(result) ? (
            <StackTrace stack={result} />
          ) : (
            <CodeBlock size="sm" variant={failed ? "destructive" : "default"}>
              <CodeBlockHeader>
                <CodeBlockTitle className="text-caption">Output</CodeBlockTitle>
              </CodeBlockHeader>
              <CodeBlockContent
                wrap
                className="max-h-64 font-mono text-caption"
              >
                {result.slice(0, 8000)}
              </CodeBlockContent>
            </CodeBlock>
          ))}
      </TraceCollapsibleContent>
    </TraceCollapsible>
  );
}

function str(value: unknown): string {
  return typeof value === "string" ? value : "";
}
