// AI Elements Chat, laid out like the pi-webui demo: avatar square and role
// label per turn, user turns in a primary Bubble on the right, assistant
// replies in a bordered card bubble, activity in a tool-call card above it.

import {
  BotIcon,
  GitBranchIcon,
  MessageSquarePlusIcon,
  PaperclipIcon,
  UserIcon,
  WrenchIcon,
} from "lucide-react";
import { withStableKeys } from "../../lib/keys";
import type { Block, Entry, Json } from "../../lib/session";
import {
  blocksOf,
  labelsOf,
  messageRole,
  str,
  textOf,
  toolDetailsOf,
  toolResults,
} from "../../lib/session";
import { Markdown } from "../chat/Markdown";
import { Badge } from "../ui/badge";
import { Bubble, BubbleContent } from "../ui/bubble";
import { Button } from "../ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "../ui/empty";
import { Marker, MarkerContent } from "../ui/marker";
import {
  Message,
  MessageAvatar,
  MessageContent,
  MessageFooter,
  MessageHeader,
} from "../ui/message";
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "../ui/message-scroller";
import { Spinner } from "../ui/spinner";
import { Trace } from "../ui/trace";
import { Queue } from "./queue";
import { Reasoning } from "./reasoning";
import { TerminalRow } from "./terminal";
import { ToolRow } from "./tool";

function Activity({
  blocks,
  results,
  details,
  live,
}: {
  blocks: Block[];
  results: Map<string, string>;
  details?: Map<string, Json>;
  live: boolean;
}) {
  const steps = withStableKeys(
    blocks.filter(
      (block) => block.kind === "thinking" || block.kind === "tool",
    ),
    (block) =>
      block.kind === "tool" ? `tool:${block.id}` : `thinking:${block.text}`,
  );
  if (!steps.length) return null;
  return (
    <div className="border border-border bg-card px-3 py-2 text-card-foreground">
      <p className="flex items-center gap-2 pb-1 text-caption font-medium text-muted-foreground">
        <WrenchIcon aria-hidden="true" className="size-3.5" /> Tool calls
      </p>
      <Trace>
        {steps.map(({ value: block, key }) => {
          if (block.kind === "thinking")
            return <Reasoning key={key} text={block.text} running={live} />;
          const result = results.get(block.id);
          const failed = /^(error|failed)/i.test(result ?? "");
          return block.name === "bash" ? (
            <TerminalRow
              key={key}
              args={block.args}
              output={result}
              running={live && result === undefined}
              failed={failed}
            />
          ) : (
            <ToolRow
              key={key}
              name={block.name}
              args={block.args}
              details={details?.get(block.id)}
              result={result}
              running={live && result === undefined}
              failed={failed}
            />
          );
        })}
      </Trace>
    </div>
  );
}

function imageNotes(blocks: Block[]) {
  const images = withStableKeys(
    blocks.filter(
      (block): block is Extract<Block, { kind: "image" }> =>
        block.kind === "image",
    ),
    () => "image",
  );
  return images.map(({ key }) => <ImageNote key={key} />);
}

function TurnText({ blocks }: { blocks: Block[] }) {
  const text = blocks
    .filter((block) => block.kind === "text")
    .map((block) => (block.kind === "text" ? block.text : ""))
    .join("\n")
    .trim();
  if (!text) return null;
  return (
    <Bubble variant="outline" className="max-w-full">
      <BubbleContent className="w-full px-4 py-3">
        <Markdown text={text} />
      </BubbleContent>
    </Bubble>
  );
}

function TurnAvatar({ role }: { role: "user" | "assistant" }) {
  return (
    <MessageAvatar
      aria-hidden="true"
      className={`size-8 self-start group-has-data-[slot=message-footer]/message:translate-y-0 ${
        role === "user"
          ? "bg-primary text-primary-foreground"
          : "bg-accent text-accent-foreground"
      }`}
    >
      {role === "user" ? (
        <UserIcon className="size-4" />
      ) : (
        <BotIcon className="size-4" />
      )}
    </MessageAvatar>
  );
}

function ImageNote() {
  return (
    <Badge variant="secondary" className="text-small">
      <PaperclipIcon aria-hidden="true" /> image
    </Badge>
  );
}

export function ChatThread({
  entries,
  draft,
  running,
  steering,
  followUp,
  onFork,
  readOnly = false,
}: {
  entries: Entry[];
  draft: Json | null;
  running: boolean;
  steering: string[];
  followUp: string[];
  onFork: (entryId: string) => void;
  readOnly?: boolean;
}) {
  const results = toolResults(entries);
  const details = toolDetailsOf(entries);
  const labels = labelsOf(entries);
  const draftMessage = (draft?.message as Json | undefined) ?? draft;
  const draftBlocks = draftMessage ? blocksOf(draftMessage.content) : [];
  const empty = entries.length === 0 && !draftBlocks.length;

  return (
    <MessageScrollerProvider autoScroll>
      <MessageScroller className="h-full">
        <MessageScrollerViewport className="h-full">
          <MessageScrollerContent className="mx-auto w-full max-w-3xl gap-6 px-3 py-6 sm:px-6">
            {empty && (
              <Empty className="min-h-48">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <MessageSquarePlusIcon />
                  </EmptyMedia>
                  <EmptyTitle className="text-display font-semibold">
                    Ready when you are
                  </EmptyTitle>
                  <EmptyDescription className="text-body">
                    Send a prompt to start this session with Pi.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            )}
            {entries.map((entry, index) => {
              const id = str(entry.id, `entry-${index}`);
              if (entry.type === "compaction")
                return (
                  <Marker key={id} variant="separator">
                    <MarkerContent>Context compacted</MarkerContent>
                  </Marker>
                );
              if (entry.type === "branch_summary")
                return (
                  <Marker key={id} variant="separator">
                    <MarkerContent>Branch summary</MarkerContent>
                  </Marker>
                );
              const role = messageRole(entry);
              if (!role) return null;
              const message = (entry.message as Json | undefined) ?? {};
              const blocks = blocksOf(message.content);
              if (!blocks.length) return null;
              const label = labels.get(id);

              if (role === "user") {
                return (
                  <MessageScrollerItem key={id} messageId={id} scrollAnchor>
                    <Message align="end" className="gap-3">
                      <TurnAvatar role="user" />
                      <MessageContent className="max-w-[85%] gap-1 sm:max-w-[75%]">
                        <MessageHeader className="justify-end px-0 pb-1 font-normal">
                          You
                        </MessageHeader>
                        <Bubble
                          align="end"
                          variant="default"
                          className="max-w-full"
                        >
                          <BubbleContent className="whitespace-pre-wrap px-4 py-3 text-small leading-6">
                            {textOf(message.content)}
                            {imageNotes(blocks)}
                          </BubbleContent>
                        </Bubble>
                        <MessageFooter className="gap-1">
                          {label && <Badge variant="secondary">{label}</Badge>}
                          {!readOnly && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="min-h-11 lg:min-h-0"
                              onClick={() => onFork(id)}
                            >
                              <GitBranchIcon data-icon="inline-start" /> Fork
                              from here
                            </Button>
                          )}
                        </MessageFooter>
                      </MessageContent>
                    </Message>
                  </MessageScrollerItem>
                );
              }

              return (
                <MessageScrollerItem key={id} messageId={id}>
                  <Message className="gap-3">
                    <TurnAvatar role="assistant" />
                    <MessageContent className="max-w-[85%] gap-2 sm:max-w-[75%]">
                      <MessageHeader className="px-0 pb-1 font-normal">
                        Pi
                      </MessageHeader>
                      <Activity
                        blocks={blocks}
                        results={results}
                        details={details}
                        live={false}
                      />
                      <TurnText blocks={blocks} />
                      {label && (
                        <Badge variant="secondary" className="w-fit">
                          {label}
                        </Badge>
                      )}
                    </MessageContent>
                  </Message>
                </MessageScrollerItem>
              );
            })}
            {draftBlocks.length > 0 && (
              <MessageScrollerItem messageId="live-draft">
                <Message className="gap-3">
                  <TurnAvatar role="assistant" />
                  <MessageContent className="max-w-[85%] gap-2 sm:max-w-[75%]">
                    <MessageHeader className="px-0 pb-1 font-normal">
                      Pi
                    </MessageHeader>
                    <Activity
                      blocks={draftBlocks}
                      results={new Map()}
                      details={details}
                      live
                    />
                    <TurnText blocks={draftBlocks} />
                  </MessageContent>
                </Message>
              </MessageScrollerItem>
            )}
            {running && !draftBlocks.length && (
              <MessageScrollerItem messageId="waiting">
                <Marker role="status">
                  <Spinner aria-hidden="true" />
                  <MarkerContent className="shimmer motion-reduce:shimmer-none">
                    Pi is working…
                  </MarkerContent>
                </Marker>
              </MessageScrollerItem>
            )}
            <Queue steering={steering} followUp={followUp} />
          </MessageScrollerContent>
        </MessageScrollerViewport>
        <MessageScrollerButton
          variant="default"
          className="bottom-3 size-11 shadow-md"
        />
      </MessageScroller>
    </MessageScrollerProvider>
  );
}
