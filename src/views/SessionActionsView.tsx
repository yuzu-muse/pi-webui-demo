// Session actions as a full view. Rename, fork, compact, export and delete
// all go through the same thin actions the old menu used.

import { useMutation } from "@tanstack/react-query";
import {
  BotIcon,
  FileTextIcon,
  GitBranchIcon,
  HistoryIcon,
  Trash2Icon,
} from "lucide-react";
import { useState } from "react";
import { api } from "../api";
import { Confirmation } from "../components/ai-elements/confirmation";
import { PanelHeader } from "../components/chat/PanelHeader";
import { Button } from "../components/ui/button";
import { Field, FieldGroup, FieldLabel } from "../components/ui/field";
import { Input } from "../components/ui/input";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "../components/ui/item";
import { Spinner } from "../components/ui/spinner";
import type { SessionRef } from "../lib/session";
import { str } from "../lib/session";

export function SessionActionsView({
  session,
  onBack,
  onChanged,
  notice,
  onSessionFile,
  onSubagents,
}: {
  session: SessionRef;
  onBack: () => void;
  onChanged: () => void;
  notice: (message: string) => void;
  onSessionFile: (file: string) => void;
  onSubagents?: () => void;
}) {
  // PanelRouter keys this view by session file, so a different session remounts it.
  const [name, setName] = useState(() => session.title);
  const [deleting, setDeleting] = useState(false);

  const rename = useMutation({
    mutationFn: async () =>
      api.renameSession({
        cwd: session.cwd,
        name: name.trim(),
        sessionFile: session.file,
      }),
    onSuccess: () => {
      notice("Session renamed.");
      onChanged();
      onBack();
    },
    onError: (error: Error) => notice(error.message),
  });
  const fork = useMutation({
    mutationFn: async () => {
      const data = await api.getEntries({ file: session.file });
      const users = data.entries.filter(
        (entry) =>
          entry.type === "message" &&
          (entry.message as Record<string, unknown> | undefined)?.role ===
            "user",
      );
      const last = users[users.length - 1];
      if (!last)
        throw new Error("No user message to fork from in this session.");
      return api.forkSession({
        cwd: session.cwd,
        sessionFile: session.file,
        entryId: str(last.id),
      });
    },
    onSuccess: (response) => {
      const file = str(
        (response as Record<string, unknown>).sessionFile ??
          (response as Record<string, unknown>).file,
      );
      if (file) onSessionFile(file);
      notice("Forked into a new session.");
      onChanged();
      onBack();
    },
    onError: (error: Error) => notice(error.message),
  });
  const compact = useMutation({
    mutationFn: () =>
      api.compactSession({ cwd: session.cwd, sessionFile: session.file }),
    onSuccess: () => {
      notice("Compaction started.");
      onChanged();
      onBack();
    },
    onError: (error: Error) => notice(error.message),
  });
  const exportHtml = useMutation({
    mutationFn: () =>
      api.exportSession({ cwd: session.cwd, sessionFile: session.file }),
    onSuccess: (response) =>
      notice(
        `Exported: ${str((response as Record<string, unknown>).outputPath, "done")}`,
      ),
    onError: (error: Error) => notice(error.message),
  });
  // Cache refresh is owned by the parent: PanelRouter passes app.refreshAll as onChanged.
  const remove = useMutation({
    mutationFn: () => api.deleteSession({ file: session.file }),
    onSuccess: () => {
      notice("Session moved to trash.");
      onChanged();
      onBack();
    },
    onError: (error: Error) => notice(error.message),
  });

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PanelHeader title="Session actions" onBack={onBack} />
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6 lg:px-8">
        <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
          <p className="truncate text-body text-muted-foreground">
            {session.title || "Untitled session"}
          </p>
          <FieldGroup>
            <Field className="gap-2">
              <FieldLabel className="text-small" htmlFor="session-name">
                Name
              </FieldLabel>
              <div className="flex gap-2">
                <Input
                  id="session-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  aria-label="New session name"
                  className="min-h-11"
                />
                <Button
                  onClick={() => void rename.mutateAsync().catch(() => {})}
                  disabled={!name.trim() || rename.isPending}
                  className="min-h-11 lg:min-h-9"
                >
                  {rename.isPending && <Spinner data-icon="inline-start" />}
                  Save
                </Button>
              </div>
            </Field>
          </FieldGroup>
          <ItemGroup className="gap-2">
            {onSubagents && (
              <Item
                variant="outline"
                size="sm"
                className="min-h-14 cursor-pointer text-left hover:bg-accent hover:text-accent-foreground"
                render={
                  <button
                    type="button"
                    aria-label="Subagents"
                    onClick={onSubagents}
                  />
                }
              >
                <ItemMedia variant="icon">
                  <BotIcon />
                </ItemMedia>
                <ItemContent className="min-w-0 gap-0.5">
                  <ItemTitle className="text-body font-normal">
                    Subagents
                  </ItemTitle>
                  <ItemDescription className="text-small">
                    Runs launched from this session.
                  </ItemDescription>
                </ItemContent>
              </Item>
            )}
            {(
              [
                {
                  icon: GitBranchIcon,
                  title: "Fork from last prompt",
                  description:
                    "Branch a new session from the last user message.",
                  pending: fork.isPending,
                  run: () => void fork.mutateAsync().catch(() => {}),
                },
                {
                  icon: HistoryIcon,
                  title: "Compact this session",
                  description: "Summarise older turns to free context.",
                  pending: compact.isPending,
                  run: () => void compact.mutateAsync().catch(() => {}),
                },
                {
                  icon: FileTextIcon,
                  title: "Export HTML",
                  description: "Write the session transcript as an HTML file.",
                  pending: exportHtml.isPending,
                  run: () => void exportHtml.mutateAsync().catch(() => {}),
                },
              ] as const
            ).map((action) => (
              <Item
                key={action.title}
                variant="outline"
                size="sm"
                className="min-h-14 cursor-pointer text-left hover:bg-accent hover:text-accent-foreground"
                render={
                  <button
                    type="button"
                    aria-label={action.title}
                    disabled={action.pending}
                    onClick={action.run}
                  />
                }
              >
                <ItemMedia variant="icon">
                  {action.pending ? <Spinner /> : <action.icon />}
                </ItemMedia>
                <ItemContent className="min-w-0 gap-0.5">
                  <ItemTitle className="text-body font-normal">
                    {action.title}
                  </ItemTitle>
                  <ItemDescription className="text-small">
                    {action.description}
                  </ItemDescription>
                </ItemContent>
              </Item>
            ))}
            {deleting ? (
              <Confirmation
                title="Move this session to trash?"
                description="The Pi JSONL file is moved to trash, not deleted outright."
                approveLabel="Move to trash"
                denyLabel="Keep session"
                onApprove={() => void remove.mutateAsync().catch(() => {})}
                onDeny={() => setDeleting(false)}
              />
            ) : (
              <Item
                variant="outline"
                size="sm"
                className="min-h-14 cursor-pointer text-left text-destructive hover:bg-destructive/10"
                render={
                  <button
                    type="button"
                    aria-label="Delete session"
                    onClick={() => setDeleting(true)}
                  />
                }
              >
                <ItemMedia variant="icon">
                  <Trash2Icon />
                </ItemMedia>
                <ItemContent className="min-w-0 gap-0.5">
                  <ItemTitle className="text-body font-normal">
                    Delete session
                  </ItemTitle>
                  <ItemDescription className="text-small">
                    Move the session file to trash.
                  </ItemDescription>
                </ItemContent>
              </Item>
            )}
          </ItemGroup>
        </div>
      </div>
    </div>
  );
}
