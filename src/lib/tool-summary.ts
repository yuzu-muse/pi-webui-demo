// Pure one-line summaries for known Pi tools. ToolRow shows the headline in
// its collapsed trace line and the label/value lines when expanded, so the
// raw input JSON only appears for tools without a summary. Everything here
// tolerates missing or misshapen fields: an unknown shape falls back to the
// bare tool name with no lines.

import type { Json } from "./session";

export type ToolSummaryLine = { label: string; value: string };
export type ToolSummary = { headline: string; lines: ToolSummaryLine[] };

const MAX_EXCERPT = 160;

function isRecord(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function strOf(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function numOf(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** Collapse whitespace, keep the first line, and cap at 160 chars. */
function excerpt(value: unknown, max = MAX_EXCERPT): string {
  const text = strOf(value).replace(/\s+/g, " ").trim();
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trimEnd()}…`;
}

function firstLine(value: unknown, max = MAX_EXCERPT): string {
  const line = strOf(value).split("\n")[0] ?? "";
  return excerpt(line, max);
}

function stringList(value: unknown): string[] {
  if (typeof value === "string") return value ? [value] : [];
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const item of value) {
    if (typeof item === "string" && item) out.push(item);
    else if (isRecord(item)) {
      const text =
        strOf(item.url) ||
        strOf(item.query) ||
        strOf(item.pattern) ||
        strOf(item.path);
      if (text) out.push(text);
    }
  }
  return out;
}

function push(lines: ToolSummaryLine[], label: string, value: string) {
  if (value) lines.push({ label, value });
}

function messengerSummary(args: Json, details: Json | undefined): ToolSummary {
  const action = strOf(args.action) || "action";
  const paths = [
    ...stringList(args.paths),
    ...stringList(args.path),
    ...stringList(args.patterns),
    ...stringList(args.pattern),
  ];
  const to = strOf(args.to) || strOf(args.name) || strOf(args.peer);
  const message = strOf(args.message);
  const reason = strOf(args.reason);
  const taskId = strOf(args.id) || strOf(args.taskId);
  const headlineParts = [`pi_messenger · ${action}`];
  if (action === "reserve" && paths.length)
    headlineParts.push(excerpt(paths[0], 60));
  else if (to) headlineParts.push(excerpt(to, 60));

  const lines: ToolSummaryLine[] = [];
  push(lines, action === "reserve" ? "Path" : "To", to || paths[0] || "");
  if (paths.length > 1) push(lines, "Paths", excerpt(paths.join(", ")));
  else if (paths.length === 1 && action !== "reserve")
    push(lines, "Paths", excerpt(paths.join(", ")));
  push(lines, "Message", excerpt(message));
  push(lines, "Reason", excerpt(reason));
  push(lines, "Task", excerpt(taskId || strOf(details?.taskId)));
  push(lines, "Prompt", excerpt(strOf(args.prompt)));
  return { headline: headlineParts.join(" "), lines };
}

function webSearchSummary(args: Json, details: Json | undefined): ToolSummary {
  const queries = [
    ...stringList(args.queries),
    ...stringList(args.query),
    ...(details ? stringList(details.queries) : []),
  ].filter((query, index, all) => all.indexOf(query) === index);
  const providers: string[] = [];
  const queryProviders = details?.queryProviders;
  if (Array.isArray(queryProviders)) {
    for (const entry of queryProviders) {
      if (!isRecord(entry)) continue;
      for (const provider of stringList(entry.providers))
        if (!providers.includes(provider)) providers.push(provider);
      const single = strOf(entry.provider) || strOf((entry as Json).name) || "";
      if (single && !providers.includes(single)) providers.push(single);
    }
  }
  const totalResults = numOf(details?.totalResults);
  const first = queries[0] ? excerpt(queries[0], 80) : "";
  const headlineParts = ["web_search"];
  if (first) headlineParts.push(`· ${first}`);
  if (totalResults !== null) headlineParts.push(`· ${totalResults} results`);

  const lines: ToolSummaryLine[] = [];
  for (const query of queries) push(lines, "Query", excerpt(query));
  push(lines, "Provider", excerpt(providers.join(", ")));
  if (totalResults !== null) push(lines, "Results", `${totalResults} results`);
  push(
    lines,
    "Response",
    excerpt(strOf(details?.searchId) || strOf(details?.responseId)),
  );
  return { headline: headlineParts.join(" "), lines };
}

function fetchContentSummary(
  args: Json,
  details: Json | undefined,
): ToolSummary {
  const urls = [
    ...stringList(args.urls),
    ...stringList(args.url),
    ...(details ? stringList(details.urls) : []),
    ...(details ? stringList(details.fetchUrls) : []),
  ].filter((url, index, all) => all.indexOf(url) === index);
  const mode = strOf(args.mode);
  const headlineParts = ["fetch_content"];
  if (urls[0]) headlineParts.push(`· ${excerpt(urls[0], 80)}`);
  if (mode) headlineParts.push(`· ${mode}`);

  const lines: ToolSummaryLine[] = [];
  for (const url of urls) push(lines, "URL", excerpt(url));
  push(lines, "Mode", mode);
  push(lines, "Prompt", excerpt(strOf(args.prompt)));
  return { headline: headlineParts.join(" "), lines };
}

function sourceCheckSummary(
  args: Json,
  _details: Json | undefined,
): ToolSummary {
  const claim = strOf(args.claim) || strOf(args.statement) || strOf(args.text);
  const queries = [...stringList(args.queries), ...stringList(args.query)];
  const headlineParts = ["source_check"];
  if (claim) headlineParts.push(`· ${excerpt(claim, 80)}`);

  const lines: ToolSummaryLine[] = [];
  push(lines, "Claim", excerpt(claim));
  if (queries.length)
    push(lines, "Queries", `${queries.length}: ${excerpt(queries.join(", "))}`);
  return { headline: headlineParts.join(" "), lines };
}

function getSearchContentSummary(
  args: Json,
  details: Json | undefined,
): ToolSummary {
  const responseId =
    strOf(args.responseId) ||
    strOf(args.searchId) ||
    strOf(details?.responseId) ||
    strOf(details?.searchId);
  const selector =
    strOf(args.url) ||
    strOf(args.query) ||
    (numOf(args.urlIndex) !== null
      ? `url ${args.urlIndex}`
      : numOf(args.queryIndex) !== null
        ? `query ${args.queryIndex}`
        : "");
  const headlineParts = ["get_search_content"];
  if (responseId) headlineParts.push(`· ${excerpt(responseId, 60)}`);

  const lines: ToolSummaryLine[] = [];
  push(lines, "Response", excerpt(responseId));
  push(lines, "Selector", excerpt(selector));
  push(lines, "Find", excerpt(strOf(args.findText)));
  return { headline: headlineParts.join(" "), lines };
}

function subagentLabel(task: Json): {
  agent: string;
  label: string;
  text: string;
} {
  return {
    agent: strOf(task.agent),
    label: strOf(task.label) || strOf(task.name),
    text: strOf(task.task) || strOf(task.prompt),
  };
}

function subagentSummary(args: Json, details: Json | undefined): ToolSummary {
  const tasks = Array.isArray(args.tasks) ? args.tasks.filter(isRecord) : [];
  const first = tasks[0] ?? args;
  const { agent, label, text } = subagentLabel(first);
  const isAsync =
    args.async === true || Boolean(details?.asyncId) || Boolean(details?.runId);
  const runId =
    strOf(details?.runId) || strOf(details?.asyncId) || strOf(args.runId);
  const headlineParts = ["subagent"];
  const who = label || agent;
  if (who) headlineParts.push(`· ${excerpt(who, 60)}`);
  if (isAsync) headlineParts.push("· async");

  const lines: ToolSummaryLine[] = [];
  push(lines, "Agent", excerpt(agent));
  push(lines, "Label", excerpt(label));
  push(lines, "Task", firstLine(text));
  if (tasks.length > 1) push(lines, "Tasks", `${tasks.length} tasks`);
  push(
    lines,
    "Mode",
    args.async === true ? "async" : isAsync ? "async" : "foreground",
  );
  push(lines, "Run", excerpt(runId));
  return { headline: headlineParts.join(" "), lines };
}

const SUBAGENT_CONTROL_TOOLS = new Set([
  "subagent_status",
  "subagent_wait",
  "subagent_stop",
  "subagent_steer",
  "subagent_resume",
  "subagent_agents",
  "subagent_reply",
]);

function subagentControlSummary(
  name: string,
  args: Json,
  details: Json | undefined,
): ToolSummary {
  const id =
    strOf(args.runId) ||
    strOf(args.asyncId) ||
    strOf(args.id) ||
    strOf(details?.runId) ||
    strOf(details?.asyncId);
  const view = strOf(args.view);
  const headlineParts = [name];
  if (id) headlineParts.push(`· ${excerpt(id, 60)}`);
  else if (view) headlineParts.push(`· ${view}`);

  const lines: ToolSummaryLine[] = [];
  push(lines, "Run", excerpt(id));
  push(lines, "Mode", excerpt(strOf(args.mode) || strOf(details?.mode)));
  push(lines, "View", excerpt(view));
  push(lines, "Message", excerpt(strOf(args.message) || strOf(args.prompt)));
  if (args.all === true) push(lines, "Scope", "all runs");
  const results = Array.isArray(details?.results)
    ? details.results
    : Array.isArray(details?.completions)
      ? details.completions
      : null;
  if (results) push(lines, "Results", `${results.length} shown`);
  return { headline: headlineParts.join(" "), lines };
}

function contactSupervisorSummary(
  args: Json,
  details: Json | undefined,
): ToolSummary {
  const reason = strOf(args.reason) || strOf(details?.reason);
  const message = strOf(args.message);
  const headlineParts = ["contact_supervisor"];
  if (reason) headlineParts.push(`· ${excerpt(reason, 60)}`);

  const lines: ToolSummaryLine[] = [];
  push(lines, "Reason", excerpt(reason));
  push(lines, "Message", firstLine(message));
  return { headline: headlineParts.join(" "), lines };
}

export function summarizeTool(
  name: string,
  args: Json,
  details?: Json | null,
  _resultText?: string,
): ToolSummary {
  const safeArgs = isRecord(args) ? args : {};
  const safeDetails = isRecord(details) ? details : undefined;
  switch (name) {
    case "pi_messenger":
      return messengerSummary(safeArgs, safeDetails);
    case "web_search":
      return webSearchSummary(safeArgs, safeDetails);
    case "fetch_content":
      return fetchContentSummary(safeArgs, safeDetails);
    case "source_check":
      return sourceCheckSummary(safeArgs, safeDetails);
    case "get_search_content":
      return getSearchContentSummary(safeArgs, safeDetails);
    case "subagent":
      return subagentSummary(safeArgs, safeDetails);
    case "contact_supervisor":
      return contactSupervisorSummary(safeArgs, safeDetails);
    default:
      if (SUBAGENT_CONTROL_TOOLS.has(name))
        return subagentControlSummary(name, safeArgs, safeDetails);
      return { headline: name, lines: [] };
  }
}
