// What the interface keeps for itself: the tool's charge, who can be finished, the tally of the run,
// and the one clock every moving part of the HUD runs on.
import { useEffect, useRef } from "react";
import { create } from "zustand";
import "./events";
import { on, type GameEvents } from "../core/events";
import { useSession, type Phase } from "../core/session";
import { clock } from "../core/system";
import { enemies } from "../enemies/enemies";
import { player } from "../player/player";
import { isBoss } from "./bosses";

/** At or under this much health the screen and the heartbeat warn. */
export const LOW_HEALTH = 25;

/** "hud" = the fight HUD as if playing, with the game standing still (the HUD lab). */
export type Screen = Phase | "hud";

interface HudState {
  /** null until the tool first reports. */
  tool: { charges: number; max: number; progress: number } | null;
  finishers: number;
  cleared: string[];
  /** Damage taken this run. */
  hurt: number;
  /** The page around the game won't let it capture the mouse. */
  mouseRefused: boolean;
  /** Set by the HUD lab to show a screen without the game being in that phase. */
  screen: Screen | null;
  /** Survival mode, once its director has spoken. */
  survival: GameEvents["survival:state"] | null;
  /** Longest run on this device, in seconds, and whether the run that just ended beat it. */
  best: number;
  record: boolean;
}
const BEST = "mayan-shooter-best";
const savedBest = () => {
  try {
    return Number(localStorage.getItem(BEST)) || 0;
  } catch {
    return 0;
  }
};
export const useHud = create<HudState>(() => ({ tool: null, finishers: 0, cleared: [], hurt: 0, mouseRefused: false, screen: null, survival: null, best: savedBest(), record: false }));

/** The screen to draw: the game's phase, unless the lab asked for another. */
export const useScreen = (): Screen => {
  const phase = useSession((s) => s.phase);
  return useHud((s) => s.screen) ?? phase;
};
export const getScreen = (): Screen => useHud.getState().screen ?? useSession.getState().phase;
/** True while the fight HUD is live. */
export const fighting = () => {
  const s = getScreen();
  return s === "playing" || s === "hud";
};

on("tool:charge", (tool) => useHud.setState({ tool: { ...tool } }));
on("enemy:died", ({ cause }) => {
  if (cause === "finisher") useHud.setState((s) => ({ finishers: s.finishers + 1 }));
});
on("arena:cleared", ({ arena }) => useHud.setState((s) => ({ cleared: s.cleared.includes(arena) ? s.cleared : [...s.cleared, arena] })));
on("player:hurt", ({ amount }) => useHud.setState((s) => ({ hurt: s.hurt + amount })));
on("session:reset", () => useHud.setState({ finishers: 0, cleared: [], hurt: 0, record: false }));
on("survival:state", (survival) => useHud.setState({ survival: { ...survival, powerups: survival.powerups.map((p) => ({ ...p })) } }));
on("player:died", () => {
  if (clock.time <= useHud.getState().best) return;
  useHud.setState({ best: clock.time, record: true });
  try {
    localStorage.setItem(BEST, clock.time.toFixed(1));
  } catch {
    /* private mode */
  }
});

let told: number | null | undefined;
on("finisher:target", ({ enemy }) => void (told = enemy));
on("session:reset", () => void (told &&= null));

/** What the lab fakes, read every frame. */
export const lab = {
  finish: false,
  /** Timed pieces stay up and pops stop part-way, so a still picture can be taken. */
  hold: false,
  /** Stands in for the run's clock. */
  time: null as number | null,
  boss: null as { kind: string; health: number; max: number } | null,
};

/** Used only while nothing emits finisher:target. */
const REACH = 3.2;
/** True while F would finish someone. */
export function canFinish() {
  if (lab.finish) return true;
  if (told !== undefined) return told !== null;
  return enemies.some((e) => {
    if (e.state !== "staggered") return false;
    const dx = e.pos.x - player.pos.x;
    const dz = e.pos.z - player.pos.z;
    const d = Math.hypot(dx, dz);
    return d < REACH && Math.abs(e.pos.y + 1 - player.pos.y) < 2 && dx * player.forward.x + dz * player.forward.z > d * 0.5;
  });
}

const found = { kind: "", health: 0, max: 1 };
/** The boss on the field, if there is one. The object is reused: read it, don't keep it. */
export function bossNow() {
  if (lab.boss) return lab.boss;
  for (const e of enemies) {
    if (!isBoss(e.def.kind) || e.state === "dying") continue;
    found.kind = e.def.kind;
    found.health = Math.max(0, e.health);
    found.max = e.def.maxHealth;
    return found;
  }
  return null;
}

/** "4:37" and the tenth after it. */
export const timeParts = (seconds: number): [string, string] => {
  const t = Math.max(0, Math.floor(seconds * 10));
  const s = Math.floor(t / 10);
  return [`${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`, String(t % 10)];
};
export const runTime = () => timeParts(lab.time ?? clock.time)[0];
/** Seconds survived this run. */
export const survived = () => lab.time ?? clock.time;

/** One HUD pixel: the layout is drawn for 1280×720 and scales with the window. */
export const unit = () => Math.min(innerWidth / 1280, innerHeight / 720);

type Tick = (dt: number) => void;
const ticks = new Set<{ current: Tick }>();
let frame = 0;
let last = 0;
function loop(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  ticks.forEach((t) => t.current(dt));
  frame = ticks.size ? requestAnimationFrame(loop) : 0;
}
/** Runs `fn(dt)` on every screen refresh, for what moves too often for React. One loop serves the whole HUD. */
export function useTick(fn: Tick) {
  const latest = useRef(fn);
  latest.current = fn;
  useEffect(() => {
    ticks.add(latest);
    if (!frame) {
      last = performance.now();
      frame = requestAnimationFrame(loop);
    }
    return () => {
      ticks.delete(latest);
      if (!ticks.size) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    };
  }, []);
}
