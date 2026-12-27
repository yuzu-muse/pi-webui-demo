// Shared header for the full views (settings, context, diff, search, session).
// One place owns the 44px back target, the safe-area top padding and the title
// rhythm so every panel matches and the phone never shows two stacked headers.

import { ArrowLeftIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "../ui/button";

export function PanelHeader({
  title,
  onBack,
  children,
}: {
  title: string;
  onBack: () => void;
  children?: ReactNode;
}) {
  return (
    <header
      className="shrink-0 border-b border-border bg-background/95 backdrop-blur"
      style={{ paddingTop: "var(--twsa-safe-area-inset-top)" }}
    >
      <div className="mx-auto flex min-h-14 w-full max-w-3xl items-center gap-2 pl-1.5 pr-3 lg:min-h-12 lg:px-2">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Back to chat"
          title="Back to chat"
          onClick={onBack}
          className="size-11 shrink-0 lg:size-9"
        >
          <ArrowLeftIcon aria-hidden />
        </Button>
        <h1 className="min-w-0 flex-1 truncate text-title font-semibold">
          {title}
        </h1>
        {children}
      </div>
    </header>
  );
}
