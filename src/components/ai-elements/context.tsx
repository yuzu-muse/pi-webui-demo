// AI Elements Context: the context-window meter and token breakdown. The
// shadcn demo puts this in a hover card; here it lives in the full Context
// view so nothing floats over the chat.

import { num } from "../../lib/session";
import { Progress } from "../ui/progress";

export function formatTokens(value: number): string {
  if (value < 1000) return String(value);
  return `${(value / 1000).toFixed(1).replace(/\.0$/, "")}k`;
}

export function ContextMeter({
  stats,
}: {
  stats: Record<string, unknown> | undefined;
}) {
  const usage =
    (stats?.contextUsage as Record<string, unknown> | undefined) ?? {};
  const tokens = (stats?.tokens as Record<string, unknown> | undefined) ?? {};
  const used = num(usage.tokens);
  const window = num(usage.contextWindow);
  const percent = num(usage.percent);
  const rows = [
    ["Input", num(tokens.input)],
    ["Output", num(tokens.output)],
    ["Cache read", num(tokens.cacheRead)],
    ["Cache write", num(tokens.cacheWrite)],
  ] as const;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-title font-semibold">Context window</h2>
        <span className="font-mono text-title tabular-nums">
          {percent.toFixed(1)}%
        </span>
      </div>
      <Progress value={Math.min(100, percent)} aria-label="Context used" />
      <p className="text-small text-muted-foreground">
        {formatTokens(used)} of {formatTokens(window)} tokens
      </p>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-body">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="text-right font-mono text-small tabular-nums">
              {value.toLocaleString()}
            </dd>
          </div>
        ))}
        <dt className="text-muted-foreground">Session cost</dt>
        <dd className="text-right font-mono text-small tabular-nums">
          ${num(stats?.cost).toFixed(4)}
        </dd>
      </dl>
    </div>
  );
}
