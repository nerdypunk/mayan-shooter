// Notices when the page around the game won't let it capture the mouse (an embedded preview panel, mostly),
// so the pause screen can say so and offer the game in its own tab.
// player/input.ts owns the capture itself. If it emits "mouse:refused" that is what counts; this file only
// covers the time until it does, and never writes to input.
import { on } from "../core/events";
import { getPhase, setPhase, useSession } from "../core/session";
import { useHud } from "./state";

let everLocked = false;
let timer = 0;

function refuse(sure = false) {
  // A browser that gave the mouse once refuses only for a moment (a click right after Esc): not worth a screen.
  if (!sure && (everLocked || document.pointerLockElement)) return;
  if (getPhase() !== "playing") return;
  useHud.setState({ mouseRefused: true });
  // Nobody can aim: stop the fight. The pause screen shows why.
  setPhase("paused");
}

if (typeof document !== "undefined") {
  document.addEventListener("pointerlockchange", () => {
    if (!document.pointerLockElement) return;
    everLocked = true;
    clearTimeout(timer);
    if (useHud.getState().mouseRefused) useHud.setState({ mouseRefused: false });
  });
  // The raw-movement request can fail and the plain one succeed: judge after both have had their turn.
  document.addEventListener("pointerlockerror", () => {
    clearTimeout(timer);
    timer = window.setTimeout(refuse, 450);
  });
}

on("mouse:refused", ({ refused }) => (refused ? refuse(true) : useHud.setState({ mouseRefused: false })));
useSession.subscribe((s) => {
  if (s.phase === "title") useHud.setState({ mouseRefused: false });
});
on("session:reset", () => clearTimeout(timer));

export const framed = (() => {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
})();
