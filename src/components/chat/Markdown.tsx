// Assistant replies flow as markdown with no bubble. Fenced code goes through
// the shadcn Code Block pattern, so it gets a language label and copy button.

import type { ReactNode } from "react";
import { useHighlightedCode } from "../../hooks/use-highlighted-code";
import { withStableKeys } from "../../lib/keys";
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockLine,
  CodeBlockTitle,
} from "../ui/code-block";

function FencedCode({ code, language }: { code: string; language: string }) {
  const lines = useHighlightedCode(code, language);
  const rows = withStableKeys(
    code.replace(/\n$/, "").split("\n"),
    (line) => line,
  ).map(({ key }, linePosition) => ({
    key,
    line: lines[linePosition],
  }));
  return (
    <CodeBlock>
      <CodeBlockHeader>
        <CodeBlockTitle className="font-mono text-caption">
          {language || "text"}
        </CodeBlockTitle>
        <CodeBlockActions>
          <CodeBlockCopyButton value={code} className="size-11 sm:size-6" />
        </CodeBlockActions>
      </CodeBlockHeader>
      <CodeBlockContent className="max-h-80 text-small">
        {lines.length
          ? rows.map(({ line, key }) => (
              <CodeBlockLine key={key}>{line}</CodeBlockLine>
            ))
          : code}
      </CodeBlockContent>
    </CodeBlock>
  );
}

function inline(text: string, key: string): ReactNode[] {
  const parts: ReactNode[] = [];
  const pattern = /(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g;
  let cursor = 0;
  for (const match of text.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > cursor) parts.push(text.slice(cursor, index));
    const token = match[0] ?? "";
    if (token.startsWith("`"))
      parts.push(
        <code
          key={`${key}-${index}`}
          className="rounded-none bg-muted px-1 py-0.5 font-mono text-small"
        >
          {token.slice(1, -1)}
        </code>,
      );
    else if (token.startsWith("**"))
      parts.push(
        <strong key={`${key}-${index}`} className="font-semibold">
          {token.slice(2, -2)}
        </strong>,
      );
    else {
      const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      parts.push(
        <a
          key={`${key}-${index}`}
          href={link?.[2]}
          target="_blank"
          rel="noreferrer"
          className="underline underline-offset-2"
        >
          {link?.[1]}
        </a>,
      );
    }
    cursor = index + token.length;
  }
  if (cursor < text.length) parts.push(text.slice(cursor));
  return parts;
}

function parse(text: string): ReactNode[] {
  const lines = text.split("\n");
  const blocks: ReactNode[] = [];
  let paragraph: string[] = [];
  let list: string[] = [];
  let ordered = false;

  const flushParagraph = () => {
    if (!paragraph.length) return;
    blocks.push(
      <p key={`p-${blocks.length}`}>
        {inline(paragraph.join(" "), `p-${blocks.length}`)}
      </p>,
    );
    paragraph = [];
  };
  const flushList = () => {
    if (!list.length) return;
    const items = withStableKeys(list, (item) => item).map(
      ({ value: item, key }) => <li key={key}>{inline(item, `li-${key}`)}</li>,
    );
    blocks.push(
      ordered ? (
        <ol key={`ol-${blocks.length}`}>{items}</ol>
      ) : (
        <ul key={`ul-${blocks.length}`}>{items}</ul>
      ),
    );
    list = [];
  };

  for (let index = 0; index < lines.length; index++) {
    const line = lines[index] ?? "";
    const fence = /^```(\S*)/.exec(line);
    if (fence) {
      flushParagraph();
      flushList();
      const code: string[] = [];
      const language = fence[1] ?? "text";
      while (index + 1 < lines.length && !/^```/.test(lines[index + 1] ?? "")) {
        code.push(lines[++index] ?? "");
      }
      if (index + 1 < lines.length) index++;
      blocks.push(
        <FencedCode
          key={`code-${blocks.length}`}
          code={code.join("\n")}
          language={language}
        />,
      );
      continue;
    }
    const heading = /^(#{1,4})\s+(.*)$/.exec(line);
    if (heading) {
      flushParagraph();
      flushList();
      const level = heading[1]?.length ?? 4;
      const content = inline(heading[2] ?? "", `h-${blocks.length}`);
      blocks.push(
        level === 1 ? (
          <h1 key={`h-${blocks.length}`}>{content}</h1>
        ) : level === 2 ? (
          <h2 key={`h-${blocks.length}`}>{content}</h2>
        ) : level === 3 ? (
          <h3 key={`h-${blocks.length}`}>{content}</h3>
        ) : (
          <h4 key={`h-${blocks.length}`}>{content}</h4>
        ),
      );
      continue;
    }
    const bullet = /^[-*]\s+(.*)$/.exec(line);
    const numbered = /^\d+\.\s+(.*)$/.exec(line);
    if (bullet || numbered) {
      flushParagraph();
      if (list.length && ordered === Boolean(numbered))
        list.push((bullet ?? numbered)?.[1] ?? "");
      else {
        flushList();
        ordered = Boolean(numbered);
        list.push((bullet ?? numbered)?.[1] ?? "");
      }
      continue;
    }
    if (line.startsWith("> ")) {
      flushParagraph();
      flushList();
      blocks.push(
        <blockquote key={`q-${blocks.length}`}>
          {inline(line.slice(2), `q-${blocks.length}`)}
        </blockquote>,
      );
      continue;
    }
    if (!line.trim()) {
      flushParagraph();
      flushList();
      continue;
    }
    flushList();
    paragraph.push(line);
  }
  flushParagraph();
  flushList();
  return blocks;
}

export function Markdown({ text }: { text: string }) {
  if (!text.trim()) return null;
  return (
    <div className="pi-markdown text-body text-foreground">{parse(text)}</div>
  );
}
