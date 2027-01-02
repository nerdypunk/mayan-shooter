// Failures React's error boundary never sees, which would leave a dead picture with or without the HUD on top:
//  - the browser takes the WebGL context away (memory pressure, tab in the background, GPU
//    reset): the canvas goes blank. three.js redraws by itself if the context comes back; if it
//    doesn't come back soon, the crash screen is shown (and hidden again if it returns later);
//  - an error thrown every frame (useFrame, physics): the scene stops drawing;
//  - a code chunk that can't be loaded and the one-per-minute reload already used;
//  - the voxel worker dying while the world builds.
// ErrorBoundary.tsx installs this. The screen itself is crash-screen/screen.ts.
import { reloadForNewVersion } from "./staleReload";

export type Crash = "error" | "gpu" | "no-webgl" | "files" | "offline";

declare global {
  interface Window {
    /** Made by crash-screen/screen.ts, which is written into index.html. */
    crashScreen: {
      readonly shown: Crash | null;
      show: (kind: Crash, what: string, error?: unknown) => void;
      hide: () => void;
      /** Keep an error for the details, without showing anything. */
      note: (text: string) => void;
      /** Lines for the details, read when the screen appears. */
      facts: Record<string, () => string>;
      started: boolean;
    };
  }
}

const screen = window.crashScreen;

/** Something outside React's render broke for good: show the crash screen. */
export function reportFatal(what: string, error?: unknown) {
  console.error(`Mayan Shooter: ${what}`, error ?? "");
  screen.show("error", what, error);
}

const CHUNK = /dynamically imported module|Importing a module script failed|error loading dynamically/i;
/** How long a lost WebGL context may stay lost (with the page visible) before the screen shows. */
const GPU_WAIT_MS = 1500;
/** This many uncaught errors within the window means one is thrown every frame. */
const ERROR_BURST = 20;
const ERROR_WINDOW_MS = 3000;

let installed = false;

export function installCrashGuard() {
  if (installed) return;
  installed = true;
  screen.started = true;

  // --- WebGL context lost / restored. The events don't bubble, but they can be captured. ---
  const lost = new Set<HTMLCanvasElement>();
  let timer = 0;
  const check = () => {
    timer = 0;
    // Canvases removed from the page lose their context on purpose (cleanup).
    for (const c of lost) if (!c.isConnected) lost.delete(c);
    if (!lost.size) {
      if (screen.shown === "gpu") screen.hide();
      return;
    }
    // In the background the browser may keep the context until the tab is back: wait there.
    if (document.hidden) return;
    console.error("Mayan Shooter: the WebGL context was lost and not restored.");
    if (!screen.shown) screen.show("gpu", "the WebGL context was lost and not restored");
  };
  const schedule = () => {
    clearTimeout(timer);
    timer = window.setTimeout(check, GPU_WAIT_MS);
  };
  document.addEventListener(
    "webglcontextlost",
    (e) => {
      const canvas = e.target;
      if (!(canvas instanceof HTMLCanvasElement) || !canvas.isConnected) return;
      console.warn("Mayan Shooter: WebGL context lost.");
      screen.note("WebGL context lost");
      lost.add(canvas);
      schedule();
    },
    true,
  );
  document.addEventListener(
    "webglcontextrestored",
    (e) => {
      lost.delete(e.target as HTMLCanvasElement);
      console.warn("Mayan Shooter: WebGL context restored.");
      screen.note("WebGL context restored");
      if (!lost.size) {
        clearTimeout(timer);
        if (screen.shown === "gpu") screen.hide();
      }
    },
    true,
  );
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && lost.size) schedule();
  });

  // --- Uncaught errors. One is logged and survived; a burst means the frame loop is broken. ---
  let burstStart = 0;
  let burst = 0;
  window.addEventListener("error", (e) => {
    // Resource load errors (img, audio) have no message and don't stop the game.
    if (!e.message) return;
    if (CHUNK.test(e.message)) {
      if (!reloadForNewVersion()) screen.show("files", "a code chunk could not be loaded", e.error);
      return;
    }
    const now = performance.now();
    if (now - burstStart > ERROR_WINDOW_MS) {
      burstStart = now;
      burst = 0;
    }
    if (++burst === ERROR_BURST) reportFatal("the same error keeps repeating", e.error ?? e.message);
  });
  window.addEventListener("unhandledrejection", (e) => {
    const message = String((e.reason as Error | undefined)?.message ?? e.reason);
    console.error("Mayan Shooter: unhandled rejection:", e.reason);
    if (CHUNK.test(message) && !reloadForNewVersion()) screen.show("files", "a code chunk could not be loaded", e.reason);
  });
}
