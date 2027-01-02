import { lineOfSight } from "./physics";
// ?demo: the game plays itself with the machine gun, for recording and showing it. Enter hands it over.
import { useEffect } from "react";
import { MathUtils, PerspectiveCamera, Vector3 } from "three";
import { unlockAudio } from "../audio/live";
import { useSurvival } from "../encounters/survival";
import { clearWalk, guidePath } from "../enemies/nav";
import { enemies } from "../enemies/enemies";
import type { Enemy } from "../enemies/types";
import { clearInput, input } from "../player/input";
import { giveHealth, player, PLAYER_FEET } from "../player/player";
import { giveAmmo, switchWeapon } from "../weapons/arsenal";
import { DEMO } from "./demo";
import { getPhase, setPhase, useView } from "./session";
import { clock, phys } from "./system";
import { restart, SYSTEMS } from "./systems";

const params = new URLSearchParams(location.search);
const MOVES = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
const ROUTE = [[-30, 50], [-12, 40], [10, 30], [28, 34], [30, 10], [12, 2], [-12, 6], [-32, 20]];

export function Autopilot({ ready }: { ready: boolean }) {
  useEffect(() => {
    if (!DEMO || !ready) return;
    let on = true, goal = 0, jumpAt = 4, stuck = 0, strafe = 1, turnAt = 0;
    // The hand on the mouse: where it looks, how fast it is already turning, who it is on.
    let target: Enemy | null = null, since = 0, reactAt = 0, yawV = 0, pitchV = 0, seenYaw = 0, seenPitch = 0, fresh = true;
    let triggerUntil = 0, keysAt = 0, wayAt = 0, finishAt = 0;
    // Now and then it throws itself off the ground with the launcher: when, since when, and when it jumped.
    let leapAt = 18, leaping = 0, leapt = 0;
    let lead: [number, number] | null = null;
    const last = { x: 0, z: 0 };
    const down = new Set<string>();
    const key = (code: string, want: boolean) => {
      if (want === down.has(code)) return;
      if (want) down.add(code); else down.delete(code);
      window.dispatchEvent(new KeyboardEvent(want ? "keydown" : "keyup", { code }));
    };
    const near = () => enemies.filter((e) => !e.passive && e.state !== "dying" && e.state !== "spawning");
    const brain = {
      step(dt: number) {
        if (!on) return;
        const t = clock.time, P = player.pos;
        if (leaping && (t - leaping > 1.6 || (leapt && t - leapt > 0.3))) { leaping = leapt = 0; leapAt = t + 22 + Math.random() * 20; }
        const hand = leaping ? "eclipse" : "serpiente";
        if (useView.getState().weapon !== hand) switchWeapon(hand);
        // Looking at its feet: jump, and fire a moment later.
        if (leaping && !leapt && player.grounded && player.pitch < -1.15) { input.pressed.jump = true; leapt = t; }
        else if (leapt && !player.thrown && t - leapt > 0.06 && t - leapt < 0.1) input.pressed.fire = true;
        if ((useView.getState().ammo.serpiente ?? 0) < 60) giveAmmo(200, "serpiente");
        if (useView.getState().health < 55) giveHealth(35);
        // The way to the sun it is after, a few steps ahead; the loop around the plaza until there is one.
        if (t > wayAt) {
          wayAt = t + 0.4;
          const goal = useSurvival.getState().objective;
          // Only the suns out in the open plaza: on narrow stairs it would spend the recording looking at walls.
          const o = goal && goal.pos.y < 3 && goal.pos.x > -46 && goal.pos.x < 40 && goal.pos.z > -12 && goal.pos.z < 70 ? goal : null;
          const way = o ? guidePath(P, 2, 7) : [];
          const to = way[1] ?? way[0] ?? o?.pos;
          lead = to ? [to.x, to.z] : null;
        }
        const [gx, gz] = lead ?? ROUTE[goal];
        if (Math.hypot(gx - P.x, gz - P.z) < 5) goal = (goal + 1) % ROUTE.length;
        stuck = Math.hypot(P.x - last.x, P.z - last.z) < 2 * dt ? stuck + dt : 0;
        last.x = P.x; last.z = P.z;
        if (stuck > 0.8) { goal = (goal + 1) % ROUTE.length; stuck = 0; keysAt = 0; strafe = strafe > 0 ? -1 : 1; turnAt = t + 2.5; }
        if (t > turnAt) { strafe = Math.random() < 0.25 ? 0 : strafe > 0 ? -1 : 1; turnAt = t + 2.2 + Math.random() * 2.6; }
        choose(t);

        // Towards the next point of the route, seen from where the gun points, plus a side step.
        // Fingers don't change keys sixty times a second.
        if (t > keysAt) {
          const dir = Math.atan2(-(gx - P.x), -(gz - P.z)) - player.yaw;
          let fwd = Math.cos(dir), side = -Math.sin(dir);
          const roomy = P.x > -42 && P.x < 36 && P.z > -6 && P.z < 62;
          if (target && roomy) {
            // Fights at a distance: closes in on what is far, gives ground to what is near, and circles in between.
            const d = Math.hypot(target.pos.x - P.x, target.pos.z - P.z);
            const keep = target.def.height < 1.7 ? 8.5 : 7;
            fwd = target.state === "staggered" ? 1 : d > 14 ? 1.1 : d < keep ? -1 : 0;
            side = target.state === "staggered" ? 0 : strafe || (d >= keep && d <= 14 ? 1 : 0);
          }
          // What it wants, in the world; then the key combination that gets closest without running into anything.
          const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
          const wx = -sin * fwd + cos * side, wz = -cos * fwd - sin * side, wl = Math.hypot(wx, wz) || 1;
          const cx = -3 - P.x, cz = 27 - P.z, far = Math.hypot(cx, cz) || 1;
          feet.copy(P).y -= PLAYER_FEET;
          let pick = [0, 0], top = -Infinity;
          for (const [f, r] of MOVES) {
            const l = Math.hypot(f, r), x = (-sin * f + cos * r) / l, z = (-cos * f - sin * r) / l;
            let room = 0;
            for (const reach of [1.5, 3.5, 6, 9]) { if (!clearWalk(feet, P.x + x * reach, P.z + z * reach)) break; room = reach; }
            const score = (x * wx + z * wz) / wl + (room / 9) * 1.3 - (room < 2 ? 4 : 0) + ((x * cx + z * cz) / far) * Math.min(0.9, far / 45) + (down.has(f > 0 ? "KeyW" : "KeyS") === !!f && down.has(r > 0 ? "KeyD" : "KeyA") === !!r ? 0.35 : 0);
            if (score > top) { top = score; pick = [f, r]; }
          }
          const was = [...down].join();
          key("KeyW", pick[0] > 0); key("KeyS", pick[0] < 0); key("KeyD", pick[1] > 0); key("KeyA", pick[1] < 0);
          if ([...down].join() !== was) keysAt = t + 0.3 + Math.random() * 0.25;
        }
        const open = P.x > -36 && P.x < 30 && P.z > 0 && P.z < 56;
        if (!leaping && t > leapAt && open && player.grounded && down.has("KeyW") && useView.getState().health > 60 && (useView.getState().ammo.eclipse ?? 0) > 0 && !near().some((e) => e.pos.distanceTo(P) < 6)) leaping = t;
        if (t > jumpAt && !leaping) { if (down.size) input.pressed.jump = true; jumpAt = t + 5 + Math.random() * 6; }
      },
      frame(dt: number) {
        if (!on || getPhase() !== "playing") return;
        dt = Math.min(dt, 0.05);
        const t = clock.time, P = player.eye, [gx, gz] = lead ?? ROUTE[goal];
        // Until the eye catches up with a new target it keeps looking where it was.
        if (t >= reactAt) {
          let yaw = Math.atan2(-(gx - P.x), -(gz - P.z)), pitch = -0.03;
          if (target) {
            const e = mid.copy(target.renderPos).addScaledVector(target.vel, 0.12).addScaledVector(player.vel, -0.12), d = Math.hypot(e.x - P.x, e.z - P.z);
            if (d > 1.5) yaw = Math.atan2(-(e.x - P.x), -(e.z - P.z));
            else yaw = player.yaw;
            pitch = MathUtils.clamp(Math.atan2(e.y + target.def.height * 0.78 - P.y, Math.max(5, d)), -0.2, 0.4);
          }
          if (fresh) { seenYaw = player.yaw; seenPitch = player.pitch; fresh = false; }
          const k = 1 - Math.exp(-dt * (target ? 26 : 2.5));
          seenYaw += wrap(yaw - seenYaw) * k;
          seenPitch += (pitch - seenPitch) * k * 0.7;
        }
        // Nobody holds the sight dead centre.
        const offX = 0.011 * Math.sin(t * 1.3) + 0.007 * Math.sin(t * 2.9 + 1), offY = 0.007 * Math.sin(t * 1.7 + 2);
        // A damped spring with limits: speeds up, slows down and settles, like a wrist.
        if (leaping) { seenPitch = -1.35; if (target) seenYaw = player.yaw; }
        const pull = target || leaping ? 110 : 12, drag = 2 * Math.sqrt(pull), top = target ? 2.1 : 1.3;
        const push = pull * wrap(seenYaw + offX - player.yaw) - drag * yawV;
        yawV = MathUtils.clamp(yawV + MathUtils.clamp(push, -13, 13) * dt, -top, top);
        const lift = pull * 0.6 * (seenPitch + offY - player.pitch) - drag * 0.8 * pitchV;
        pitchV = MathUtils.clamp(pitchV + MathUtils.clamp(lift, leaping ? -40 : -8, leaping ? 40 : 8) * dt, leaping ? -4 : -0.9, leaping ? 4 : 0.9);
        player.yaw += yawV * dt;
        player.pitch += pitchV * dt;

        if (target && !leaping && t >= reactAt) {
          const e = target.renderPos, d = Math.max(1, Math.hypot(e.x - P.x, e.z - P.z)), h = target.def.height;
          // Only with the sight on its body and nothing in between.
          const off = Math.abs(wrap(Math.atan2(-(e.x - P.x), -(e.z - P.z)) - player.yaw));
          const rise = Math.abs(Math.atan2(e.y + h * 0.7 - P.y, d) - player.pitch);
          if (off < Math.max(0.055, (target.def.radius * 1.8) / d) && rise < Math.max(0.07, (h * 0.8) / d) && visible(target)) triggerUntil = t + 0.13;
        }
        // One on its knees is for finishing by hand: stop shooting, walk up and do it.
        const kneeling = target?.state === "staggered" && Math.hypot(target.pos.x - P.x, target.pos.z - P.z) < 8;
        input.fire = !!target && !leaping && !kneeling && t < triggerUntil;
        if (kneeling && t > finishAt && t > reactAt) {
          const dx = target!.pos.x - P.x, dz = target!.pos.z - P.z;
          if (Math.hypot(dx, dz) < 3.8 && Math.abs(wrap(Math.atan2(-dx, -dz) - player.yaw)) < 0.45) { input.pressed.melee = true; finishAt = t + 0.5; }
        }
      },
    };
    const mid = new Vector3(), eyes = new Vector3(), feet = new Vector3();
    const sights = new Map<number, { at: number; clear: boolean; seen: number }>();
    /** Looked at ten times a second: can it be hit from here? */
    const visible = (e: Enemy) => {
      const t = clock.time;
      let v = sights.get(e.id);
      if (!v || t - v.at > 0.1 || t < v.at) {
        const clear = (e.fade ?? 0) < 0.5 && lineOfSight(player.eye, eyes.copy(e.pos).setY(e.pos.y + e.def.height * 0.6));
        sights.set(e.id, (v = { at: t, clear, seen: clear ? t : v && t >= v.seen ? v.seen : -9 }));
      }
      return v.clear;
    };
    const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
    /** Stays on one creature until it falls; then the one that takes the least turning. */
    const choose = (t: number) => {
      const P = player.pos;
      const cost = (e: Enemy) => {
        const dx = e.pos.x - P.x, dz = e.pos.z - P.z;
        return Math.hypot(dx, dz) + Math.abs(wrap(Math.atan2(-dx, -dz) - player.yaw)) * 14 - (e.state === "staggered" && Math.hypot(dx, dz) < 8 ? 45 : 0) + (e.def.height < 1.7 && Math.hypot(dx, dz) > 14 ? 8 : 0);
      };
      const all = near().filter((e) => Math.hypot(e.pos.x - P.x, e.pos.z - P.z) < 40 && (visible(e) || (e === target && clock.time - (sights.get(e.id)?.seen ?? -9) < 0.6)));
      const best = all.reduce<Enemy | null>((a, e) => (!a || cost(e) < cost(a) ? e : a), null);
      const lost = !target || !all.includes(target);
      // Something in its face is worth dropping a far target for, but not right after picking it.
      if (!lost && !((t - since > 1.5 || best?.state === "staggered") && best && best !== target && cost(best) + 14 < cost(target!))) return;
      if (!best) { target = null; return; }
      target = best;
      since = t;
      reactAt = t + 0.07 + Math.random() * 0.1;
    };
    SYSTEMS.unshift(brain);
    if (params.has("debug")) Object.assign(window, { sim: { SYSTEMS, clock, phys, camera: new PerspectiveCamera() } });
    const start = () => {
      clearInput(); down.clear();
      target = null; fresh = true; yawV = pitchV = 0; since = reactAt = turnAt = triggerUntil = keysAt = wayAt = finishAt = clock.time; jumpAt = clock.time + 4; leaping = leapt = 0; leapAt = clock.time + 18;
      setPhase("playing");
    };
    const timer = setInterval(() => {
      if (!on) return;
      const p = getPhase();
      if (p === "title" || p === "paused") start();
      else if (p === "dead" || p === "won") { restart(); start(); }
    }, 400);
    const mine = (e: Event) => { if (on && e.isTrusted) e.stopImmediatePropagation(); };
    const click = (e: Event) => { if (on && e.isTrusted) { unlockAudio(); mine(e); } };
    const keys = (e: KeyboardEvent) => {
      if (!on || !e.isTrusted) return;
      if (e.code === "Enter") { on = false; clearInput(); down.clear(); } else if (e.code !== "F2") mine(e);
    };
    const opts = { capture: true };
    window.addEventListener("mousemove", mine, opts);
    window.addEventListener("blur", mine, opts);
    window.addEventListener("mousedown", click, opts);
    window.addEventListener("keydown", keys, opts);
    return () => {
      on = false;
      clearInterval(timer);
      SYSTEMS.splice(SYSTEMS.indexOf(brain), 1);
      window.removeEventListener("mousemove", mine, opts);
      window.removeEventListener("blur", mine, opts);
      window.removeEventListener("mousedown", click, opts);
      window.removeEventListener("keydown", keys, opts);
    };
  }, [ready]);
  return null;
}
