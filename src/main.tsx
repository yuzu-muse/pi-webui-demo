import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "@fontsource-variable/jetbrains-mono";
import "./index.css";

// Demo entry: same App tree as the Space, but mounted on #root with a plain
// QueryClient (no @hatch/space-sdk spaceQueryClient / hatch-space-root).
const queryClient = new QueryClient();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
);
