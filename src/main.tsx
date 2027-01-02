import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";
import { ErrorBoundary } from "./ui/ErrorBoundary";
import { installStaleReload } from "./staleReload";

installStaleReload();

createRoot(document.getElementById("root")!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);
