// Everything a death leaves behind. The last pose of whoever dies (creatures/remains.ts) is
// taken apart: parts, loose meat and bones, blood in the air and on whatever it lands on.
import { useEffect, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Vector3 } from "three";
import { layOut, prepare } from "../../creatures/remains";
import { on } from "../../core/events";
import { raycast } from "../../core/physics";
import { getPhase } from "../../core/session";
import { clock, FRAME, STEP } from "../../core/system";
import { enemies } from "../../enemies/enemies";
import type { Enemy } from "../../enemies/types";
import { player } from "../../player/player";
import { puffs } from "../puffs";
import { Bodies, DRY, type Death } from "./bodies";
import { Scraps } from "./scraps";
import { Spray } from "./spray";
import { Stains } from "./stains";

const stains = new Stains();
const spray = new Spray(stains);
const scraps = new Scraps(stains);
const bodies = new Bodies(stains, spray, scraps);

const shot = { origin: new Vector3(), dir: new Vector3(0, 0, -1) };
const blast = { at: new Vector3(), time: -9 };
/** Where each enemy was hit in the last seconds, relative to its feet. */
const wounds = new Map<number, { at: Vector3; time: number }[]>();
const deaths = new Map<number, Death>();
let sprayed = { time: -1, count: 0 };

const torn = new WeakSet<Enemy>();

/** The body comes apart. */
function tear(enemy: Enemy) {
  torn.add(enemy);
  const death: Death = deaths.get(enemy.id) ?? {
    kind: enemy.def.kind, cause: "", dir: new Vector3(0, 0, 1), distance: 99, hits: [], blast: null, vel: enemy.vel.clone(),
  };
  death.hits = (wounds.get(enemy.id) ?? []).filter((h) => clock.time - h.time < 1.2).map((h) => h.at.clone().add(enemy.renderPos));
  wounds.delete(enemy.id);
  deaths.delete(enemy.id);
  const body = layOut(enemy);
  if (body) bodies.tear(body.mesh, body.placement, enemy.def.height, death);
  if (!DRY.has(death.kind)) {
    const at = new Vector3().copy(enemy.renderPos).setY(enemy.renderPos.y + enemy.def.height * 0.55);
    const size = Math.min(1.6, enemy.def.height / 2);
    const big = death.blast || (death.cause === "jaguar" && death.distance < 7.5);
    puffs.throw(at, big ? 8 : 4, big ? 3.2 : 1.4, (big ? 0.6 : 0.4) * size, "#3a0406", 0, big ? 0.7 : 0.5, 0.5);
  } else puffs.throw(enemy.renderPos.clone().setY(enemy.renderPos.y + 0.8), 5, 1.6, 0.5, "#5b4c3c", 0, 0.9, 0.32);
}

/** Cost of the moment, for ?debug and the tests. */
const meter = { ms: 0, live: 0, scraps: 0, drops: 0 };

let last = 0, spare = 0;
function simulate(delta: number) {
  const passed = clock.time - last;
  last = clock.time;
  const steps = Math.max(0, Math.min(30, Math.round(passed / STEP)));
  // Same bookkeeping as GameLoop: how far the picture is behind the last step.
  if (getPhase() === "playing") spare = Math.min(STEP, Math.max(0, spare + Math.min(delta, 0.5) - steps * STEP));
  const back = STEP - spare;
  for (let i = 0; i < steps; i++) {
    spray.step(STEP);
    scraps.step(STEP);
  }
  if (steps) bodies.step(steps * STEP);
  spray.frame(back);
  scraps.frame(back);
  bodies.frame(back);
  stains.frame();
}

export function Gore() {
  const [, redraw] = useState(0);
  useEffect(() => {
    bodies.onPool = () => redraw((n) => n + 1);
    Object.assign(window, { __gore: meter, __dry: DRY });
    const off = [
      on("weapon:fired", ({ origin, dir }) => {
        shot.origin.copy(origin);
        shot.dir.copy(dir);
      }),
      on("enemy:spawned", ({ kind }) => void prepare(kind)),
      on("explosion", ({ point }) => {
        blast.at.copy(point);
        blast.time = clock.time;
      }),
      on("enemy:died", ({ enemy, kind, pos, cause }) => {
        const dir = new Vector3().copy(pos).sub(player.pos).setY(0);
        const distance = dir.length();
        deaths.set(enemy, {
          kind, cause, distance, hits: [], vel: new Vector3(),
          dir: cause === "jaguar" || cause === "serpiente" ? shot.dir.clone() : dir.normalize(),
          blast: cause === "eclipse" && clock.time - blast.time < 0.05 ? blast.at.clone() : null,
        });
        wounds.set(enemy, wounds.get(enemy) ?? []);
      }),
      on("hit:enemy", ({ enemy, kind, point, normal, damage }) => {
        if (damage <= 0) return;
        const e = { at: point.clone(), time: clock.time };
        const feet = enemies.find((x) => x.id === enemy)?.pos;
        if (feet) {
          e.at.sub(feet);
          const list = wounds.get(enemy) ?? [];
          list.push(e);
          if (list.length > 14) list.shift();
          wounds.set(enemy, list);
        }
        // A shotgun lands fourteen of these at once.
        if (sprayed.time !== clock.time) sprayed = { time: clock.time, count: 0 };
        if (sprayed.count++ > 5) return;
        const dry = DRY.has(kind);
        const out = normal.clone().addScaledVector(shot.dir, 0.25).normalize();
        spray.burst(point, out, 0.55, dry ? 2 : 6, 4.2, 0.017, dry ? 0 : 1, 0.15);
        if (!dry) spray.burst(point, shot.dir, 0.3, 4, 8, 0.016, 1, 0.16);
        if (Math.random() < 0.3) {
          const vel = out.multiplyScalar(2.5).add(new Vector3().randomDirection()).setY(2 + Math.random() * 1.5);
          scraps.throw(dry ? "bone" : "lump", point, vel, 0.05 + Math.random() * 0.06);
        }
        if (dry) return puffs.throw(point, 1, 0.5, 0.16, "#5b4c3c", 0, 0.35, 0.4);
        puffs.throw(point, 1, 0.5, 0.17, "#3a0406", 0, 0.28, 0.55);
        const behind = Math.random() < 0.4 && raycast(point, shot.dir, 3.5);
        if (behind) {
          const wall = Math.abs(behind.normal.y) < 0.5;
          stains.add(wall ? "splat" : "spray", behind.point, behind.normal, 0.16 + Math.random() * 0.2, { toward: shot.dir, long: wall ? 1 : 1.8 });
        }
      }),
      on("session:reset", () => {
        bodies.clear();
        scraps.clear();
        spray.clear();
        stains.clear();
        wounds.clear();
        deaths.clear();
        last = clock.time;
      }),
    ];
    return () => off.forEach((f) => f());
  }, []);

  useFrame((_, delta) => {
    const start = performance.mark("g").startTime;
    scraps.begin();
    bodies.begin();
    for (const e of enemies) if (e.state === "dying" && !torn.has(e)) tear(e);
    simulate(delta);
    meter.ms = performance.mark("g").startTime - start;
    meter.live = bodies.live;
    meter.scraps = scraps.count;
    meter.drops = spray.count;
  }, FRAME.visuals);

  return (
    <>
      <primitive object={stains.mesh} />
      <primitive object={spray.mesh} />
      {Object.entries(scraps.pools).map(([name, pool]) => <primitive key={name} object={pool.mesh} />)}
      {bodies.pools.map((pool, i) => <primitive key={i} object={pool.mesh} />)}
    </>
  );
}
