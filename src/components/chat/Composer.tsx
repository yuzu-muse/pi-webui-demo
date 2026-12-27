// AI Elements Prompt Input: Input Group textarea, attach button, Model
// Selector menus in the bottom addon, and a round send button that becomes
// Stop while Pi streams.

import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowUpIcon,
  CircleStopIcon,
  FileTextIcon,
  PlusIcon,
} from "lucide-react";
import { useEffect, useRef } from "react";
import { api } from "../../api";
import type { PiSession } from "../../hooks/usePiSession";
import {
  invalidateKeys,
  keysForPrompt,
  keysForRunControl,
} from "../../lib/query-cache";
import { str } from "../../lib/session";
import { ModelSelector } from "../ai-elements/model-selector";
import {
  Attachment,
  AttachmentContent,
  AttachmentTitle,
} from "../ui/attachment";
import { Button } from "../ui/button";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "../ui/input-group";
import { Spinner } from "../ui/spinner";

// Demo-only: the Space generates this from the sendPrompt zod schema via
// the @hatch/space-sdk/fields macro; the textarea only needs maxLength.
const FIELDS = { sendPrompt: { message: { maxLength: 100_000 } } };

type Command = {
  name: string;
  label: string;
  run: (cwd: string, sessionFile: string) => Promise<unknown>;
};

const COMMANDS: Command[] = [
  {
    name: "/compact",
    label: "Compact context",
    run: (cwd: string, sessionFile: string) =>
      api.compactSession({ cwd, sessionFile }),
  },
  {
    name: "/export",
    label: "Export session as HTML",
    run: (cwd: string, sessionFile: string) =>
      api.exportSession({ cwd, sessionFile }),
  },
  {
    name: "/new",
    label: "New chat in this project",
    run: (cwd: string) => api.newSession({ cwd }),
  },
];

export function Composer({
  session,
  cwd,
  sessionFile,
  notice,
  onSessionFile,
}: {
  session: PiSession;
  cwd: string;
  sessionFile: string;
  notice: (message: string) => void;
  onSessionFile: (file: string) => void;
}) {
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const sessionRef = useRef(session);
  useEffect(() => {
    sessionRef.current = session;
  }, [session]);
  const slashed = session.text.startsWith("/") && !session.text.includes(" ");

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // The textarea handles plain Enter; Cmd/Ctrl+Enter is handled here.
      if (event.defaultPrevented) return;
      if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
        event.preventDefault();
        sessionRef.current.submitPrompt();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="shrink-0 border-t border-border bg-background px-3 pb-[calc(var(--pi-bottom-padding)+0.75rem)] pt-3 sm:px-6">
      <div className="relative mx-auto w-full max-w-3xl">
        {session.fileQuery !== null && (
          <div className="absolute inset-x-0 bottom-full z-20 mb-1 max-h-56 overflow-y-auto rounded-none border border-border bg-popover p-1 text-popover-foreground shadow-lg">
            {session.fileResults.slice(0, 12).map((file) => (
              <Button
                key={file}
                variant="ghost"
                size="sm"
                className="min-h-11 w-full justify-start font-normal lg:min-h-0"
                onClick={() => {
                  session.setText(
                    (value) => `${value.replace(/@([^\s]*)$/, `@${file} `)}`,
                  );
                  session.setFileQuery(null);
                  textareaRef.current?.focus();
                }}
              >
                <FileTextIcon aria-hidden data-icon="inline-start" />{" "}
                <span className="truncate font-mono text-small">{file}</span>
              </Button>
            ))}
            {session.filesPending && (
              <p className="px-3 py-2 text-small text-muted-foreground">
                Searching files…
              </p>
            )}
            {!session.filesPending && session.fileResults.length === 0 && (
              <p className="px-3 py-2 text-small text-muted-foreground">
                No files match.
              </p>
            )}
          </div>
        )}
        {slashed && (
          <div className="absolute inset-x-0 bottom-full z-20 mb-1 overflow-hidden rounded-none border border-border bg-popover p-1 text-popover-foreground shadow-lg">
            {COMMANDS.map((command) => (
              <Button
                key={command.name}
                variant="ghost"
                size="sm"
                className="min-h-11 w-full justify-start font-normal lg:min-h-0"
                onClick={() => {
                  session.setText("");
                  void command
                    .run(cwd, sessionFile)
                    .then((response) => {
                      const file = str(
                        (response as Record<string, unknown>).sessionFile ??
                          (response as Record<string, unknown>).file,
                      );
                      if (file) onSessionFile(file);
                      void invalidateKeys(
                        queryClient,
                        command.name === "/new"
                          ? keysForPrompt(cwd, file || null)
                          : command.name === "/compact"
                            ? [
                                ...keysForRunControl(cwd, file || null),
                                ["session-entries"],
                              ]
                            : [],
                      );
                      notice(`${command.name} done.`);
                    })
                    .catch((error: Error) => notice(error.message));
                }}
              >
                <span className="font-mono text-small">{command.name}</span>
                <span className="text-small text-muted-foreground">
                  {command.label}
                </span>
              </Button>
            ))}
          </div>
        )}
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (session.running) return;
            if (!session.text.trim()) {
              session.setTextError("Write a message before sending.");
              return;
            }
            session.submitPrompt();
          }}
        >
          <input
            ref={inputRef}
            type="file"
            multiple
            className="hidden"
            tabIndex={-1}
            onChange={(event) => {
              const names = Array.from(event.target.files ?? [])
                .map((file) => `@${file.name} `)
                .join("");
              if (names)
                session.setText(
                  (value) =>
                    `${value}${value.endsWith(" ") || !value ? "" : " "}${names}`,
                );
              event.target.value = "";
            }}
          />
          {session.textError && (
            <p role="alert" className="px-3 pb-2 text-small text-destructive">
              {session.textError}
            </p>
          )}
          <InputGroup className="border-input bg-card p-2">
            {session.text.includes("@") && (
              <InputGroupAddon align="block-start" className="flex-wrap">
                <Attachment size="sm">
                  <AttachmentContent>
                    <AttachmentTitle className="text-caption">
                      Attach a file reference with @
                    </AttachmentTitle>
                  </AttachmentContent>
                </Attachment>
              </InputGroupAddon>
            )}
            <InputGroupTextarea
              {...FIELDS.sendPrompt.message}
              ref={textareaRef}
              value={session.text}
              aria-label="Message Pi"
              placeholder={
                session.running
                  ? "Enter steers this turn, Alt+Enter queues a follow-up"
                  : "Message Pi…"
              }
              className="min-h-11 max-h-40 resize-none px-2 py-2 text-small leading-6"
              onChange={(event) => {
                const value = event.target.value;
                session.setText(value);
                if (value.trim()) session.setTextError("");
                const match = /@([^\s]*)$/.exec(value);
                session.setFileQuery(match ? (match[1] ?? "") : null);
              }}
              onKeyDown={(event) => {
                if (event.metaKey || event.ctrlKey) return;
                if (
                  event.key === "Enter" &&
                  !event.shiftKey &&
                  !event.nativeEvent.isComposing
                ) {
                  event.preventDefault();
                  if (!session.text.trim()) {
                    session.setTextError("Write a message before sending.");
                    return;
                  }
                  if (session.running) {
                    void session.send
                      .mutateAsync({
                        mode: event.altKey ? "followUp" : "steer",
                        message: session.text.trim(),
                      })
                      .catch(() => {});
                  } else session.submitPrompt();
                }
                if (event.key === "Escape" && session.running) {
                  event.preventDefault();
                  void session.stop.mutateAsync().catch(() => {});
                }
              }}
            />
            <InputGroupAddon
              align="block-end"
              className="flex-nowrap gap-1 px-0 pb-0 pt-1"
            >
              <InputGroupButton
                type="button"
                size="icon-sm"
                variant="secondary"
                aria-label="Attach a file"
                title="Attach a file"
                className="size-12 shrink-0 rounded-none md:size-11 lg:size-8"
                onClick={() => inputRef.current?.click()}
              >
                <PlusIcon aria-hidden />
              </InputGroupButton>
              <ModelSelector
                compact
                groups={session.models}
                value={session.modelValue}
                thinking={session.thinking}
                thinkingDisabled={session.thinkingDisabled}
                modelsStale={session.modelsStale}
                onModel={(provider, modelId) =>
                  void session.setModel
                    .mutateAsync(`${provider}/${modelId}`)
                    .catch(() => {})
                }
                onThinking={(level) =>
                  void session.setThinking.mutateAsync(level).catch(() => {})
                }
              />
              {session.running ? (
                <InputGroupButton
                  type="button"
                  size="icon-sm"
                  variant="destructive"
                  aria-label="Stop Pi"
                  title="Stop Pi"
                  aria-busy={session.stop.isPending}
                  className="ml-auto size-12 shrink-0 rounded-none md:size-11 lg:size-8"
                  onClick={() =>
                    void session.stop.mutateAsync().catch(() => {})
                  }
                >
                  <CircleStopIcon aria-hidden />
                </InputGroupButton>
              ) : (
                <InputGroupButton
                  type="submit"
                  size="icon-sm"
                  variant="default"
                  aria-label="Send prompt"
                  title="Send prompt"
                  aria-busy={session.send.isPending}
                  disabled={!session.text.trim() || session.send.isPending}
                  className="ml-auto size-12 shrink-0 rounded-none md:size-11 lg:size-8"
                >
                  {session.send.isPending ? (
                    <Spinner aria-hidden />
                  ) : (
                    <ArrowUpIcon aria-hidden />
                  )}
                </InputGroupButton>
              )}
            </InputGroupAddon>
          </InputGroup>
        </form>
        <p className="pt-2 text-center text-caption text-muted-foreground">
          Enter sends · Shift+Enter new line · @ file · / command
        </p>
      </div>
    </div>
  );
}
