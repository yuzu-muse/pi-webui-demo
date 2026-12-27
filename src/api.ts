// Demo-only mock of the Space Actions surface (server/src/actions.ts).
// Copied Space views/hooks call exactly this shape; the bodies serve
// in-memory fixtures from ./data/mock.ts instead of the Bun backend.
// getUiState/setUiState persist to localStorage under the same keys the
// Space uses server-side (show-all-directories, show-subagents,
// session-restore), prefixed so the demo never collides with a real Space.

import {
  assistantEntry,
  cannedReplies,
  findSession,
  type MockEntry,
  mockEntries,
  mockProjects,
  mockSubagentRuns,
  userEntry,
} from "./data/mock";

type AnyAction = (...args: never[]) => unknown;
export type ApiResponse<TApi, TAction extends keyof TApi> = Awaited<
  ReturnType<Extract<TApi[TAction], AnyAction>>
>;
export type ApiRequest<TApi, TAction extends keyof TApi> = Parameters<
  Extract<TApi[TAction], AnyAction>
>[0];

type Ok = { ok: boolean };

const UI_PREFIX = "pi-webui-demo:ui:";

function readUi(key: string): string | null {
  try {
    return window.localStorage.getItem(UI_PREFIX + key);
  } catch {
    return null;
  }
}

function writeUi(key: string, value: string): void {
  try {
    window.localStorage.setItem(UI_PREFIX + key, value);
  } catch {
    // Storage blocked: the in-memory toggle still works for this load.
  }
}

const clone = <T>(value: T): T => structuredClone(value);

let piModel = { provider: "opencode-go", id: "demo-model" };
let thinkingLevel = "medium";
let replyIndex = 0;
const settings: {
  global: Record<string, unknown>;
  project: Record<string, unknown>;
} = {
  global: {
    defaultProvider: "opencode-go",
    defaultModel: "demo-model",
    defaultThinkingLevel: "medium",
    enabledModels: ["opencode-go/*"],
  },
  project: {},
};

function entriesFor(file: string): MockEntry[] {
  return (mockEntries[file] ??= []);
}

export const api = {
  async health(
    _args: Record<string, never>,
  ): Promise<Ok & { backendDown: boolean; bun?: string }> {
    return { ok: true, backendDown: false, bun: "demo" };
  },

  async refreshHealth(
    _args: Record<string, never>,
  ): Promise<Ok & { indexed: number }> {
    const indexed = mockProjects.directories.reduce(
      (n, d) => n + d.sessions.length,
      0,
    );
    return { ok: true, indexed };
  },

  async getUiState(args: {
    key: string;
  }): Promise<{ key: string; value: string | null }> {
    return { key: args.key, value: readUi(args.key) };
  },

  async setUiState(args: { key: string; value: string }): Promise<Ok> {
    writeUi(args.key, args.value);
    return { ok: true };
  },

  async getProjects(_args: Record<string, never>) {
    return clone(mockProjects);
  },

  async getRecentSessions(args: { limit: number }) {
    const all = mockProjects.directories
      .flatMap((d) => d.sessions)
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
      .slice(0, args.limit);
    return {
      sessions: all.map((s) => ({
        file: s.file,
        sessionId: s.id,
        cwd: s.cwd,
        title: s.title,
        preview: s.preview ?? "",
        updatedAt: s.timestamp,
        branchCount: s.branches?.length ?? 1,
      })),
    };
  },

  async getPiState(_args: { cwd: string }) {
    return {
      model: { ...piModel },
      thinkingLevel,
      capabilities: {
        tools: ["read", "write", "edit", "bash"],
        extensions: ["demo-mock"],
      },
    };
  },

  async getEntries(args: { file: string }) {
    const found = findSession(args.file);
    return {
      file: args.file,
      header: found
        ? { id: found.id, cwd: found.cwd, title: found.title }
        : null,
      entries: clone(entriesFor(args.file)) as MockEntry[],
    };
  },

  async pollSession(args: { file: string; cwd: string; sinceIndex: number }) {
    const all = entriesFor(args.file);
    return {
      entries: clone(all.slice(args.sinceIndex)) as MockEntry[],
      running: false,
      index: all.length,
      draft: null,
    };
  },

  async sendPrompt(args: {
    cwd: string;
    sessionFile?: string;
    message: string;
    images?: { data: string; mimeType: string }[];
  }): Promise<Ok & Record<string, unknown>> {
    let file = args.sessionFile;
    if (!file || !findSession(file)) {
      const created = await api.newSession({ cwd: args.cwd });
      file = String(created.sessionFile);
    }
    const entries = entriesFor(file);
    entries.push(userEntry(`demo-${entries.length}-u`, args.message));
    const reply = cannedReplies[replyIndex % cannedReplies.length] ?? "";
    replyIndex += 1;
    entries.push(
      assistantEntry(`demo-${entries.length}-a`, [
        { type: "text", text: reply },
      ]),
    );
    return { ok: true, sessionFile: file };
  },

  // Mock seam: run-control and session mutations below (stopRun, steer,
  // followUp, fork, compact, revert, export, switchSession) are canned
  // ok responses with no effect; export returns a fake outputPath.
  // Only sendPrompt (local canned reply) and newSession do visible work.
  async stopRun(_args: { cwd: string }): Promise<Ok> {
    return { ok: true };
  },

  async steer(_args: { cwd: string; message: string }): Promise<Ok> {
    return { ok: true };
  },

  async followUp(_args: { cwd: string; message: string }): Promise<Ok> {
    return { ok: true };
  },

  async getModels(_args: { cwd: string }) {
    return {
      models: [
        {
          provider: "opencode-go",
          id: "demo-model",
          name: "Demo Model",
          reasoning: true,
        },
      ],
      enabledModels: ["opencode-go/*"],
      stale: false,
    };
  },

  async setModel(args: {
    cwd: string;
    provider: string;
    modelId: string;
  }): Promise<Ok> {
    piModel = { provider: args.provider, id: args.modelId };
    return { ok: true };
  },

  async setThinking(args: { cwd: string; level: string }): Promise<Ok> {
    thinkingLevel = args.level;
    return { ok: true };
  },

  async getContextFiles(_args: { cwd: string }) {
    return {
      files: [
        {
          path: "/home/hatch/workspace/AGENTS.md",
          name: "AGENTS.md",
          scope: "project",
        },
        {
          path: "/home/hatch/.pi/agent/AGENTS.md",
          name: "AGENTS.md",
          scope: "global",
        },
      ],
    };
  },

  async searchFiles(args: { cwd: string; q: string }) {
    const all = [
      "src/App.tsx",
      "src/api.ts",
      "src/data/mock.ts",
      "src/components/chat/Sidebar.tsx",
      "src/hooks/useAppState.ts",
      "README.md",
    ];
    const q = args.q.toLowerCase();
    return { files: q ? all.filter((f) => f.toLowerCase().includes(q)) : all };
  },

  async getGitDiff(_args: { cwd: string }) {
    return {
      files: [
        { path: "src/App.tsx", additions: 12, deletions: 3 },
        { path: "src/data/mock.ts", additions: 40, deletions: 0 },
      ],
      patch: [
        "--- a/src/App.tsx",
        "+++ b/src/App.tsx",
        "@@ -1,3 +1,3 @@",
        "-// demo placeholder",
        "+// Static demo (mock data only)",
      ].join("\n"),
      diff: "",
    };
  },

  async revertFile(_args: { cwd: string; path: string }): Promise<Ok> {
    return { ok: true };
  },

  async getSessionStats(_args: { cwd: string }) {
    return {
      usage: { tokens: 48_210, contextWindow: 200_000, percent: 24 },
      tokens: {
        input: 30_100,
        output: 6_400,
        cacheRead: 11_710,
        cacheWrite: 0,
      },
      cost: 0.4211,
      capabilities: { tools: ["read", "write", "edit", "bash"] },
    };
  },

  async getSessionTree(_args: { cwd: string }) {
    return { tree: [] as unknown, leafId: null as string | null };
  },

  async getSettings(args: { cwd: string }) {
    return {
      global: clone(settings.global),
      project: clone(settings.project),
      paths: {
        global: "~/.pi/agent/settings.json",
        project: `${args.cwd}/.pi/settings.json`,
      },
    };
  },

  async saveSettings(args: {
    cwd: string;
    scope: "global" | "project";
    patch: Record<string, unknown>;
  }): Promise<Ok> {
    Object.assign(settings[args.scope], args.patch);
    return { ok: true };
  },

  async newSession(args: { cwd: string; parentSession?: string }) {
    const id = `demo-new-${Date.now()}`;
    const file = `${args.cwd}/.pi/sessions/${id}.jsonl`;
    const dir =
      mockProjects.directories.find((d) => d.path === args.cwd) ??
      mockProjects.directories[0];
    if (dir) {
      dir.sessions.unshift({
        file,
        id,
        cwd: args.cwd,
        title: "New chat (demo)",
        timestamp: new Date().toISOString(),
        preview: "New chat (demo)",
        parentSession: args.parentSession ?? null,
        agentRole: null,
        turnCount: 0,
        toolCount: 0,
        tokenTotal: 0,
        branches: [{ leafId: `${id}-leaf` }],
      });
    }
    mockEntries[file] = [];
    return { ok: true, sessionFile: file, file };
  },

  async switchSession(_args: {
    cwd: string;
    sessionPath: string;
  }): Promise<Ok> {
    return { ok: true };
  },

  async getSubagents(args: { file: string }) {
    const runs = mockSubagentRuns.filter((run) => {
      const child = run.sessionFile ? findSession(run.sessionFile) : undefined;
      return child?.parentSession === args.file;
    });
    return {
      runs: clone(runs),
      sessionFile: args.file,
      parentSessionId: null as string | null,
    };
  },

  async getMessenger(_args: Record<string, never>) {
    return {
      peers: [
        {
          name: "yuzu-main",
          sessionId: "demo-peer-1",
          cwd: "/home/hatch/workspace",
          model: "opencode-go/demo-model",
          startedAt: new Date(Date.now() - 3_600_000).toISOString(),
          statusMessage: "online (mock peer)",
          tokens: 120_400,
          reservations: [] as { pattern: string; reason?: string }[],
          lastActivityAt: new Date(Date.now() - 60_000).toISOString(),
        },
      ],
      available: true,
    };
  },

  async renameSession(args: {
    cwd: string;
    name: string;
    sessionFile?: string;
  }): Promise<Ok> {
    const found = args.sessionFile ? findSession(args.sessionFile) : undefined;
    if (found) found.title = args.name;
    return { ok: true };
  },

  async forkSession(_args: {
    cwd: string;
    sessionFile: string;
    entryId: string;
  }): Promise<Ok> {
    return { ok: true };
  },

  async compactSession(_args: {
    cwd: string;
    sessionFile: string;
    customInstructions?: string;
  }): Promise<Ok> {
    return { ok: true };
  },

  async exportSession(_args: {
    cwd: string;
    sessionFile: string;
    outputPath?: string;
  }): Promise<Ok & Record<string, unknown>> {
    return { ok: true, outputPath: "demo-session-export.html" };
  },

  async deleteSession(args: { file: string }): Promise<Ok> {
    for (const dir of mockProjects.directories) {
      dir.sessions = dir.sessions.filter((s) => s.file !== args.file);
    }
    delete mockEntries[args.file];
    return { ok: true };
  },
};
