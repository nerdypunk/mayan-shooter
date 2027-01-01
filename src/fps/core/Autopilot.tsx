// Preview only: the game plays itself with the machine gun, for recording.
// On with ?demo, and by itself when the page is embedded (the mouse can't be captured there). Enter hands it over.
import { useEffect } from "react";
import { MathUtils, PerspectiveCamera } from "three";
import { unlockAudio } from "../audio/live";
import { useSurvival } from "../encounters/survival";
import { guidePath } from "../enemies/nav";
import { enemies } from "../enemies/enemies";
import type { Enemy } from "../enemies/types";
import { clearInput, input } from "../player/input";
import { giveHealth, player } from "../player/player";
import { giveAmmo, switchWeapon } from "../weapons/arsenal";
import { getPhase, setPhase, useView } from "./session";
import { clock, phys } from "./system";
import { restart, SYSTEMS } from "./systems";

const params = new URLSearchParams(location.search);
export const DEMO = params.has("demo") || (window.self !== window.top && !params.has("play"));
const ROUTE = [[-30, 50], [-12, 40], [10, 30], [28, 34], [30, 10], [12, 2], [-12, 6], [-32, 20]];

export function Autopilot({ ready }: { ready: boolean }) {
  useEffect(() => {
    if (!DEMO || !ready) return;
    let on = true, goal = 0, jumpAt = 4, stuck = 0, strafe = 1, turnAt = 0;
    // The hand on the mouse: where it looks, how fast it is already turning, who it is on.
    let target: Enemy | null = null, since = 0, reactAt = 0, yawV = 0, pitchV = 0, seenYaw = 0, seenPitch = 0, fresh = true;
    let triggerUntil = 0, keysAt = 0, wayAt = 0;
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
        if (useView.getState().weapon !== "serpiente") switchWeapon("serpiente");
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
        if (stuck > 0.8) { goal = (goal + 1) % ROUTE.length; stuck = 0; keysAt = 0; }
        if (t > turnAt) { strafe = Math.random() < 0.25 ? 0 : strafe > 0 ? -1 : 1; turnAt = t + 2.2 + Math.random() * 2.6; }
        choose(t);

        // Towards the next point of the route, seen from where the gun points, plus a side step.
        // Fingers don't change keys sixty times a second.
        if (t > keysAt) {
          const close = target ? Math.hypot(target.pos.x - P.x, target.pos.z - P.z) < 6 : false;
          const dir = Math.atan2(-(gx - P.x), -(gz - P.z)) - player.yaw;
          const fwd = Math.cos(dir) - (close ? 1.3 : 0), side = -Math.sin(dir) + (target ? strafe * 0.7 : 0);
          const was = [...down].join();
          const hold = (code: string, v: number) => key(code, v > (down.has(code) ? 0.2 : 0.5));
          hold("KeyW", fwd); hold("KeyS", -fwd); hold("KeyD", side); hold("KeyA", -side);
          if ([...down].join() !== was) keysAt = t + 0.3 + Math.random() * 0.25;
        }
        if (t > jumpAt) { if (down.size) input.pressed.jump = true; jumpAt = t + 5 + Math.random() * 6; }
      },
      frame(dt: number) {
        if (!on || getPhase() !== "playing") return;
        dt = Math.min(dt, 0.05);
        const t = clock.time, P = player.eye, [gx, gz] = lead ?? ROUTE[goal];
        // Until the eye catches up with a new target it keeps looking where it was.
        if (t >= reactAt) {
          let yaw = Math.atan2(-(gx - P.x), -(gz - P.z)), pitch = -0.03;
          if (target) {
            const e = target.renderPos, d = Math.hypot(e.x - P.x, e.z - P.z);
            if (d > 1.5) yaw = Math.atan2(-(e.x - P.x), -(e.z - P.z));
            else yaw = player.yaw;
            pitch = MathUtils.clamp(Math.atan2(e.y + target.def.height * 0.68 - P.y, Math.max(5, d)), -0.2, 0.4);
          }
          if (fresh) { seenYaw = player.yaw; seenPitch = player.pitch; fresh = false; }
          const k = 1 - Math.exp(-dt * (target ? 15 : 2.5));
          seenYaw += wrap(yaw - seenYaw) * k;
          seenPitch += (pitch - seenPitch) * k * 0.7;
        }
        // Nobody holds the sight dead centre.
        const offX = 0.011 * Math.sin(t * 1.3) + 0.007 * Math.sin(t * 2.9 + 1), offY = 0.007 * Math.sin(t * 1.7 + 2);
        // A damped spring with limits: speeds up, slows down and settles, like a wrist.
        const pull = target ? 64 : 12, drag = 2 * Math.sqrt(pull), top = target ? 2.4 : 1.1;
        const push = pull * wrap(seenYaw + offX - player.yaw) - drag * yawV;
        yawV = MathUtils.clamp(yawV + MathUtils.clamp(push, -13, 13) * dt, -top, top);
        const lift = pull * 0.6 * (seenPitch + offY - player.pitch) - drag * 0.8 * pitchV;
        pitchV = MathUtils.clamp(pitchV + MathUtils.clamp(lift, -6, 6) * dt, -0.9, 0.9);
        player.yaw += yawV * dt;
        player.pitch += pitchV * dt;

        if (target && t >= reactAt) {
          const e = target.renderPos, d = Math.hypot(e.x - P.x, e.z - P.z);
          const off = Math.abs(wrap(Math.atan2(-(e.x - P.x), -(e.z - P.z)) - player.yaw));
          if (off < Math.max(0.07, 1 / Math.max(d, 1))) triggerUntil = t + 0.22;
        }
        input.fire = t < triggerUntil;
      },
    };
    const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
    /** Stays on one creature until it falls; then the one that takes the least turning. */
    const choose = (t: number) => {
      const P = player.pos;
      const cost = (e: Enemy) => {
        const dx = e.pos.x - P.x, dz = e.pos.z - P.z;
        return Math.hypot(dx, dz) + Math.abs(wrap(Math.atan2(-dx, -dz) - player.yaw)) * 14 + (e.def.height < 1.7 ? 12 : 0);
      };
      const all = near().filter((e) => Math.hypot(e.pos.x - P.x, e.pos.z - P.z) < 40);
      const best = all.reduce<Enemy | null>((a, e) => (!a || cost(e) < cost(a) ? e : a), null);
      const lost = !target || !all.includes(target);
      // Something in its face is worth dropping a far target for, but not right after picking it.
      if (!lost && !(t - since > 1.5 && best && best !== target && cost(best) + 14 < cost(target!))) return;
      if (lost && !target && !best) return;
      target = best;
      since = t;
      reactAt = t + 0.14 + Math.random() * 0.16;
    };
    SYSTEMS.unshift(brain);
    if (params.has("debug")) Object.assign(window, { sim: { SYSTEMS, clock, phys, camera: new PerspectiveCamera() } });
    const start = () => {
      clearInput(); down.clear();
      target = null; fresh = true; yawV = pitchV = 0; since = reactAt = turnAt = triggerUntil = keysAt = wayAt = clock.time; jumpAt = clock.time + 4;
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
