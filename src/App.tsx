// Pi WebUI root. Three tiers share one session state module: phone owns the
// screen with a docked composer and left drawer, tablet keeps a narrower
// inline sidebar with touch targets, desktop pairs a resizable sidebar with
// a centered column. All other surfaces are full views.

import { useCallback, useEffect, useState } from "react";
import { Alert, AlertDescription } from "./components/ui/alert";
import { TooltipProvider } from "./components/ui/tooltip";
import { type Panel, useAppState } from "./hooks/useAppState";
import { usePiSession } from "./hooks/usePiSession";
import { type LayoutTier, layoutTier } from "./lib/breakpoint";
import type { SessionRef } from "./lib/session";
import { DesktopChatView } from "./views/DesktopChatView";
import { MobileChatView } from "./views/MobileChatView";

function useLayoutTier(): LayoutTier {
  const [tier, setTier] = useState<LayoutTier>(() =>
    layoutTier(window.innerWidth),
  );
  useEffect(() => {
    const queries = [
      "(max-width: 767px)",
      "(min-width: 768px) and (max-width: 1023px)",
      "(min-width: 1024px)",
    ].map((query) => window.matchMedia(query));
    const onChange = () => setTier(layoutTier(window.innerWidth));
    for (const media of queries) media.addEventListener("change", onChange);
    return () => {
      for (const media of queries)
        media.removeEventListener("change", onChange);
    };
  }, []);
  return tier;
}

export function App() {
  const app = useAppState();
  const session = usePiSession(app.location.cwd, app.location.file, app.notice);
  const selectedSession = app.selectedSession;
  const tier = useLayoutTier();

  session.onSessionFileRef.current = app.adoptFile;
  session.runningChangeRef.current = () => {};

  const onPanel = useCallback(
    (panel: Panel, selected?: SessionRef) => {
      if (panel === "session" && selected) app.setSelectedSession(selected);
      app.setPanel(panel);
    },
    [app],
  );

  return (
    <TooltipProvider>
      {tier === "phone" ? (
        <MobileChatView
          app={app}
          session={session}
          onPanel={onPanel}
          selectedSession={selectedSession}
        />
      ) : (
        <DesktopChatView
          app={app}
          session={session}
          onPanel={onPanel}
          selectedSession={selectedSession}
          tier={tier}
        />
      )}
      {app.noticeText && (
        <Alert
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 bottom-[var(--pi-bottom-padding)] z-50 mx-auto w-fit max-w-[92vw] bg-popover px-4 py-2 text-popover-foreground shadow-lg"
        >
          <AlertDescription className="text-small text-popover-foreground">
            {app.noticeText}
          </AlertDescription>
        </Alert>
      )}
    </TooltipProvider>
  );
}
