import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";
import { ErrorBoundary } from "./ui/ErrorBoundary";
import { installStaleReload } from "./staleReload";

installStaleReload();

// What earlier versions kept of a world that is no longer built.
try {
  indexedDB.deleteDatabase("copan-fps");
} catch {
  /* storage unavailable */
}

createRoot(document.getElementById("root")!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);
