// AI Elements Terminal: a bash tool call with streaming output in a small
// Code Block. Pi exposes bash calls as ordinary tool calls with output.

import { TerminalIcon } from "lucide-react";
import type { Json } from "../../lib/session";
import { looksLikeStack, str } from "../../lib/session";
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

export function TerminalRow({
  args,
  output,
  running,
  failed,
}: {
  args: Json;
  output?: string;
  running?: boolean;
  failed?: boolean;
}) {
  const command = str(args.command) || "bash";
  const line = (
    <TraceLine status={running ? "running" : failed ? "error" : undefined}>
      <TraceIcon>
        <TerminalIcon />
      </TraceIcon>
      <TraceTitle className="font-mono text-small">
        {running ? "Running" : failed ? "Failed to run" : "Ran"} {command}
      </TraceTitle>
    </TraceLine>
  );
  if (output === undefined) return line;

  return (
    <TraceCollapsible defaultOpen={running || failed}>
      <TraceCollapsibleTrigger>{line}</TraceCollapsibleTrigger>
      <TraceCollapsibleContent>
        {looksLikeStack(output) ? (
          <StackTrace stack={output} />
        ) : (
          <CodeBlock size="sm" variant={failed ? "destructive" : "default"}>
            <CodeBlockHeader>
              <CodeBlockTitle className="text-caption">
                $ {command}
              </CodeBlockTitle>
            </CodeBlockHeader>
            <CodeBlockContent wrap className="max-h-64 font-mono text-caption">
              {output.slice(0, 8000)}
            </CodeBlockContent>
          </CodeBlock>
        )}
      </TraceCollapsibleContent>
    </TraceCollapsible>
  );
}
