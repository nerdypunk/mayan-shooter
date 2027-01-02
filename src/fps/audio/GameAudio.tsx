// Turns game events into sounds, and the state of the fight into music.
import { useEffect } from "react";
import type { Vector3 } from "three";
import { on } from "../core/events";
import { getPhase, useSession, useView } from "../core/session";
import { clock } from "../core/system";
import { enemies } from "../enemies/enemies";
import { useHud } from "../hud/state";
import { bearing, player } from "../player/player";
import { blow } from "../player/shake";
import { isBoss } from "../hud/bosses";
import { bakeAudio, emitters, getMusic, muffle, playFirst, playSound, unlockAudio, type Emitter } from "./live";
import type { Run } from "./music";
import type { PlayOptions, Voice } from "./mixer";
import { makeRounds } from "./rounds";
import { surfaceAt } from "./surface";

/** Left or right of where the player looks, and how far. */
function from(pos: Emitter["pos"], o: PlayOptions = {}): PlayOptions {
  const dx = pos.x - player.pos.x;
  const dz = pos.z - player.pos.z;
  const distance = Math.hypot(dx, dz, pos.y - player.pos.y);
  const side = (dx * Math.cos(player.yaw) - dz * Math.sin(player.yaw)) / Math.max(distance, 1.5);
  return { ...o, distance, pan: Math.max(-0.85, Math.min(0.85, side)) };
}

const survival = Object.values(import.meta.glob<{ useSurvival: { getState(): Run } }>(
  "../encounters/survival.ts", { eager: true }
))[0]?.useSurvival;

function runState(): Run {
  if (survival) return survival.getState();
  const { arena } = useView.getState();
  const boss = enemies.find(e => e.state !== "dying" && isBoss(e.def.kind));
  return { wave: arena?.wave ?? 0, pace: arena ? "surge" : "breather", eclipse: 0, powers: [], shards: 0, boss: boss?.id ?? null };
}

const TICK = 0.05;
/** Metres between two footfalls of a kind that has a `.step` sound. */
const STRIDE = 1.1;
/** A hit that takes this much lands with a heavy thud and closes the ears. */
const HEAVY = 18;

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
  const walked = new Map<number, { x: number; z: number; far: number }>();
  const surroundings = makeSurroundings();
  let idleAt = 0;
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
      const w = walked.get(e.id) ?? { x: e.pos.x, z: e.pos.z, far: 0 };
      w.far += Math.hypot(e.pos.x - w.x, e.pos.z - w.z);
      if (w.far > STRIDE && e.grounded) {
        w.far = 0;
        playSound(`${e.def.kind}.step`, from(e.pos));
      }
      walked.set(e.id, Object.assign(w, { x: e.pos.x, z: e.pos.z }));
      if (e.state === "active" && !e.passive && e.action !== "windup" && e.action !== "attack") idle.push(e);
    }
    for (const id of action.keys()) if (!seen.has(id)) { action.delete(id); walked.delete(id); }

    if (clock.time < idleAt - 5) idleAt = 0; // a new run started the clock again
    if (idle.length && clock.time >= idleAt) {
      // A crowd growls more often, but not as often as it is bigger.
      idleAt = clock.time + (0.5 + Math.random() * 1.4) / Math.sqrt(1 + idle.length / 6);
      const e = idle[Math.floor(Math.random() * idle.length)];
      playSound(`${e.def.kind}.idle`, from(e.pos));
    }
    const { health } = useView.getState();

    getMusic()?.follow(runState(), enemies.filter(e => e.state !== "dying" && !e.passive).length, health, clock.time);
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
    const rounds = makeRounds(from);
    const watch = makeWatcher();
    const timer = setInterval(() => {
      watch();
      if (getPhase() === "playing") rounds.tick();
    }, TICK * 1000);

    let firing = "";
    let firedAt = 0;
    /** Spin-up before the first shot of a burst, wind-down after the last. */
    const burst = setInterval(() => {
      if (!firing || performance.now() - firedAt < 220) return;
      playSound(`${firing}.stop`);
      firing = "";
    }, 60);
    let fire: Voice | null = null;
    let burntAt = 0;
    const burning = setInterval(() => {
      if (!fire || performance.now() - burntAt < 500) return;
      fire.stop(0.5);
      fire = null;
    }, 60);
    const hurtAt = new Map<number, number>();
    let chain = 0;
    let lastKill = -10;
    let lastXp = -10;
    /** Wind in the ears while a blast carries them, as loud as they are fast. */
    let rush: Voice | null = null;
    const wind = setInterval(() => {
      if (!rush) return;
      const over = !player.thrown || getPhase() !== "playing";
      if (!over) return rush.move({ volume: Math.min(1, Math.max(0, player.vel.length() - 6) / 18) });
      rush.stop(0.5);
      rush = null;
    }, 50);
    const say = (kind: string, what: string, pos: Vector3, o?: PlayOptions) => playSound(`${kind}.${what}`, from(pos, o));
    const off = [
      on("weapon:fired", ({ weapon }) => {
        if (firing !== weapon) playSound(`${weapon}.start`);
        firing = weapon;
        firedAt = performance.now();
        rounds.fired(weapon);
        playSound(`${weapon}.fire`, { duck: weapon === "serpiente" ? 0.12 : weapon === "jaguar" ? 0.5 : 0.35 });
      }),
      on("weapon:dry", () => playSound("dry")),
      on("weapon:switched", ({ weapon }) => playSound(`${weapon}.switch`)),
      on("hit:enemy", ({ enemy, kind, point, killed }) => {
        if (!killed) playSound("hit.enemy");
        playSound(`${kind}.impact`, from(point));
        if (killed || clock.time - (hurtAt.get(enemy) ?? -9) < 0.25) return;
        hurtAt.set(enemy, clock.time);
        say(kind, "hurt", point);
      }),
      on("enemy:weakspot", () => playSound("hit.weak")),
      on("hit:world", ({ point, normal }) => {
        const surface = surfaceAt(point, normal);
        playFirst([`hit.${surface}`, "hit.world"], from(point));
        rounds.struck(point, normal, surface);
      }),
      on("explosion", ({ point, radius }) => playSound("explosion", from(point, { volume: Math.min(1, 0.5 + radius * 0.1), duck: 0.4 }))),

      on("enemy:spawned", ({ kind, pos }) => say(kind, "spawn", pos)),
      on("enemy:attack", ({ kind, pos, attack }) => playFirst([`${kind}.attack.${attack}`, `${kind}.attack`], from(pos))),
      on("enemy:staggered", ({ kind, pos }) => say(kind, "stagger", pos)),
      on("enemy:died", ({ enemy, kind, pos, cause }) => {
        getMusic()?.kill(clock.time);
        chain = clock.time - lastKill <= 3.5 ? chain + 1 : 1;
        lastKill = clock.time;
        playSound("hit.kill");
        if (clock.time - lastXp >= .115) {
          playSound(chain >= 6 ? "xp.rampage" : chain >= 3 ? "xp.chain" : "xp.crush");
          lastXp = clock.time;
        }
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

      on("player:hurt", ({ amount, from: source, absorbed, burn }) => {
        if (burn) {
          // Many small ticks, one sound: a cry when it starts, then the fire for as long as it lasts.
          if (!fire) playSound("player.hurt", { volume: 0.5 });
          fire ??= playSound("ambient.fire", { volume: 2.4, distance: 0 });
          burntAt = performance.now();
          return;
        }
        const power = blow(amount);
        const pan = Math.sin(bearing(source) ?? 0);
        const armor = absorbed >= amount / 2;
        playSound(armor ? "player.armor" : "player.hurt", { pan: pan * 0.8, volume: 0.75 + 0.35 * power, duck: 0.25 + 0.3 * power });
        if (amount < HEAVY) return;
        playSound("player.blow", { pan: pan * 0.55, volume: 0.45 + 0.55 * power });
        muffle(armor ? power * 0.6 : power);
      }),
      on("player:heartbeat", () => playSound("player.heart")),
      on("player:died", () => {
        getMusic()?.hit("death");
        playSound("player.death", { duck: 0.6 });
      }),
      on("player:jump", ({ double }) => playSound(double ? "player.airjump" : "player.jump")),
      on("player:land", ({ speed }) => playSound("player.land", { volume: Math.min(1, speed * 0.06) })),
      on("player:thrown", ({ power }) => {
        rush ??= playSound("player.rush", { volume: 0.01, rate: 1.5, duck: 0.3 * power });
      }),
      on("player:step", ({ sprinting }) => playFirst([`player.step.${surfaceAt(player.pos)}`, "player.step"], { volume: sprinting ? 1 : 0.75 })),
      on("player:mantle", () => playSound("player.mantle")),
      on("pickup:taken", ({ kind }) => playSound(`pickup.${kind}`)),

      on("arena:locked", () => playSound("arena.lock", { duck: 0.3 })),
      on("arena:wave", ({ wave }) => void (wave > 1 && playSound("arena.wave", { duck: 0.3 }))),
      on("arena:cleared", () => playSound("arena.clear", { duck: 0.5 })),
      on("session:reset", () => {
        chain = 0;
        lastKill = lastXp = -10;
        rounds.reset();
        getMusic()?.reset();
      }),
      useView.subscribe((v, old) => {
        if (getPhase() === "playing" && v.weapons.length > old.weapons.length && old.weapons.length) playSound("pickup.weapon", { duck: 0.4 });
      }),
      useSession.subscribe(({ phase }) => {
        if (phase === "won") playSound("victory", { duck: 0.5 });
        const music = getMusic();
        if (phase === "won") music?.reset();
        music?.setMood(phase === "paused" || phase === "dead" ? phase : "play");
      }),
    ];
    return () => {
      off.forEach((f) => f());
      clearInterval(timer);
      clearInterval(burst);
      clearInterval(wind);
      rush?.stop();
      clearInterval(burning);
      fire?.stop();
      window.removeEventListener("pointerdown", unlockAudio);
      window.removeEventListener("keydown", unlockAudio);
      document.removeEventListener("pointerover", over);
      document.removeEventListener("focusin", over);
      document.removeEventListener("click", press);
    };
  }, []);
  return null;
}
