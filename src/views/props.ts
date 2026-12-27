import type { AppState, Panel } from "../hooks/useAppState";
import type { PiSession } from "../hooks/usePiSession";
import type { SessionRef } from "../lib/session";

export type ChatViewProps = {
  app: AppState;
  session: PiSession;
  onPanel: (panel: Panel, session?: SessionRef) => void;
};
