// Demo-only mock fixtures: the pi-webui-demo seed sessions converted to the
// Space SessionRef shape, plus subagent fixtures (nested, depth-2 and orphan)
// so the sidebar toggle/badge behaviour is exercisable. Nothing here is
// fetched; `src/api.ts` serves copies of this state.

export type MockSession = {
  file: string;
  id: string;
  cwd: string;
  title: string;
  timestamp: string;
  preview?: string;
  parentSession?: string | null;
  agentRole?: string | null;
  turnCount?: number;
  toolCount?: number;
  tokenTotal?: number;
  branches?: { leafId: string }[];
};

export type MockProject = {
  name: string;
  path: string;
  sessions: MockSession[];
  system: boolean;
};

export type MockProjects = { root: string; directories: MockProject[] };

export type MockEntry = Record<string, unknown>;

const hoursAgo = (h: number) =>
  new Date(Date.now() - h * 3_600_000).toISOString();

const WS = "/home/hatch/workspace";
const DEMOS = "/home/hatch/workspace/yuzu-demos";
const PIAGENT = "/home/hatch/workspace/pi-agent";

const fileFor = (cwd: string, id: string) => `${cwd}/.pi/sessions/${id}.jsonl`;

function session(
  cwd: string,
  id: string,
  title: string,
  hours: number,
  extra: Partial<MockSession> = {},
): MockSession {
  return {
    file: fileFor(cwd, id),
    id,
    cwd,
    title,
    timestamp: hoursAgo(hours),
    preview: title,
    parentSession: null,
    agentRole: null,
    turnCount: 2,
    toolCount: 0,
    tokenTotal: 1200,
    branches: [{ leafId: `${id}-leaf` }],
    ...extra,
  };
}

// s1 "Refactor parser" carries a nested subagent and an orphan subagent sits
// beside it; s5 carries a child and a grandchild (depth 2). The .pi directory
// is a system directory, hidden until "Show all directories" is on.
const s1 = session(WS, "s1", "Refactor parser", 2, { toolCount: 3 });
const s1Sub = session(WS, "s1-sub", "Audit parser token handling", 2.5, {
  parentSession: s1.file,
  agentRole: "scout",
  turnCount: 3,
  toolCount: 2,
});
const orphan = session(WS, "orphan", "Check CI logs", 30, {
  parentSession: fileFor(WS, "gone-parent"),
  agentRole: null,
});
const s5 = session(PIAGENT, "s5", "Write release notes", 72);
const s5Sub = session(PIAGENT, "s5-sub", "Draft changelog entries", 73, {
  parentSession: s5.file,
  agentRole: "worker",
});
const s5Grandchild = session(
  PIAGENT,
  "s5-sub-sub",
  "Proofread changelog",
  73.5,
  {
    parentSession: s5Sub.file,
    agentRole: "worker",
  },
);

export const mockProjects: MockProjects = {
  root: WS,
  directories: [
    {
      name: "workspace",
      path: WS,
      system: false,
      sessions: [
        s1,
        s1Sub,
        session(WS, "s2", "Debug build", 5, { toolCount: 2 }),
        orphan,
      ],
    },
    {
      name: "yuzu-demos",
      path: DEMOS,
      system: false,
      sessions: [
        session(DEMOS, "s3", "Add search index", 26),
        session(DEMOS, "s4", "Review API design", 30),
      ],
    },
    {
      name: "pi-agent",
      path: PIAGENT,
      system: false,
      sessions: [s5, s5Sub, s5Grandchild],
    },
    {
      name: ".pi",
      path: "/home/hatch/.pi",
      system: true,
      sessions: [session("/home/hatch/.pi", "sys1", "System scratch", 50)],
    },
  ],
};

export function userEntry(id: string, text: string): MockEntry {
  return {
    id,
    type: "message",
    message: { role: "user", content: [{ type: "text", text }] },
  };
}

export function assistantEntry(
  id: string,
  blocks: Record<string, unknown>[],
): MockEntry {
  return {
    id,
    type: "message",
    message: { role: "assistant", content: blocks },
  };
}

const text = (t: string) => ({ type: "text", text: t });

export const mockEntries: Record<string, MockEntry[]> = {
  [s1.file]: [
    userEntry(
      "s1-m1",
      "Refactor the parser so token handling lives in its own module, and keep the public API unchanged.",
    ),
    assistantEntry("s1-m2", [
      {
        type: "toolCall",
        id: "tc-read",
        name: "read",
        arguments: { path: "src/parser.ts" },
      },
      text(
        "I split token handling into a dedicated module and kept the public API stable. The parser now delegates scanning, and the existing tests pass without changes.",
      ),
      {
        type: "toolCall",
        id: "tc-write",
        name: "write",
        arguments: { path: "src/tokens.ts" },
      },
    ]),
    {
      id: "s1-m2r",
      type: "message",
      message: {
        role: "toolResult",
        toolCallId: "tc-write",
        content: [text("Created src/tokens.ts")],
      },
    },
    userEntry(
      "s1-m3",
      "Good. Can you also add a short note on how errors are reported now?",
    ),
    assistantEntry("s1-m4", [
      text(
        "Errors now carry the token position and the expected token kind, so callers can point at the exact failure site. I added that note to the module header.",
      ),
    ]),
  ],
  [s1Sub.file]: [
    userEntry("sub-m1", "Audit parser token handling for edge cases."),
    assistantEntry("sub-m2", [
      text(
        "Checked the scanner: unterminated strings and stray escapes are the two risky spots. Both now surface a positioned error instead of throwing.",
      ),
    ]),
  ],
  [orphan.file]: [
    userEntry("orph-m1", "Check the CI logs for the nightly build."),
    assistantEntry("orph-m2", [
      text(
        "The nightly job failed at the codegen step; the generated directory was missing on a clean checkout.",
      ),
    ]),
  ],
  [fileFor(WS, "s2")]: [
    userEntry(
      "s2-m1",
      "The build fails on a clean checkout. Can you find why?",
    ),
    assistantEntry("s2-m2", [
      text(
        "The build script assumed a generated file that only exists after the first run. I made the step create the directory first, so clean checkouts build in one pass.",
      ),
      {
        type: "toolCall",
        id: "tc-build",
        name: "bash",
        arguments: { command: "bun run codegen && bun run build" },
      },
    ]),
    {
      id: "s2-m2r",
      type: "message",
      message: {
        role: "toolResult",
        toolCallId: "tc-build",
        content: [text("42 tests passed")],
      },
    },
  ],
  [fileFor(DEMOS, "s3")]: [
    userEntry(
      "s3-m1",
      "Add a small in-memory search index over the document list.",
    ),
    assistantEntry("s3-m2", [
      text(
        "Done. Documents are indexed by title and body terms, and queries return ranked matches with the matched terms highlighted in the result list.",
      ),
    ]),
  ],
  [fileFor(DEMOS, "s4")]: [
    userEntry(
      "s4-m1",
      "Review the draft API for consistency before we freeze it.",
    ),
    assistantEntry("s4-m2", [
      text(
        "Naming is consistent overall. Two endpoints return lists without pagination metadata, so I suggested aligning them with the rest before the freeze.",
      ),
    ]),
  ],
  [s5.file]: [
    userEntry(
      "s5-m1",
      "Draft release notes from the merged changes this week.",
    ),
    assistantEntry("s5-m2", [
      text(
        "Drafted, grouped into features, fixes, and internal changes. Each entry links back to its change for detail.",
      ),
    ]),
  ],
  [s5Sub.file]: [
    userEntry("s5sub-m1", "Draft the changelog entries for this week."),
    assistantEntry("s5sub-m2", [
      text(
        "Wrote entries for the parser refactor, the build fix and the search index, grouped by type.",
      ),
    ]),
  ],
  [s5Grandchild.file]: [
    userEntry("s5gs-m1", "Proofread the changelog draft."),
    assistantEntry("s5gs-m2", [
      text(
        "Fixed two typos and tightened the parser entry. Ready to merge into the release notes.",
      ),
    ]),
  ],
  [fileFor("/home/hatch/.pi", "sys1")]: [
    userEntry("sys-m1", "System scratch session."),
    assistantEntry("sys-m2", [text("Scratch only; nothing to see here.")]),
  ],
};

export const mockSubagentRuns = [
  {
    runId: "run-scout-1",
    agent: "scout",
    label: "Audit parser token handling",
    taskSummary: "Audit parser token handling for edge cases",
    state: "complete",
    model: "opencode-go/demo-model",
    thinking: "medium",
    durationMs: 84_000,
    turnCount: 3,
    toolCount: 2,
    totalTokens: 9100,
    sessionFile: s1Sub.file,
    startedAt: hoursAgo(2.6),
    endedAt: hoursAgo(2.5),
    source: "mock",
  },
  {
    runId: "run-worker-1",
    agent: "worker",
    label: "Draft changelog entries",
    taskSummary: "Draft the changelog entries for this week",
    state: "complete",
    model: "opencode-go/demo-model",
    thinking: null,
    durationMs: 210_000,
    turnCount: 4,
    toolCount: 5,
    totalTokens: 18_400,
    sessionFile: s5Sub.file,
    startedAt: hoursAgo(73.2),
    endedAt: hoursAgo(73),
    source: "mock",
  },
];

export const cannedReplies = [
  "Noted. This is a static demo, so nothing ran — in the real interface the reply would stream in here with its tool trace above.",
  "Understood. The demo replies with a canned message from local mock state; the real Pi would execute the task.",
  "Got it. Try the sidebar, search, or the subagent toggle to see the rest of the demo surface.",
];

export function findSession(file: string): MockSession | undefined {
  for (const dir of mockProjects.directories) {
    const hit = dir.sessions.find((s) => s.file === file);
    if (hit) return hit;
  }
  return undefined;
}
