// Full views replace the chat on both layouts. Nothing here floats over it.

import type { SessionRef } from "../lib/session";
import { ContextView } from "./ContextView";
import { DiffView } from "./DiffView";
import { MessengerView } from "./MessengerView";
import type { ChatViewProps } from "./props";
import { SearchView } from "./SearchView";
import { SubagentTranscriptView } from "./SubagentTranscriptView";
import { SubagentsView } from "./SubagentsView";
import { SessionActionsView } from "./SessionActionsView";
import { SettingsView } from "./SettingsView";

export function PanelRouter({
  app,
  onPanel,
  selectedSession,
}: ChatViewProps & { selectedSession: SessionRef | null }) {
  const back = () => onPanel("chat");
  switch (app.panel) {
    case "settings":
      return (
        <SettingsView
          cwd={app.location.cwd}
          onBack={back}
          notice={app.notice}
        />
      );
    case "context":
      if (!app.location.file) return null;
      return (
        <ContextView
          cwd={app.location.cwd}
          sessionFile={app.location.file}
          onBack={back}
          notice={app.notice}
        />
      );
    case "diff":
      return (
        <DiffView cwd={app.location.cwd} onBack={back} notice={app.notice} />
      );
    case "search":
      return (
        <SearchView
          projects={app.projects.data}
          onBack={back}
          onOpen={app.openSession}
        />
      );
    case "session": {
      const ref =
        selectedSession ??
        ({
          file: app.location.file ?? "",
          id: app.location.cwd,
          cwd: app.location.cwd,
          title: app.location.title,
          timestamp: "",
          branches: [],
        } as SessionRef);
      return (
        <SessionActionsView
          key={ref.file}
          session={ref}
          onBack={back}
          onChanged={app.refreshAll}
          notice={app.notice}
          onSessionFile={app.adoptFile}
          onSubagents={() => onPanel("subagents")}
        />
      );
    }
    case "subagents":
      if (!app.location.file) return null;
      return (
        <SubagentsView
          file={app.location.file}
          onBack={back}
          onOpenRun={(run) =>
            app.openSubagentRun({
              sessionFile: run.sessionFile ?? "",
              title: run.agent ?? run.label ?? "Subagent",
            })
          }
        />
      );
    case "subagent-transcript":
      if (!app.subagentRun) return null;
      return (
        <SubagentTranscriptView
          key={app.subagentRun.sessionFile}
          sessionFile={app.subagentRun.sessionFile}
          title={app.subagentRun.title}
          onBack={() => onPanel("subagents")}
        />
      );
    case "messenger":
      return <MessengerView onBack={back} />;
    default:
      return null;
  }
}
