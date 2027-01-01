// What the HUD keeps for itself: the tool's charge, who can be finished, and the tally of the run.
import { useEffect, useRef } from "react";
import { create } from "zustand";
import "./events";
import { on } from "../core/events";
import { clock } from "../core/system";
import { enemies } from "../enemies/enemies";
import { player } from "../player/player";

/** At or under this much health the screen and the heartbeat warn. */
export const LOW_HEALTH = 25;

interface HudState {
  /** null until the tool first reports. */
  tool: { charges: number; max: number; progress: number } | null;
  finishers: number;
  cleared: string[];
}
export const useHud = create<HudState>(() => ({ tool: null, finishers: 0, cleared: [] }));

on("tool:charge", (tool) => useHud.setState({ tool: { ...tool } }));
on("enemy:died", ({ cause }) => {
  if (cause === "finisher") useHud.setState((s) => ({ finishers: s.finishers + 1 }));
});
on("arena:cleared", ({ arena }) => useHud.setState((s) => ({ cleared: [...s.cleared, arena] })));
on("session:reset", () => useHud.setState({ finishers: 0, cleared: [] }));

let told: number | null | undefined;
on("finisher:target", ({ enemy }) => void (told = enemy));
on("session:reset", () => void (told &&= null));

/** Used only while nothing emits finisher:target. */
const REACH = 3.2;
/** True while F would finish someone. */
export function canFinish() {
  if (told !== undefined) return told !== null;
  return enemies.some((e) => {
    if (e.state !== "staggered") return false;
    const dx = e.pos.x - player.pos.x;
    const dz = e.pos.z - player.pos.z;
    const d = Math.hypot(dx, dz);
    return d < REACH && Math.abs(e.pos.y + 1 - player.pos.y) < 2 && dx * player.forward.x + dz * player.forward.z > d * 0.5;
  });
}

export const runTime = () => {
  const s = Math.floor(clock.time);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** Runs `fn` on every screen refresh, for what moves too often for React. */
export function useTick(fn: () => void) {
  const latest = useRef(fn);
  latest.current = fn;
  useEffect(() => {
    let id = requestAnimationFrame(function loop() {
      latest.current();
      id = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(id);
  }, []);
}
