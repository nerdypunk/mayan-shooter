// Turns game events into sounds, and the state of the fight into music.
import { useEffect } from "react";
import type { Vector3 } from "three";
import { ARENAS } from "../arenas/data";
import { on } from "../core/events";
import { getPhase, useSession, useView } from "../core/session";
import { clock } from "../core/system";
import { enemies } from "../enemies/enemies";
import { LOW_HEALTH, useHud } from "../hud/state";
import { player } from "../player/player";
import { isBoss } from "../hud/bosses";
import { bakeAudio, emitters, getMusic, playFirst, playSound, unlockAudio, type Emitter } from "./live";
import { TRACK_NAMES, type TrackName } from "./score";
import type { PlayOptions, Voice } from "./mixer";
import { surfaceAt } from "./surface";

/** Left or right of where the player looks, and how far. */
function from(pos: Emitter["pos"], o: PlayOptions = {}): PlayOptions {
  const dx = pos.x - player.pos.x;
  const dz = pos.z - player.pos.z;
  const distance = Math.hypot(dx, dz, pos.y - player.pos.y);
  const side = (dx * Math.cos(player.yaw) - dz * Math.sin(player.yaw)) / Math.max(distance, 1.5);
  return { ...o, distance, pan: Math.max(-0.85, Math.min(0.85, side)) };
}

/** How hard the music should push. */
function fightLevel() {
  const { arena } = useView.getState();
  if (!arena) return 0;
  const alive = enemies.filter((e) => e.arena === arena.id && e.state !== "dying");
  if (!alive.length && arena.wave === 1) return 1;
  const last = arena.wave >= arena.waves && arena.waves > 1;
  return last || alive.length >= 10 || alive.some((e) => e.def.kind === "caldera" || isBoss(e.def.kind)) ? 3 : 2;
}

const trackFor = (arena: string): TrackName => (TRACK_NAMES as string[]).includes(arena) ? (arena as TrackName) : "plaza";

const TICK = 0.05;

const EMITTERS_HEARD = 3;
const EMITTER_RANGE = 32;
/** Keeps the nearest emitters playing and follows the player's head. */
function makeSurroundings() {
  const on = new Map<Emitter, Voice>();
  let wind: Voice | null = null;
  return (playing: boolean) => {
    if (!playing) {
      for (const v of on.values()) v.stop(0.3);
      on.clear();
      wind?.stop(0.3);
      wind = null;
      return;
    }
    wind ??= playSound("ambient.night");
    const far = (e: Emitter) => Math.hypot(e.pos.x - player.pos.x, e.pos.y - player.pos.y, e.pos.z - player.pos.z);
    const near = [...emitters].filter((e) => far(e) < EMITTER_RANGE).sort((a, b) => far(a) - far(b)).slice(0, EMITTERS_HEARD);
    for (const [e, v] of on)
      if (!near.includes(e)) {
        v.stop(0.4);
        on.delete(e);
      }
    for (const e of near) {
      const v = on.get(e);
      if (v) v.move(from(e.pos));
      else {
        const started = playSound(e.sound, from(e.pos));
        if (started) on.set(e, started);
      }
    }
  };
}

/** Things no event announces: wind-ups, idle growls, the heartbeat and the music. */
function makeWatcher() {
  const action = new Map<number, string>();
  const surroundings = makeSurroundings();
  let idleAt = 0;
  let beatAt = 0;
  let calmAt = 0;
  return () => {
    surroundings(getPhase() === "playing");
    if (getPhase() !== "playing") return;
    const seen = new Set<number>();
    const idle = [];
    for (const e of enemies) {
      seen.add(e.id);
      if (e.action === "windup" && action.get(e.id) !== "windup") playSound(`${e.def.kind}.windup`, from(e.pos));
      // Arriving is over: it has seen you.
      if (action.get(e.id) === "spawning" && e.state === "active") playSound(`${e.def.kind}.alert`, from(e.pos));
      action.set(e.id, e.state === "spawning" ? "spawning" : e.action);
      if (e.state === "active" && !e.passive && e.action !== "windup" && e.action !== "attack") idle.push(e);
    }
    for (const id of action.keys()) if (!seen.has(id)) action.delete(id);

    if (clock.time < idleAt - 5) idleAt = beatAt = calmAt = 0; // a new run started the clock again
    if (idle.length && clock.time >= idleAt) {
      // A crowd growls more often, but not as often as it is bigger.
      idleAt = clock.time + (0.5 + Math.random() * 1.4) / Math.sqrt(1 + idle.length / 6);
      const e = idle[Math.floor(Math.random() * idle.length)];
      playSound(`${e.def.kind}.idle`, from(e.pos));
    }
    const { health } = useView.getState();
    if (health > 0 && health <= LOW_HEALTH && clock.time >= beatAt) {
      beatAt = clock.time + 0.6 + (health / LOW_HEALTH) * 0.35;
      playSound("player.heart");
    }

    const music = getMusic();
    if (!music) return;
    const want = fightLevel();
    // Up at once; down only after the fight has stayed quieter for a while.
    if (want >= music.level || want === 0) calmAt = clock.time + 4;
    if (want > music.level || want === 0 || clock.time >= calmAt) music.setLevel(want);
  };
}

export function GameAudio() {
  useEffect(() => {
    bakeAudio();
    window.addEventListener("pointerdown", unlockAudio);
    window.addEventListener("keydown", unlockAudio);
    const button = (e: Event) => (e.target as Element).closest?.(".fps-menu button, .fps-menu input");
    let hovered: Element | null = null;
    const over = (e: Event) => {
      const b = button(e) ?? null;
      if (b && b !== hovered) playSound("ui.move");
      hovered = b;
    };
    const press = (e: Event) => void (button(e) && playSound("ui.press"));
    document.addEventListener("pointerover", over);
    document.addEventListener("focusin", over);
    document.addEventListener("click", press);
    const timer = setInterval(makeWatcher(), TICK * 1000);

    let firing = "";
    let firedAt = 0;
    /** Spin-up before the first shot of a burst, wind-down after the last. */
    const burst = setInterval(() => {
      if (!firing || performance.now() - firedAt < 220) return;
      playSound(`${firing}.stop`);
      firing = "";
    }, 60);
    const hurtAt = new Map<number, number>();
    const say = (kind: string, what: string, pos: Vector3, o?: PlayOptions) => playSound(`${kind}.${what}`, from(pos, o));
    const off = [
      on("weapon:fired", ({ weapon }) => {
        if (firing !== weapon) playSound(`${weapon}.start`);
        firing = weapon;
        firedAt = performance.now();
        playFirst([`${weapon}.fire`, "other.fire"], { duck: weapon === "serpiente" ? 0.12 : 0.35 });
      }),
      on("weapon:dry", () => playSound("dry")),
      on("weapon:switched", ({ weapon }) => playSound(`${weapon}.switch`)),
      on("hit:enemy", ({ enemy, kind, point, killed }) => {
        playSound(killed ? "hit.kill" : "hit.enemy");
        playSound(`${kind}.impact`, from(point));
        if (killed || clock.time - (hurtAt.get(enemy) ?? -9) < 0.25) return;
        hurtAt.set(enemy, clock.time);
        say(kind, "hurt", point);
      }),
      on("enemy:weakspot", () => playSound("hit.weak")),
      on("hit:world", ({ point, normal }) => playFirst([`hit.${surfaceAt(point, normal)}`, "hit.world"], from(point))),
      on("explosion", ({ point, radius }) => playSound("explosion", from(point, { volume: Math.min(1, 0.5 + radius * 0.1), duck: 0.4 }))),

      on("enemy:spawned", ({ kind, pos }) => say(kind, "spawn", pos)),
      on("enemy:attack", ({ kind, pos, attack }) => playFirst([`${kind}.attack.${attack}`, `${kind}.attack`], from(pos))),
      on("enemy:staggered", ({ kind, pos }) => say(kind, "stagger", pos)),
      on("enemy:died", ({ enemy, kind, pos, cause }) => {
        hurtAt.delete(enemy);
        say(kind, "death", pos);
        if (cause === "finisher") playSound("finisher.hit", { duck: 0.5 });
      }),
      on("finisher:started", () => playSound("finisher.start")),
      on("melee:swing", () => playSound("melee.swing")),
      useHud.subscribe(({ tool }, { tool: old }) => {
        if (!tool || !old || tool.charges === old.charges || clock.time < 0.1) return;
        if (tool.charges < old.charges) playSound("tool.use", { duck: 0.25 });
        else playSound("tool.ready");
      }),

      on("player:hurt", () => playSound(useView.getState().armor > 0 ? "player.armor" : "player.hurt", { duck: 0.25 })),
      on("player:died", () => playSound("player.death", { duck: 0.6 })),
      on("player:jump", ({ double }) => playSound(double ? "player.airjump" : "player.jump")),
      on("player:land", ({ speed }) => playSound("player.land", { volume: Math.min(1, speed * 0.06) })),
      on("player:step", ({ sprinting }) => playFirst([`player.step.${surfaceAt(player.pos)}`, "player.step"], { volume: sprinting ? 1 : 0.75 })),
      on("player:mantle", () => playSound("player.mantle")),
      on("pickup:taken", ({ kind }) => playSound(`pickup.${kind}`)),

      on("arena:locked", ({ arena }) => {
        playSound("arena.lock", { duck: 0.3 });
        getMusic()?.prepare(trackFor(arena));
      }),
      on("arena:wave", ({ wave }) => void (wave > 1 && playSound("arena.wave", { duck: 0.3 }))),
      on("arena:cleared", ({ arena }) => {
        playSound("arena.clear", { duck: 0.5 });
        // Have the next fight's track ready long before it starts.
        const next = ARENAS[ARENAS.findIndex((a) => a.id === arena) + 1];
        if (next) getMusic()?.prepare(trackFor(next.id));
      }),
      on("session:reset", () => getMusic()?.prepare(trackFor(ARENAS[0].id))),
      useView.subscribe((v, old) => {
        if (getPhase() === "playing" && v.weapons.length > old.weapons.length && old.weapons.length) playSound("pickup.weapon", { duck: 0.4 });
      }),
      useSession.subscribe(({ phase }) => {
        if (phase === "won") playSound("victory", { duck: 0.5 });
        const music = getMusic();
        if (phase === "won") music?.setLevel(0);
        music?.setMood(phase === "paused" || phase === "dead" ? phase : "play");
      }),
    ];
    return () => {
      off.forEach((f) => f());
      clearInterval(timer);
      clearInterval(burst);
      window.removeEventListener("pointerdown", unlockAudio);
      window.removeEventListener("keydown", unlockAudio);
      document.removeEventListener("pointerover", over);
      document.removeEventListener("focusin", over);
      document.removeEventListener("click", press);
    };
  }, []);
  return null;
}
