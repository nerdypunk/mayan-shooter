// Last line of defense: if anything throws while rendering, React unmounts everything. Show the crash screen then.
// It lives outside React (crash-screen/screen.ts) and is also shown over the game for failures React never sees
// (src/crash.ts): a WebGL context that doesn't come back, an error thrown every frame, a chunk that won't load.
import { Component, type ErrorInfo, type ReactNode } from "react";
import { reloadForNewVersion } from "../staleReload";
import { installCrashGuard } from "../crash";

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error("Mayan Shooter: render failed:", error);
    // A chunk from an older version that no longer exists: reloading fixes it.
    if (/dynamically imported module|Importing a module script failed|error loading dynamically/i.test(String((error as Error)?.message)) && reloadForNewVersion()) return;
    window.crashScreen.note(`React stack:${info.componentStack ?? " none"}`);
    window.crashScreen.show("error", "render failed", error);
  }

  componentDidMount() {
    installCrashGuard();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
