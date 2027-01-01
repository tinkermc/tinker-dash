import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import App from "./App";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { AgentProvider } from "./lib/AgentContext";
import { ConsoleProvider } from "./lib/ConsoleContext";
import { PresenceProvider } from "./lib/PresenceContext";
import { initTheme } from "./lib/theme";

initTheme();

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <ErrorBoundary>
      <AgentProvider>
        <PresenceProvider>
          <ConsoleProvider>
            <App />
          </ConsoleProvider>
        </PresenceProvider>
      </AgentProvider>
    </ErrorBoundary>
  </React.StrictMode>,
);
