import { type Camera, Frustum, Matrix4, Sphere, Vector3 } from "three";
import { Batch, honey, mint } from "./batch";
import { armor, belt, captive, heart, shells } from "./supplies";
import { hourglass, jaguar, sacrifice, singularity, thorns } from "./relics";

const powers = {
  jaguar: { draw: jaguar, color: 0xff8a1f },
  jade: { draw: thorns, color: 0x2ff0a0 },
  eclipse: { draw: hourglass, color: 0x8a6bff },
  blacksun: { draw: singularity, color: 0xff3b2e },
};
export const looks = {
  health: { draw: heart, color: 0xff0b1b },
  armor: { draw: armor, color: mint },
  shells: { draw: shells, color: honey },
  belt: { draw: belt, color: 0x06ff98 },
  core: { draw: captive, color: 0xad18ff },
  ...powers,
};
const ammo = [looks.shells, looks.belt, looks.core];
type Item = { kind: string; pos: Vector3; bornAt: number; life?: number; id: number };
type Taken = { kind: string; pos: Vector3; id?: number };
export type Goal = { pos: Vector3; color: number; bornAt: number };
type Burst = { pos: Vector3; time: number; color: number; size: number };

function look(item: Taken) {
  if (item.kind === "ammo") return ammo[(item.id ?? 0) % 3];
  return looks[item.kind as keyof typeof looks] ?? looks.shells;
}

export class PickupDisplay {
  batch = new Batch();
  bursts: Burst[] = [];
  frustum = new Frustum();
  projection = new Matrix4();
  bounds = new Sphere();
  ammoColors = new WeakMap<Vector3, number>();

  take(item: Taken, time: number) {
    const color = item.kind === "ammo" ? this.ammoColors.get(item.pos) : undefined;
    this.burst(item.pos, color ?? look(item).color, time);
  }

  burst(pos: Vector3, color: number, time: number, size = 1) {
    if (this.bursts.length === 32) this.bursts.shift();
    this.bursts.push({ pos: pos.clone(), color, time, size });
  }

  reset() { this.bursts.length = 0; }

  draw(items: readonly Item[], time: number, camera: Camera, goal?: Goal) {
    const m = this.batch;
    m.begin();
    camera.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(this.projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    if (goal) {
      const { pos, bornAt, color } = goal;
      const dx = camera.position.x - pos.x, dz = camera.position.z - pos.z;
      const fall = Math.max(0, 1 - (time - bornAt) * 2);
      const tilt = Math.atan2(pos.y + 1.87 - camera.position.y, Math.hypot(dx, dz));
      m.place(pos, Math.atan2(dx, dz) + fall * 3, 1 - .65 * fall, .12 + 3 * fall ** 3, false, 1 + fall, tilt, 1.87);
      m.shadows.add(pos.x, pos.y, pos.z, 1.21);
      sacrifice(m, time, color);
    }
    for (const item of items) {
      const { pos, id, life } = item;
      const d = pos.distanceTo(camera.position);
      this.bounds.center.copy(pos).y += .75;
      this.bounds.radius = 1.85;
      if (d > 85 || !this.frustum.intersectsSphere(this.bounds)) continue;
      const age = Math.max(0, time - item.bornAt);
      const t = time + id * 1.76;
      const left = life === undefined ? Infinity : life - age;
      const small = life !== undefined && !(item.kind in powers);
      if (left <= 0 || (left < 3 && Math.sin(left * 16) < -.34)) continue;
      const fall = Math.max(0, 1 - age * 3.1);
      const rise = (small ? 1.8 * fall * (1 - fall) : .64 * fall * fall) + .025;
      const size = small ? .62 : 1 + Math.min(.18, Math.max(0, d - 14) * .012);
      const scale = size * Math.min(1, .22 + age * 7) * Math.max(.01, Math.min(1, left * 4));
      const power = left < 3 ? 1.4 + .55 * Math.sin(t * 15) : 1;
      const yaw = Math.atan2(camera.position.x - pos.x, camera.position.z - pos.z) + .19 * Math.sin(t * .66) + fall * 2.1;
      m.place(pos, yaw, scale, rise, d > 16, power);
      m.shadows.add(pos.x, pos.y, pos.z, scale * .41);
      const { draw, color } = look(item);
      if (item.kind === "ammo") this.ammoColors.set(pos, color);
      draw(m, t, small);
      for (let i = 0; i < (d > 16 ? 3 : 9); i++) {
        const f = (t * (.39 + .08 * (i % 3)) + i * .372) % 1;
        const angle = i * 2.4 + f * 1.5;
        const r = 3.61 + i % 5;
        const w = .1 + .2 * ((i * .37) % 1);
        m.ember(color, Math.sin(angle) * r, 1 + f * 22, Math.cos(angle) * r, w, 2.6 * Math.sin(f * Math.PI), (i * .29) % 1, 0, w * 2, 0);
      }
    }
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      const f = (time - b.time) * (b.size > 1 ? 1.39 : 2.3);
      if (f > 1 || f < 0) {
        this.bursts.splice(i, 1);
        continue;
      }
      m.place(b.pos, 0, b.size, 0, false, 1);
      for (let j = 0; j < (b.size > 1 ? 140 : 42); j++) {
        const angle = j * 2.39996;
        const r = (1 - (1 - f) ** 4) * (7 + (j % 9) * 2);
        const y = Math.max(.12, 9 + f * (13 + j % 13 * 3 - 49 * f));
        const w = (.16 + j % 5 * .07) * (1 - f * .6);
        const fast = 2.6 * (1 - f) ** 3;
        m.ember(j % 4 ? b.color : 0xff6a1c, r * Math.cos(angle), y, r * Math.sin(angle), w, 3.4 * (1 - f) ** 1.5, (j * .13) % 1,
          fast * Math.cos(angle), 1.3 * (.27 + j % 13 * .06 - 2 * f), fast * Math.sin(angle));
      }
    }
    m.end();
  }
}
