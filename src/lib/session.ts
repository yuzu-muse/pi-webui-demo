// Shared shapes and parsing for Pi session entries. Both layouts read the
// same data; only the shell around the thread differs.

import type { ApiResponse, api } from "../api";

export type Json = Record<string, unknown>;

export type Projects = ApiResponse<typeof api, "getProjects">;
export type Project = Projects["directories"][number];
export type SessionRef = Project["sessions"][number];

/** A subagent run opened from the subagents view: transcript file + title. */
export type SubagentRunRef = { sessionFile: string; title: string };
export type Entry = Json;
export type Model = Json;

export const THINKING_LEVELS = [
  "off",
  "minimal",
  "low",
  "medium",
  "high",
  "xhigh",
  "max",
] as const;
export type ThinkingLevel = (typeof THINKING_LEVELS)[number];

export type Block =
  | { kind: "text"; text: string }
  | { kind: "thinking"; text: string }
  | { kind: "tool"; id: string; name: string; args: Json }
  | { kind: "image" };

export function str(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

export function num(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

export function projectName(cwd: string): string {
  const parts = cwd.split("/").filter(Boolean);
  return parts[parts.length - 1] ?? cwd;
}

export function relTime(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const mins = Math.floor((Date.now() - then) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

export function blocksOf(content: unknown): Block[] {
  if (typeof content === "string")
    return content ? [{ kind: "text", text: content }] : [];
  if (!Array.isArray(content)) return [];
  const out: Block[] = [];
  for (const raw of content) {
    if (!raw || typeof raw !== "object") continue;
    const block = raw as Json;
    if (block.type === "text")
      out.push({ kind: "text", text: str(block.text) });
    else if (block.type === "thinking")
      out.push({ kind: "thinking", text: str(block.thinking ?? block.text) });
    else if (block.type === "toolCall" || block.type === "tool_call")
      out.push({
        kind: "tool",
        id: str(block.id),
        name: str(block.name, "tool"),
        args: (block.arguments as Json) ?? {},
      });
    else if (block.type === "image") out.push({ kind: "image" });
  }
  return out;
}

export function textOf(content: unknown): string {
  return blocksOf(content)
    .filter(
      (block): block is Extract<Block, { kind: "text" }> =>
        block.kind === "text",
    )
    .map((block) => block.text)
    .join("\n");
}

export function toolResults(entries: Entry[]): Map<string, string> {
  const results = new Map<string, string>();
  for (const entry of entries) {
    if (entry.type !== "message") continue;
    const message = entry.message as Json | undefined;
    if (message?.role === "toolResult")
      results.set(str(message.toolCallId), textOf(message.content));
  }
  return results;
}

/** Tool-result details keyed by tool call id, for tool summaries. */
export function toolDetailsOf(entries: Entry[]): Map<string, Json> {
  const details = new Map<string, Json>();
  for (const entry of entries) {
    if (entry.type !== "message") continue;
    const message = entry.message as Json | undefined;
    if (message?.role !== "toolResult") continue;
    const raw = message.details;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) continue;
    const id = str(message.toolCallId);
    if (id) details.set(id, raw as Json);
  }
  return details;
}

export function labelsOf(entries: Entry[]): Map<string, string> {
  const labels = new Map<string, string>();
  for (const entry of entries) {
    if (entry.type === "label")
      labels.set(str(entry.targetId), str(entry.label));
  }
  return labels;
}

export function messageRole(entry: Entry): string {
  if (entry.type !== "message") return "";
  const message = entry.message as Json | undefined;
  const role = str(message?.role);
  return role === "user" || role === "assistant" ? role : "";
}

export function looksLikeStack(text: string): boolean {
  return /^\w*(Error|Exception)[:/ ]|\n\s+at /m.test(text);
}
