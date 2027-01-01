// What is left of a body. The last pose it was drawn in is cut into parts (whatever lies together), each one
// gets a real physics body, and the joints between them hold or tear depending on what killed it.
import { InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, Vector3, type BufferGeometry } from "three";
import type { ImpulseJoint, RigidBody, World } from "@dimforge/rapier3d-compat";
import { interactionGroups } from "@react-three/rapier";
import { clock, phys } from "../../core/system";
import { groundY, raycast } from "../../core/physics";
import { worldSkin } from "../../creatures/worldSkin";
import { light, lightRow, lightRows } from "./light";
import { Pool, type Holder } from "./pool";
import { BONE, CHAR, MEAT, type Scraps } from "./scraps";
import type { Spray } from "./spray";
import type { Stains } from "./stains";

/** Seen by no shot, no ray and nobody's feet: group 5 is the player's, which all of those leave out. */
const GROUPS = interactionGroups([5], [0, 1, 2, 12]);
const MAX_BLOCKS = 3200;
/** Blocks of one body that are worth keeping: the biggest. */
const PER_BODY = 190;
const MAX_LIVE = 110;
/** Seconds on the ground before it sinks away. */
const STAY = 50;

export interface Death {
  kind: string;
  /** Weapon id or any other cause. */
  cause: string;
  /** Where the blow was going, and from how far the player gave it. */
  dir: Vector3;
  distance: number;
  /** Where it was hit lately, in the world. */
  hits: Vector3[];
  /** Centre of the explosion that did it. */
  blast: Vector3 | null;
  vel: Vector3;
}

/** Nothing but bones: they come apart at every joint and there is hardly any blood. */
export const DRY = new Set(["guerrero", "sacerdote"]);

interface Stump {
  pool: Pool;
  slot: number;
  local: Matrix4;
}
interface Part extends Holder {
  pool: Pool;
  corpse: Corpse;
  body: RigidBody | null;
  from: number;
  count: number;
  /** Blocks relative to the middle of the part. */
  locals: Matrix4[];
  pos: Vector3;
  q: Quaternion;
  row: number;
  size: number;
  stumps: Stump[];
  /** Blood it still has to lose while it flies. */
  bleeds: number;
  landed: boolean;
  dead: boolean;
}
interface Corpse {
  parts: Part[];
  joints: ImpulseJoint[];
  born: number;
  still: number;
  settledAt: number;
  sunk: number;
  dry: boolean;
  burnt: boolean;
  volume: number;
}

const skin = worldSkin.clone();
skin.onBeforeCompile = (shader, renderer) => {
  worldSkin.onBeforeCompile(shader, renderer);
  shader.uniforms.probes = { value: lightRows };
  // Rows of the living share their number with something else; these don't, and there are more of them.
  shader.fragmentShader = shader.fragmentShader.replace("(vFinish.z + .5) % 256", "(vFinish.z + .5)");
};

const one = new Vector3(1, 1, 1);
const matrix = new Matrix4(), place = new Matrix4(), v = new Vector3(), w = new Vector3(), tempQ = new Quaternion();
const middle = (m: Matrix4, out: Vector3) => out.setFromMatrixPosition(m);

export class Bodies {
  /** One per shape of block the creatures are made of; in practice, one. */
  readonly pools: Pool[] = [];
  private byShape = new Map<number, Pool>();
  private corpses: Corpse[] = [];
  private world: World | null = null;
  onPool: (pool: Pool) => void = () => {};

  constructor(private stains: Stains, private spray: Spray, private scraps: Scraps) {}

  private poolFor(source: BufferGeometry) {
    const key = source.getAttribute("position").count;
    let pool = this.byShape.get(key);
    if (pool) return pool;
    const g = source.clone();
    const extra: Record<string, number> = {};
    for (const [name, a] of Object.entries(source.attributes)) if (a instanceof InstancedBufferAttribute) extra[name] = a.itemSize;
    pool = new Pool(g, skin, MAX_BLOCKS, extra);
    pool.mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(MAX_BLOCKS * 3), 3);
    this.byShape.set(key, pool);
    this.pools.push(pool);
    this.onPool(pool);
    return pool;
  }

  /** Makes room ahead of time, so the first death doesn't stutter. */
  warm(shape: BufferGeometry) {
    this.poolFor(shape);
  }

  get live() {
    let n = 0;
    for (const c of this.corpses) if (c.settledAt < 0) n += c.parts.length;
    return n;
  }

  /** `mesh` holds the body as it was last drawn, and `placement` puts it in the world. */
  tear(mesh: InstancedMesh, placement: Matrix4, height: number, death: Death) {
    const pool = this.poolFor(mesh.geometry);
    this.world = phys.world;
    const scale = Math.min(2.4, Math.max(0.35, height / 2));
    const { cause, dir, hits, blast } = death;
    const dry = DRY.has(death.kind);
    const close = cause === "jaguar" && death.distance < 7.5;
    const burst = cause === "eclipse" || cause === "explosion";

    // The blocks, biggest first.
    let blocks: { i: number; m: Matrix4; at: Vector3; size: number; volume: number }[] = [];
    for (let i = 0; i < mesh.count; i++) {
      const m = new Matrix4();
      mesh.getMatrixAt(i, m);
      m.premultiply(placement);
      const e = m.elements;
      const s = [Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10])].sort((a, b) => a - b);
      if (s[2] < 0.004) continue;
      blocks.push({ i, m, at: middle(m, new Vector3()), size: (s[1] + s[2]) / 2, volume: s[0] * s[1] * s[2] });
    }
    if (!blocks.length) return;
    blocks.sort((a, b) => b.volume - a.volume).splice(PER_BODY);
    const heart = new Vector3();
    let total = 0;
    for (const b of blocks) heart.addScaledVector(b.at, b.volume), (total += b.volume);
    heart.divideScalar(total);

    // Where the bullets went in, the small pieces are gone: meat and splinters fly off instead.
    const bitten: Vector3[] = [];
    if (!burst && hits.length) {
      const reach = (close ? 0.34 : 0.24) * scale;
      const big = total * 0.03;
      blocks = blocks.filter((b) => {
        if (b.volume > big || !hits.some((h) => h.distanceTo(b.at) < reach)) return true;
        bitten.push(b.at);
        return false;
      });
    }

    const busy = this.live;
    // A big one breaks into more pieces, not into bigger ones.
    const wanted = Math.round((dry ? 20 : burst ? 9 : close ? 10 : 8) * Math.min(1.7, Math.max(1, scale * 1.1)));
    const k = Math.min(blocks.length, busy > MAX_LIVE ? 2 : busy > MAX_LIVE / 2 ? Math.ceil(wanted / 2) : wanted);
    let groups = cluster(blocks, heart, k);
    const links = tree(groups);

    // The launcher leaves almost nothing: what was nearest to the blast is gone, the rest is charred.
    const gone = new Set<number>();
    if (burst) {
      const order = groups.map((_, i) => i).sort((a, b) => bulk(groups[b]) - bulk(groups[a]) + Math.random() * total * 0.1);
      if (!dry) groups = groups.map((g) => g.filter((_, i) => i % 5 < 3));
      for (const i of order.slice(0, Math.max(0, groups.length - (dry ? 7 : 3)))) gone.add(i);
    }

    const corpse: Corpse = { parts: [], joints: [], born: clock.time, still: 0, settledAt: -1, sunk: 0, dry, burnt: burst, volume: total };
    const made = new Map<number, Part>();
    const finish = mesh.geometry.getAttribute("finish") as InstancedBufferAttribute | undefined;
    groups.forEach((group, g) => {
      if (gone.has(g)) return;
      made.set(g, this.part(corpse, pool, mesh, finish, group, burst));
    });
    groups = groups.filter((_, i) => !gone.has(i));

    // Which joints hold.
    const hold = dry ? 0.12 : burst ? 0 : close ? 0.16 : cause === "jaguar" ? 0.72 : cause === "serpiente" ? 0.84 : cause === "finisher" ? 0.7 : 0.9;
    const waist = [...links].sort((a, b) => a.at.distanceTo(heart) - b.at.distanceTo(heart))[0];
    for (const link of links) {
      const a = made.get(link.a), b = made.get(link.b);
      // Shot through: a joint that took bullets gives way first. The finisher tears it in two.
      const shot = hits.filter((h) => h.distanceTo(link.at) < 0.3 * scale).length;
      const holds = a && b && !(cause === "finisher" && link === waist) && Math.random() < hold - (cause === "serpiente" ? shot * 0.22 : 0);
      if (holds) {
        const data = phys.rapier.JointData.spherical(w.copy(link.at).sub(a.pos), v.copy(link.at).sub(b.pos));
        const joint = phys.world.createImpulseJoint(data, a.body!, b.body!, true);
        joint.setContactsEnabled(false);
        corpse.joints.push(joint);
      } else if (!dry)
        for (const p of [a, b]) if (p) this.stump(p, link.at, scale, burst);
    }

    // Raw flesh over what was inside: no part shows a clean block.
    if (!dry) for (const p of corpse.parts) this.flay(p, scale, burst);

    // Bites: wet holes where the rounds went in.
    if (!dry)
      for (const at of bitten.slice(0, 7)) {
        const p = corpse.parts.reduce((a, b) => (a.pos.distanceToSquared(at) < b.pos.distanceToSquared(at) ? a : b));
        const meat = this.scraps.attach("lump", p, MEAT, p.row, 1);
        const size = (0.16 + Math.random() * 0.16) * scale;
        p.stumps.push({ ...meat, local: new Matrix4().compose(at.clone().sub(p.pos), new Quaternion().random(), new Vector3(size, size, size)) });
      }

    // The push.
    const push = burst ? 9 : close ? 5.6 : cause === "jaguar" ? 4.2 : cause === "finisher" ? 5 : cause === "serpiente" ? 2.3 : 1.2;
    const loose = burst ? 6 : close ? 5 : dry ? 2.6 : cause === "finisher" ? 2.4 : 0.8;
    const weight = Math.min(1, 1.5 / scale);
    for (const p of corpse.parts) {
      const away = v.copy(p.pos).sub(blast ?? (close && hits.length ? hits[hits.length - 1] : heart));
      const near = Math.max(0.35, 1 - away.length() / (2.2 * scale));
      away.addScaledVector(w.randomDirection(), 0.25 * scale).normalize();
      const vel = new Vector3().copy(death.vel).multiplyScalar(0.5);
      if (burst) vel.addScaledVector(away, push * (0.6 + Math.random() * 0.6) * weight).setY(Math.abs(vel.y) * 0.7 + 3.5 + Math.random() * 3);
      else {
        // Hit high, it goes over backwards.
        const high = 0.55 + (0.9 * Math.max(0, p.pos.y - heart.y + 0.5 * scale)) / scale;
        // Some of it goes far, some drops where it stood.
        vel.addScaledVector(dir, push * weight * (close ? 0.15 + near * 1.1 * Math.random() : Math.min(1.4, high)));
        vel.addScaledVector(away, loose * weight * (0.4 + Math.random() * 0.9));
        vel.y += close ? 1.2 + Math.random() * 2.4 : dry ? Math.random() * 1.8 : cause === "jaguar" ? 1.3 : 0.3;
      }
      p.body!.setLinvel(vel, true);
      const spin = burst || close || dry ? 9 : 1.6;
      p.body!.setAngvel(w.randomDirection().multiplyScalar(spin * Math.random() * weight), true);
    }
    this.corpses.push(corpse);

    this.bleed(death, heart, scale, { dry, close, burst, bitten });
  }

  private part(corpse: Corpse, pool: Pool, mesh: InstancedMesh, finish: InstancedBufferAttribute | undefined, group: Block[], burnt: boolean) {
    const pos = new Vector3(), low = new Vector3(Infinity, Infinity, Infinity), top = low.clone().negate();
    let sum = 0;
    for (const b of group) pos.addScaledVector(b.at, b.volume), (sum += b.volume);
    pos.divideScalar(sum);
    for (const b of group) {
      const r = Math.min(b.size, Math.cbrt(b.volume)) * 0.42;
      low.min(v.copy(b.at).subScalar(r));
      top.max(v.copy(b.at).addScalar(r));
    }
    const row = lightRow();
    light(row, pos);
    const part: Part = {
      pool, corpse, body: null, from: 0, count: group.length, locals: [], pos, q: new Quaternion(), row, size: Math.cbrt(sum), stumps: [],
      bleeds: corpse.dry ? 0 : burnt ? 3 : 9, landed: false, dead: false,
      evict: () => this.drop(part),
    };
    part.from = pool.take(part, group.length);
    place.makeTranslation(-pos.x, -pos.y, -pos.z);
    const color = pool.mesh.instanceColor!;
    group.forEach((b, j) => {
      const at = part.from + j;
      part.locals.push(new Matrix4().multiplyMatrices(place, b.m));
      for (const [name, a] of Object.entries(mesh.geometry.attributes)) {
        if (!(a instanceof InstancedBufferAttribute)) continue;
        const to = pool.mesh.geometry.getAttribute(name) as InstancedBufferAttribute;
        for (let c = 0; c < a.itemSize; c++) to.array[at * a.itemSize + c] = a.array[b.i * a.itemSize + c];
        pool.touch(to, at);
      }
      // The fire inside goes out with it.
      let lit = false;
      if (finish) {
        const to = pool.mesh.geometry.getAttribute("finish") as InstancedBufferAttribute;
        lit = finish.getY(b.i) > 0.9;
        // Negative is blood soaked into it.
        to.setXYZW(at, to.getX(at), lit ? 0.1 : corpse.dry ? Math.min(-0.15, to.getY(at)) : burnt ? -0.2 : -0.25 - Math.random() * 0.4, row, 0);
      }
      const tint = burnt ? 0.16 : lit ? 0.07 : 0.8;
      const src = mesh.instanceColor!;
      color.setXYZ(at, src.getX(b.i) * tint, src.getY(b.i) * tint, src.getZ(b.i) * tint);
    });
    pool.touch(color, part.from, group.length);

    const { rapier, world } = phys;
    const half = top.sub(low).multiplyScalar(0.5);
    const centre = low.add(half).sub(pos);
    const floor = Math.max(0.03, part.size * 0.16);
    part.body = world.createRigidBody(
      rapier.RigidBodyDesc.dynamic().setTranslation(pos.x, pos.y, pos.z).setGravityScale(1.7).setLinearDamping(0.12).setAngularDamping(corpse.dry ? 0.5 : 1.6),
    );
    world.createCollider(
      rapier.ColliderDesc.cuboid(Math.max(floor, half.x), Math.max(floor, half.y), Math.max(floor, half.z))
        .setTranslation(centre.x, centre.y, centre.z)
        .setDensity(1)
        .setFriction(corpse.dry ? 0.55 : 0.95)
        .setRestitution(corpse.dry ? 0.42 : 0.06)
        .setCollisionGroups(GROUPS),
      part.body,
    );
    corpse.parts.push(part);
    this.write(part);
    return part;
  }

  /** The thick blocks of a part shrink into lumps of meat around them: what is left is flesh, not blocks. */
  private flay(p: Part, scale: number, burnt: boolean) {
    for (let j = 0, n = 0; j < p.count && n < 4; j++) {
      const at = new Vector3(), q = new Quaternion(), size = new Vector3();
      p.locals[j].decompose(at, q, size);
      if (Math.min(size.x, size.y, size.z) < 0.1 * scale && n > 0) continue;
      n++;
      p.locals[j].scale(v.set(0.66, 0.66, 0.66));
      // The lump is longest along z: lay that on the longest side of the block.
      if (size.x > size.y && size.x > size.z) q.multiply(tempQ.setFromAxisAngle(v.set(0, 1, 0), Math.PI / 2)), size.set(size.z, size.y, size.x);
      else if (size.y > size.z) q.multiply(tempQ.setFromAxisAngle(v.set(1, 0, 0), Math.PI / 2)), size.set(size.x, size.z, size.y);
      const thick = 0.12 * scale;
      const most = 0.34 * scale;
      size.set(Math.min(most, Math.max(thick, size.x)), Math.min(most, Math.max(thick, size.y)), Math.min(most * 2, size.z));
      const meat = this.scraps.attach("lump", p, burnt ? CHAR : MEAT, p.row, 1);
      p.stumps.push({ ...meat, local: new Matrix4().compose(at, q, size.multiply(v.set(1.5, 1.7, 0.88))) });
    }
  }

  /** Torn end: a ragged lump of meat with the broken bone sticking out. */
  private stump(p: Part, where: Vector3, scale: number, burnt: boolean) {
    const out = v.copy(where).sub(p.pos);
    const from = out.length();
    if (from < 0.01) return;
    out.divideScalar(from);
    tempQ.setFromUnitVectors(w.set(0, 0, 1), out);
    const at = out.clone().multiplyScalar(Math.min(from, 0.5 * scale));
    const size = Math.min(0.42 * scale, Math.max(0.13, p.size * 0.75));
    const meat = this.scraps.attach("lump", p, burnt ? CHAR : MEAT, p.row, 1);
    p.stumps.push({ ...meat, local: new Matrix4().compose(at, tempQ, new Vector3(size * 1.15, size * 1.1, size * 0.85)) });
    if (Math.random() < 0.6) {
      const bone = this.scraps.attach("bone", p, burnt ? CHAR : BONE, p.row, 0.75);
      const thick = size * 1.35;
      p.stumps.push({ ...bone, local: new Matrix4().compose(at.clone().addScaledVector(out, size * 0.24), tempQ, new Vector3(thick, thick, size * 1.3)) });
    }
  }

  private bleed(d: Death, heart: Vector3, scale: number, o: { dry: boolean; close: boolean; burst: boolean; bitten: Vector3[] }) {
    const { stains, spray, scraps } = this;
    const at = d.hits.length && !o.burst ? d.hits[d.hits.length - 1] : heart;
    const fling = (from: Vector3, speed: number, spread: number) => {
      const out = new Vector3().randomDirection().multiplyScalar(spread);
      if (o.burst) out.add(w.copy(from).sub(d.blast ?? heart).normalize()).setY(Math.abs(out.y) + 0.5);
      else out.add(d.dir).setY(out.y + 0.35);
      return out.normalize().multiplyScalar(speed * (0.12 + Math.random() ** 1.5));
    };
    const around = () => new Vector3().randomDirection().multiplyScalar(0.3 * scale).add(heart);

    if (o.dry) {
      // Bones: long ones and ribs on top of its own, splinters, and the old dark stuff that held them.
      const n = o.close || o.burst ? 14 : 9;
      for (let i = 0; i < n; i++) {
        scraps.throw("rib", around(), fling(heart, o.close || o.burst ? 6 : 3.2, 0.9), (0.24 + Math.random() * 0.14) * scale, o.burst ? CHAR : BONE, 0.25);
        if (i % 2) scraps.throw("bone", around(), fling(heart, o.close || o.burst ? 7 : 3.5, 0.9), (0.2 + Math.random() * 0.22) * scale, o.burst ? CHAR : BONE, 0.25);
      }
      for (const b of o.bitten.slice(0, 6)) scraps.throw("bone", b, fling(b, 6, 0.7), 0.12 * scale, BONE, 0.2);
      spray.burst(at, d.dir, 0.7, 10, 4, 0.016, 3, 0.2);
      return;
    }

    const meat = o.burst ? 14 : o.close ? 12 : d.cause === "serpiente" ? 4 : 5;
    const speed = o.burst ? 11 : o.close ? 9.5 : 4.5;
    for (let i = 0; i < meat; i++)
      scraps.throw("lump", around(), fling(heart, speed, o.burst ? 0.8 : 0.5), (0.07 + 0.19 * Math.random() ** 2) * scale, o.burst && i % 2 ? CHAR : MEAT);
    for (const b of o.bitten.slice(0, 7)) scraps.throw("lump", b, fling(b, 4.5, 0.7), (0.08 + Math.random() * 0.08) * scale);
    if (o.close || o.burst || d.cause === "finisher")
      for (let i = 0; i < (o.close ? 5 : 3); i++) {
        scraps.throw("rib", around(), fling(heart, speed * 0.7, 0.6), (0.26 + Math.random() * 0.12) * scale, o.burst ? CHAR : BONE, 0.8);
        if (i % 2 === 0) scraps.throw("bone", around(), fling(heart, speed * 0.7, 0.6), (0.24 + Math.random() * 0.16) * scale, o.burst ? CHAR : BONE, 0.8);
      }

    const wide = Math.min(1.5, scale);
    if (o.burst) spray.burst(heart, null, 1, 46, 11, 0.032 * wide, 12, 0.5 * wide);
    else if (o.close) {
      spray.burst(at, d.dir, 0.42, 48, 13, 0.034 * wide, 11, 0.55 * wide);
      spray.burst(at, null, 1, 18, 5, 0.026 * wide, 3, 0.3 * wide);
    } else {
      spray.burst(at, d.dir, 0.5, 22, 7, 0.026 * wide, 5, 0.34 * wide);
      spray.burst(at, null, 1, 10, 3.2, 0.022 * wide, 2, 0.26 * wide);
    }
    // What goes straight through it onto whatever stands behind.
    if (!o.burst) {
      const behind = raycast(at, d.dir, o.close ? 5.6 : 3.5);
      if (behind && Math.abs(behind.normal.y) < 0.5) stains.add("drip", behind.point, behind.normal, (o.close ? 1.15 : 0.6) * wide, { spread: 7, long: 1.35 });
      else if (behind) stains.add("spray", behind.point, behind.normal, 0.7 * wide, { toward: d.dir, long: 1.9 });
    }
    const floor = groundY(heart.x, heart.z, heart.y);
    if (floor !== null && heart.y - floor < 3 * scale) {
      v.set(heart.x, floor, heart.z);
      const up = new Vector3(0, 1, 0);
      if (o.burst) {
        stains.add("splat", v, up, 1.7 * wide, { burnt: 0.75, spread: 0.2 });
        for (let i = 0; i < 3; i++) {
          const a = Math.random() * 6.28;
          stains.add("spray", v.clone(), up, 0.75 * wide, { toward: w.set(Math.cos(a), 0, Math.sin(a)).clone(), long: 2.1, burnt: 0.35 });
        }
      } else {
        stains.add("splat", v, up, (o.close ? 1.25 : 0.7) * wide, { spread: 0.25 });
        if (o.close) stains.add("spray", v.addScaledVector(d.dir, 0.4), up, 0.85 * wide, { toward: d.dir, long: 2.3 });
      }
    }
  }

  /** Just after the physics step. */
  step(dt: number) {
    for (let i = this.corpses.length - 1; i >= 0; i--) {
      const c = this.corpses[i];
      if (!c.parts.length) {
        this.corpses.splice(i, 1);
        continue;
      }
      const age = clock.time - c.born;
      if (c.settledAt >= 0) {
        // Long after, the ground takes it.
        if (clock.time - c.settledAt > STAY) {
          c.sunk += dt * 0.12;
          for (const p of c.parts) (p.pos.y -= dt * 0.12), this.write(p);
          if (c.sunk > 0.8) for (const p of [...c.parts]) this.drop(p);
        }
        continue;
      }
      let fastest = 0;
      for (const p of [...c.parts]) {
        const b = p.body!;
        const vel = b.linvel(), turn = b.angvel();
        const speed = Math.hypot(vel.x, vel.y, vel.z);
        fastest = Math.max(fastest, speed + 0.2 * Math.hypot(turn.x, turn.y, turn.z));
        p.pos.copy(b.translation() as Vector3);
        p.q.copy(b.rotation() as Quaternion);
        if (p.pos.y < -20) {
          this.drop(p);
          continue;
        }
        if (p.bleeds > 0 && speed > 3 && Math.random() < 0.3) {
          p.bleeds--;
          this.spray.burst(p.pos, null, 1, 2, 1.6, 0.02 + p.size * 0.03, p.bleeds % 3 ? 0 : 1, 0.1 + p.size * 0.3);
        }
        if (!p.landed && age > 0.12 && Math.abs(vel.y) < 1.2) {
          const under = raycast(p.pos, v.set(0, -1, 0), 0.5 + p.size);
          if (under) {
            p.landed = true;
            if (!c.dry && !c.burnt) this.stains.add("splat", under.point, under.normal, 0.2 + p.size * 0.75, { toward: w.set(vel.x, 0, vel.z) });
          }
        }
      }
      c.still = fastest < 0.35 ? c.still + dt : 0;
      if (c.still > 0.35 || age > 7) this.settle(c);
    }
  }

  private settle(c: Corpse) {
    c.settledAt = clock.time;
    this.release(c);
    let pools = 0;
    for (const p of [...c.parts].sort((a, b) => b.size - a.size)) {
      light(p.row, v.copy(p.pos).setY(p.pos.y + 0.25), true);
      this.write(p);
      // It bleeds out where the big pieces ended up.
      if (c.dry || c.burnt || pools >= 2) continue;
      const under = raycast(p.pos, w.set(0, -1, 0), 1.2 + p.size);
      if (!under || under.normal.y < 0.75) continue;
      const size = Math.min(1.7, 0.42 + Math.cbrt(c.volume) * (pools ? 0.55 : 1.15));
      this.stains.add("pool", under.point, under.normal, size, { spread: 9 });
      pools++;
    }
  }

  private release(c: Corpse) {
    if (this.world && this.world === phys.world) for (const p of c.parts) if (p.body) this.world.removeRigidBody(p.body);
    for (const p of c.parts) p.body = null;
    c.joints.length = 0;
  }

  private drop(p: Part) {
    if (p.dead) return;
    p.dead = true;
    for (const s of p.stumps) s.pool.free(s.slot);
    p.pool.free(p.from, p.count);
    if (p.body && this.world === phys.world) this.world?.removeRigidBody(p.body);
    p.body = null;
    p.corpse.parts.splice(p.corpse.parts.indexOf(p), 1);
  }

  private write(p: Part, back = 0) {
    const { pool } = p;
    if (back && p.body) {
      const vel = p.body.linvel(), turn = p.body.angvel();
      v.set(p.pos.x - vel.x * back, p.pos.y - vel.y * back, p.pos.z - vel.z * back);
      const rate = Math.hypot(turn.x, turn.y, turn.z);
      tempQ.copy(p.q);
      if (rate > 0.01) tempQ.premultiply(new Quaternion().setFromAxisAngle(w.set(turn.x, turn.y, turn.z).divideScalar(rate), -rate * back));
      place.compose(v, tempQ, one);
    } else place.compose(p.pos, p.q, one);
    p.locals.forEach((local, j) => pool.mesh.setMatrixAt(p.from + j, matrix.multiplyMatrices(place, local)));
    pool.touch(pool.mesh.instanceMatrix, p.from, p.count);
    for (const s of p.stumps) {
      s.pool.mesh.setMatrixAt(s.slot, matrix.multiplyMatrices(place, s.local));
      s.pool.touch(s.pool.mesh.instanceMatrix, s.slot);
    }
  }

  begin() {
    for (const p of this.pools) p.begin();
  }
  private turn = 0;
  frame(back: number) {
    this.turn++;
    let n = 0;
    for (const c of this.corpses)
      if (c.settledAt < 0)
        for (const p of c.parts) {
          this.write(p, back);
          if ((this.turn + n++) % 4 === 0) light(p.row, p.pos);
        }
  }
  clear() {
    for (const c of this.corpses) for (const p of [...c.parts]) this.drop(p);
    this.corpses.length = 0;
    for (const p of this.pools) p.clear();
  }
}

interface Block {
  i: number;
  m: Matrix4;
  at: Vector3;
  size: number;
  volume: number;
}

const bulk = (g: Block[]) => g.reduce((sum, b) => sum + b.volume, 0);

/** Blocks that lie together, in `k` groups. */
function cluster(blocks: Block[], heart: Vector3, k: number) {
  const seeds = [heart.clone()];
  const far = blocks.map((b) => b.at.distanceTo(heart));
  while (seeds.length < k) {
    // The farthest from every seed so far, but not a stray splinter.
    let best = 0;
    blocks.forEach((b, i) => {
      if (far[i] * b.size ** 0.5 > far[best] * blocks[best].size ** 0.5) best = i;
    });
    const s = blocks[best].at.clone();
    seeds.push(s);
    blocks.forEach((b, i) => (far[i] = Math.min(far[i], b.at.distanceTo(s))));
  }
  let groups: Block[][] = [];
  for (let round = 0; round < 4; round++) {
    groups = seeds.map(() => []);
    for (const b of blocks) {
      let best = 0, d = Infinity;
      seeds.forEach((s, j) => {
        const q = s.distanceToSquared(b.at);
        if (q < d) (d = q), (best = j);
      });
      groups[best].push(b);
    }
    groups.forEach((g, j) => {
      if (!g.length) return;
      seeds[j].set(0, 0, 0);
      let sum = 0;
      for (const b of g) seeds[j].addScaledVector(b.at, b.volume), (sum += b.volume);
      seeds[j].divideScalar(sum);
    });
  }
  return groups.filter((g) => g.length);
}

/** The joints: every group hangs from the nearest one already in the body, at the place where they touch. */
function tree(groups: Block[][]) {
  const links: { a: number; b: number; at: Vector3 }[] = [];
  const inside = [0], out = groups.map((_, i) => i).slice(1);
  const gap = (a: Block[], b: Block[]) => {
    let best = Infinity;
    const at = new Vector3();
    for (const p of a) for (const q of b) {
      const d = p.at.distanceTo(q.at) - (p.size + q.size) * 0.3;
      if (d < best) (best = d), at.addVectors(p.at, q.at).multiplyScalar(0.5);
    }
    return { d: best, at };
  };
  const near = groups.map((g, i) => (i ? { a: 0, ...gap(groups[0], g) } : null));
  while (out.length) {
    out.sort((x, y) => near[y]!.d - near[x]!.d);
    const b = out.pop()!;
    links.push({ a: near[b]!.a, b, at: near[b]!.at });
    inside.push(b);
    for (const o of out) {
      const g = gap(groups[b], groups[o]);
      if (g.d < near[o]!.d) near[o] = { a: b, ...g };
    }
  }
  return links;
}
