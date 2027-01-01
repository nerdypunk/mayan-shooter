// Loose meat and bones: light pieces that fly, bounce, roll and come to rest. Cheaper than real bodies.
import { Matrix4, Quaternion, Vector3 } from "three";
import { raycast } from "../../core/physics";
import { clock } from "../../core/system";
import { BONE, CHAR, fleshMaterial, longBone, lump, MEAT, rib } from "./flesh";
import { light, lightRow } from "./light";
import { Pool, type Holder } from "./pool";
import type { Stains } from "./stains";

const GRAVITY = 18;
const UP = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
const dir = new Vector3(), at = new Vector3(), axis = new Vector3(), turn = new Quaternion(), matrix = new Matrix4();

export type ScrapShape = "lump" | "bone" | "rib";

interface Scrap extends Holder {
  pool: Pool;
  slot: number;
  pos: Vector3;
  vel: Vector3;
  spin: Vector3;
  q: Quaternion;
  scale: Vector3;
  /** From its middle to its side: how high it rests. */
  thick: number;
  made: number;
  row: number;
  touched: number;
  still: number;
  born: number;
}

export class Scraps {
  private material = fleshMaterial();
  readonly pools = {
    lump: new Pool(lump(), this.material, 640, { look: 4 }),
    bone: new Pool(longBone(), this.material, 140, { look: 4 }),
    rib: new Pool(rib(), this.material, 90, { look: 4 }),
  };
  private moving = new Set<Scrap>();

  constructor(private stains: Stains) {}

  /** A piece fixed to something else (a stump, a broken bone sticking out): the caller moves it and frees it. */
  attach(shape: ScrapShape, holder: Holder, made: number, row: number, blood: number) {
    const pool = this.pools[shape];
    const slot = pool.take(holder);
    this.look(pool, slot, row, made, blood);
    return { pool, slot };
  }
  private look(pool: Pool, slot: number, row: number, made: number, blood: number) {
    const a = pool.mesh.geometry.getAttribute("look") as typeof pool.mesh.instanceMatrix;
    a.setXYZW(slot, row, made, Math.random(), blood);
    pool.touch(a, slot);
  }

  /** `size` = its length in metres. */
  throw(shape: ScrapShape, from: Vector3, vel: Vector3, size: number, made: number = shape === "lump" ? MEAT : BONE, blood = 0.7) {
    const pool = this.pools[shape];
    const s: Scrap = {
      pool,
      slot: -1,
      pos: from.clone(),
      vel: vel.clone(),
      spin: new Vector3().randomDirection().multiplyScalar(4 + Math.random() * 14),
      q: new Quaternion().random(),
      scale: new Vector3(size * (0.8 + Math.random() * 0.5), size * (0.7 + Math.random() * 0.5), size),
      thick: size * (shape === "lump" ? 0.24 : 0.05),
      made,
      row: lightRow(),
      touched: 0,
      still: 0,
      born: clock.time,
      evict: () => {
        pool.free(s.slot);
        this.moving.delete(s);
      },
    };
    s.slot = pool.take(s);
    this.look(pool, s.slot, s.row, made, blood);
    light(s.row, s.pos);
    this.moving.add(s);
  }

  step(dt: number) {
    for (const s of this.moving) {
      s.vel.y -= GRAVITY * dt;
      const speed = s.vel.length();
      const reach = speed * dt + s.thick;
      const hit = speed > 0.01 && raycast(s.pos, dir.copy(s.vel).divideScalar(speed), reach);
      const bony = s.made === BONE;
      if (hit) {
        const n = hit.normal;
        const into = s.vel.dot(n);
        s.pos.copy(hit.point).addScaledVector(n, s.thick);
        // Bone clatters, meat slaps down and slides a little.
        const bounce = bony ? 0.38 + Math.random() * 0.15 : 0.1;
        s.vel.addScaledVector(n, -into * (1 + (into < -0.8 ? bounce : 0)));
        s.vel.multiplyScalar(bony ? 0.72 : 0.45);
        s.spin.multiplyScalar(bony ? 0.6 : 0.3);
        if (bony && into < -1) s.spin.add(axis.randomDirection().multiplyScalar(-into * 1.6));
        if (s.touched++ === 0 && s.made === MEAT && s.scale.z > 0.09)
          this.stains.add("splat", hit.point, n, s.scale.z * (1.3 + Math.random()), { toward: s.vel });
        if (n.y > 0.6 && s.vel.length() < 0.7) s.still++;
      } else s.pos.addScaledVector(s.vel, dt);
      const rate = s.spin.length();
      if (rate > 0.01) s.q.premultiply(turn.setFromAxisAngle(axis.copy(s.spin).divideScalar(rate), rate * dt));
      if (s.touched) {
        // It can't rest on its end: the long side goes down to the ground.
        axis.copy(Z).applyQuaternion(s.q);
        const level = at.copy(axis).setY(axis.y * 0.8).normalize();
        s.q.premultiply(turn.setFromUnitVectors(axis, level));
      }
      if (s.still > 9 || clock.time - s.born > 6 || s.pos.y < -25) {
        light(s.row, at.copy(s.pos).addScaledVector(UP, 0.2), true);
        this.draw(s, 0);
        this.moving.delete(s);
      }
    }
  }

  private draw(s: Scrap, back: number) {
    at.copy(s.pos).addScaledVector(s.vel, -back);
    s.pool.mesh.setMatrixAt(s.slot, matrix.compose(at, s.q, s.scale));
    s.pool.touch(s.pool.mesh.instanceMatrix, s.slot);
  }
  begin() {
    for (const p of Object.values(this.pools)) p.begin();
  }
  frame(back: number) {
    for (const s of this.moving) this.draw(s, back);
  }
  get count() {
    return this.moving.size;
  }
  clear() {
    for (const p of Object.values(this.pools)) p.clear();
    this.moving.clear();
  }
}
export { BONE, CHAR, MEAT };
