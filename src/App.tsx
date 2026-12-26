import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  Bot,
  ChevronRight,
  CircleCheck,
  Code2,
  Menu,
  MessageSquare,
  Plus,
  Search,
  SendHorizontal,
  Settings,
  Terminal,
  User,
  Wrench,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

type Msg = {
  role: "user" | "assistant";
  text: string;
  trace?: string[];
  code?: string;
};
type Session = { id: string; title: string; time: string; messages: Msg[] };

const initial: Session[] = [
  {
    id: "s1",
    title: "Refactor parser",
    time: "2h ago",
    messages: [
      {
        role: "user",
        text: "Refactor the parser so token handling lives in its own module, and keep the public API unchanged.",
      },
      {
        role: "assistant",
        text: "I split token handling into a dedicated module and kept the public API stable. The parser now delegates scanning, and the existing tests pass without changes.",
        trace: [
          "Read src/parser.ts",
          "Created src/tokens.ts",
          "Ran the test suite: 42 passed",
        ],
        code: "export function parse(input: string) {\n  const tokens = tokenize(input)\n  return buildTree(tokens)\n}",
      },
      {
        role: "user",
        text: "Good. Can you also add a short note on how errors are reported now?",
      },
      {
        role: "assistant",
        text: "Errors now carry the token position and the expected token kind, so callers can point at the exact failure site. I added that note to the module header.",
      },
    ],
  },
  {
    id: "s2",
    title: "Debug build",
    time: "5h ago",
    messages: [
      {
        role: "user",
        text: "The build fails on a clean checkout. Can you find why?",
      },
      {
        role: "assistant",
        text: "The build script assumed a generated file that only exists after the first run. I made the step create the directory first, so clean checkouts build in one pass.",
        trace: [
          "Reproduced the failure on a clean tree",
          "Traced it to the codegen step",
          "Verified two consecutive clean builds",
        ],
        code: "mkdir -p build/generated\nbun run codegen && bun run build",
      },
    ],
  },
  {
    id: "s3",
    title: "Add search index",
    time: "Yesterday",
    messages: [
      {
        role: "user",
        text: "Add a small in-memory search index over the document list.",
      },
      {
        role: "assistant",
        text: "Done. Documents are indexed by title and body terms, and queries return ranked matches with the matched terms highlighted in the result list.",
      },
    ],
  },
  {
    id: "s4",
    title: "Review API design",
    time: "Yesterday",
    messages: [
      {
        role: "user",
        text: "Review the draft API for consistency before we freeze it.",
      },
      {
        role: "assistant",
        text: "Naming is consistent overall. Two endpoints return lists without pagination metadata, so I suggested aligning them with the rest before the freeze.",
      },
    ],
  },
  {
    id: "s5",
    title: "Write release notes",
    time: "Mon",
    messages: [
      {
        role: "user",
        text: "Draft release notes from the merged changes this week.",
      },
      {
        role: "assistant",
        text: "Drafted, grouped into features, fixes, and internal changes. Each entry links back to its change for detail.",
      },
    ],
  },
];

const canned = [
  "Noted. In this static demo I cannot run tools, but the full interface would carry out that request and stream the result here.",
  "Understood. This demo replies with a canned message; the real interface would execute the task and show its trace above the reply.",
  "Got it. Try switching sessions in the sidebar to see other placeholder threads.",
];

export default function App() {
  const [sessions, setSessions] = useState(initial);
  const [activeId, setActiveId] = useState("s1");
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState("");
  const [drawer, setDrawer] = useState(false);
  const [showJump, setShowJump] = useState(false);
  const [replyIdx, setReplyIdx] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const active = sessions.find((s) => s.id === activeId) ?? sessions[0];
  const visible = sessions.filter((s) =>
    s.title.toLowerCase().includes(query.toLowerCase()),
  );

  const scrollToBottom = () =>
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [activeId, active.messages.length]);

  const onScroll = () => {
    const el = scrollRef.current;
    if (el) setShowJump(el.scrollHeight - el.scrollTop - el.clientHeight > 160);
  };

  const send = () => {
    const text = draft.trim();
    if (!text) return;
    setDraft("");
    setSessions((prev) =>
      prev.map((s) =>
        s.id === activeId
          ? { ...s, messages: [...s.messages, { role: "user" as const, text }] }
          : s,
      ),
    );
    const reply = canned[replyIdx % canned.length];
    setReplyIdx((i) => i + 1);
    window.setTimeout(() => {
      setSessions((prev) =>
        prev.map((s) =>
          s.id === activeId
            ? {
                ...s,
                messages: [
                  ...s.messages,
                  { role: "assistant" as const, text: reply },
                ],
              }
            : s,
        ),
      );
    }, 450);
  };

  const newChat = () => {
    const id = `s${Date.now()}`;
    setSessions((p) => [
      {
        id,
        title: "New session",
        time: "Now",
        messages: [
          {
            role: "assistant",
            text: "New session started. Send a message below to try the composer.",
          },
        ],
      },
      ...p,
    ]);
    setActiveId(id);
    setDrawer(false);
  };

  const sidebar = (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex items-center gap-2 px-4 pt-4 pb-3">
        <span className="flex size-8 items-center justify-center rounded-none bg-sidebar-primary text-sidebar-primary-foreground">
          <Terminal aria-hidden className="size-4" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">Pi WebUI</p>
          <p className="text-xs text-muted-foreground">Static demo</p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="ml-auto size-11 rounded-none md:hidden"
          onClick={() => setDrawer(false)}
          aria-label="Close sidebar"
          title="Close sidebar"
        >
          <X aria-hidden />
        </Button>
      </div>
      <div className="px-3 pb-3">
        <Button
          type="button"
          className="h-11 w-full justify-start gap-2 rounded-none"
          onClick={newChat}
        >
          <Plus aria-hidden data-icon="inline-start" /> New chat
        </Button>
      </div>
      <div className="px-3 pb-3">
        <label className="flex h-11 items-center gap-2 rounded-none border border-sidebar-border bg-sidebar-accent/50 px-3">
          <Search
            aria-hidden
            className="size-4 shrink-0 text-muted-foreground"
          />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search sessions"
            className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            aria-label="Search sessions"
          />
        </label>
      </div>
      <p className="px-4 pb-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">
        Sessions
      </p>
      <nav
        className="min-h-0 flex-1 overflow-y-auto px-2 pb-2"
        aria-label="Sessions"
      >
        {visible.length === 0 && (
          <p className="px-2 py-4 text-sm text-muted-foreground">
            No sessions match your search.
          </p>
        )}
        {visible.map((s) => (
          <button
            key={s.id}
            onClick={() => {
              setActiveId(s.id);
              setDrawer(false);
            }}
            className={cn(
              "flex min-h-11 w-full items-center gap-2 rounded-none px-2 py-2 text-left text-sm",
              s.id === activeId
                ? "bg-sidebar-accent text-sidebar-accent-foreground"
                : "hover:bg-sidebar-accent/60",
            )}
          >
            <MessageSquare
              aria-hidden
              className="size-4 shrink-0 text-muted-foreground"
            />
            <span className="min-w-0 flex-1 truncate">{s.title}</span>
            <span className="shrink-0 text-xs text-muted-foreground">
              {s.time}
            </span>
            {s.id === activeId && (
              <span
                className="size-1.5 shrink-0 bg-sidebar-primary"
                aria-hidden
              />
            )}
          </button>
        ))}
      </nav>
      <div className="mt-auto border-t border-sidebar-border p-2">
        <button className="flex min-h-11 w-full items-center gap-2 rounded-none px-2 text-left text-sm hover:bg-sidebar-accent/60">
          <Settings aria-hidden className="size-4 text-muted-foreground" />{" "}
          Settings
        </button>
        <p className="px-2 pt-1 pb-1 text-xs text-muted-foreground">
          Placeholder data only. No backend is connected.
        </p>
      </div>
    </div>
  );

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-background font-mono text-foreground">
      <aside className="hidden w-72 shrink-0 border-r border-sidebar-border md:block lg:w-80">
        {sidebar}
      </aside>
      {drawer && (
        <div className="fixed inset-0 z-40 md:hidden">
          <button
            className="absolute inset-0 bg-background/70"
            onClick={() => setDrawer(false)}
            aria-label="Close sidebar"
          />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] border-r border-sidebar-border">
            {sidebar}
          </aside>
        </div>
      )}

      <main className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex min-h-14 items-center gap-2 border-b border-border bg-background/95 px-3 backdrop-blur sm:px-4">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-11 shrink-0 rounded-none md:hidden"
            onClick={() => setDrawer(true)}
            aria-label="Open sidebar"
            title="Open sidebar"
          >
            <Menu aria-hidden />
          </Button>
          <nav
            className="flex min-w-0 items-center gap-1 text-sm"
            aria-label="Breadcrumb"
          >
            <span className="hidden text-muted-foreground sm:block">
              Sessions
            </span>
            <ChevronRight
              aria-hidden
              className="hidden size-4 text-muted-foreground sm:block"
            />
            <span className="truncate font-medium">{active.title}</span>
          </nav>
          <Badge
            variant="secondary"
            className="ml-auto hidden shrink-0 rounded-none sm:inline-flex"
          >
            demo-model
          </Badge>
        </header>

        <div className="relative min-h-0 flex-1">
          <div
            ref={scrollRef}
            onScroll={onScroll}
            className="h-full overflow-y-auto px-3 py-6 sm:px-6"
          >
            <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
              {active.messages.map((m, i) => (
                <article
                  key={i}
                  className={cn(
                    "flex gap-3",
                    m.role === "user" && "flex-row-reverse",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-8 shrink-0 items-center justify-center rounded-none",
                      m.role === "user"
                        ? "bg-primary text-primary-foreground"
                        : "bg-accent text-accent-foreground",
                    )}
                  >
                    {m.role === "user" ? (
                      <User aria-hidden className="size-4" />
                    ) : (
                      <Bot aria-hidden className="size-4" />
                    )}
                  </span>
                  <div
                    className={cn(
                      "min-w-0 max-w-[85%] sm:max-w-[75%]",
                      m.role === "user" && "text-right",
                    )}
                  >
                    <p className="pb-1 text-xs text-muted-foreground">
                      {m.role === "user" ? "You" : "Assistant"}
                    </p>
                    {m.trace && (
                      <div className="mb-2 border border-border bg-card px-3 py-2 text-left">
                        <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                          <Wrench aria-hidden className="size-3.5" /> Tool calls
                        </p>
                        <ul className="pt-1">
                          {m.trace.map((t) => (
                            <li
                              key={t}
                              className="flex items-start gap-2 py-0.5 text-xs text-muted-foreground"
                            >
                              <CircleCheck
                                aria-hidden
                                className="mt-0.5 size-3.5 shrink-0"
                              />{" "}
                              {t}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    <div
                      className={cn(
                        "rounded-none px-4 py-3 text-left text-sm leading-6 whitespace-pre-wrap",
                        m.role === "user"
                          ? "bg-primary text-primary-foreground"
                          : "border border-border bg-card text-card-foreground",
                      )}
                    >
                      {m.text}
                    </div>
                    {m.code && (
                      <div className="mt-2 border border-border bg-muted text-left">
                        <p className="flex items-center gap-2 border-b border-border px-3 py-1.5 text-xs text-muted-foreground">
                          <Code2 aria-hidden className="size-3.5" /> Code
                        </p>
                        <pre className="overflow-x-auto px-3 py-2 text-xs leading-5">
                          <code>{m.code}</code>
                        </pre>
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </div>
          {showJump && (
            <Button
              type="button"
              size="icon"
              onClick={scrollToBottom}
              aria-label="Scroll to bottom"
              title="Scroll to bottom"
              className="absolute bottom-3 left-1/2 z-10 size-11 -translate-x-1/2 rounded-none shadow-md"
            >
              <ArrowDown aria-hidden />
            </Button>
          )}
        </div>

        <div className="border-t border-border bg-background px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
          <div className="mx-auto w-full max-w-3xl">
            <div className="flex items-end gap-2 border border-input bg-card p-2">
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                rows={2}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
                placeholder="Message the demo assistant"
                aria-label="Message"
                className="max-h-32 min-h-11 w-full resize-none bg-transparent px-2 py-2 text-sm outline-none placeholder:text-muted-foreground"
              />
              <Button
                type="button"
                size="icon"
                className="size-11 shrink-0 rounded-none"
                onClick={send}
                disabled={!draft.trim()}
                aria-label="Send message"
                title="Send message"
              >
                <SendHorizontal aria-hidden />
              </Button>
            </div>
            <p className="pt-2 text-center text-xs text-muted-foreground">
              Static mock with placeholder data. Sending appends a canned reply.
            </p>
          </div>
        </div>
        <Separator className="hidden" />
      </main>
    </div>
  );
}
