import {
  Color, Matrix4, Object3D, Quaternion, Vector3,
} from "three";
import { Pile } from "./pile";
import { Form } from "./skin";
import { Body, LIVING, readGait, readJoints } from "./body";

export const bone = 0xc7a07b, shade = 0x794b3e, pit = 0x0e0a10, gold = 0x5e4136;
export const muscle = 0x57151b, clot = 0x270c12, raw = 0x9b1421;
export const glass = 0x18121e, slate = 0x30292c, stone = 0x443534, bronze = 0x412224;

export type Pose = "idle" | "move" | "windup" | "attack" | "hit" | "stagger" | "death";
export type Motion = {
  state: Pose;
  time: number;
  velocity: number;
  facing: number;
  hitAge?: number;
  health?: number;
  distance?: number;
  fade?: number;
  phase?: number;
  exposed?: readonly boolean[];
  move?: number;
  probeRow?: number;
  center?: number;
  /** Who this is, when one rig draws several. */
  id?: number;
  /** Seconds, never resetting. With it the body has weight, plants its feet and remembers its wounds. */
  clock?: number;
  /** Where the feet are and where it faces, in the world. Without them it walks on the spot. */
  place?: Vector3;
  yaw?: number;
  airborne?: boolean;
};

export const sides = [-1, 1];
const temp = new Object3D();
const world = new Matrix4();
const tint = new Color();
const amber = new Color(0xb8480f), white = new Color(0xfff9ca), red = new Color(0xff3821);
const viscera = [new Color(clot), new Color(raw), new Color(muscle), new Color(0x390511)];

/** Pale, warm and dull: bone, whatever its exact tone. */
function isBone(color: number) {
  const r = color >> 16, g = color >> 8 & 255, b = color & 255;
  return r >= 0x70 && r >= g && g >= b && (r - b) / r > .05 && (r - b) / r < .56;
}

export function twitch(t: number) {
  return Math.sin(t * 43) * Math.pow(Math.max(0, Math.sin(t * 3.6 + .92 * Math.sin(t * 1.7))), 14);
}

export function joint(parent: Object3D, x: number, y: number, z: number) {
  const part = new Object3D();
  part.position.set(x, y, z);
  parent.add(part);
  return part;
}

export class Sculpture {
  root = new Object3D();
  weakPoint!: Object3D;
  secondPoint?: Object3D;
  vents: { part: Object3D; x: number; y: number; z: number; smoke: boolean; travel: number }[] = [];
  blocks: { part: Object3D; matrix: Matrix4; color: Color; glow: boolean; finish: number; size: number; thick: number; form: Form }[] = [];

  box(part: Object3D, color: number, x: number, y: number, z: number,
      w: number, h: number, d: number, roll = 0, pitch = 0, glow = false) {
    temp.position.set(x, y, z);
    temp.rotation.set(pitch, 0, roll);
    temp.scale.set(w, h, d);
    temp.updateMatrix();
    const size = Math.sqrt(Math.max(w * h, w * d, d * h));
    const thick = w + h + d - Math.max(w, h, d) - Math.min(w, h, d);
    const ivory = isBone(color);
    const finish = ivory ? .63 : color === glass || color === pit ? .18 : color === gold ? .31 : .28;
    this.blocks.push({ part, matrix: temp.matrix.clone(), color: new Color(color), glow, finish, size, thick, form: Form.flesh });
  }

  leak(parent: Object3D, x: number, y: number, z: number, travel: number, smoke = false) {
    for (let i = 0; i < (smoke ? 4 : 2); i++) {
      const part = joint(parent, x, y, z);
      this.vents.push({ part, x, y, z, smoke, travel });
      if (smoke) this.box(part, 0x423334, 0, 0, 0, 1.3, 1.2, 1.6);
      else this.box(part, raw, 0, 0, 0, .32, 1.4, .31);
    }
  }

  exhaust(t: number, distance: number) {
    for (let i = 0; i < this.vents.length; i++) {
      const { part, x, y, z, smoke, travel } = this.vents[i];
      const u = (t * (smoke ? .64 : 1.43) + i * .618) % 1;
      part.visible = distance < 15;
      if (smoke) {
        part.position.set(x + Math.sin(t * 4 + i) * u, y + u * travel, z - 2 * u);
        part.rotation.set(u, t + i, u * 4);
        part.scale.setScalar(.38 + u * 1.22);
        part.userData.dissolve = .63 + .37 * u;
      } else {
        part.position.set(x + .26 * Math.sin(i * 13), y - u * u * travel, z + .42 * u);
        part.scale.set(.78, .52 + u * .82, .78);
      }
    }
  }
}

export type Movement = {
  /** Seconds in the current state. */
  t: number;
  /** Seconds alive, never going back: for what turns or sways without end. */
  life?: number;
  stride: number; run: number; breathe: number;
  load: number; strike: number; flinch: number; stun: number; phase: number;
  exposed?: readonly boolean[]; move?: number;
};
export type Sculpt = (model: Sculpture) => (motion: Movement) => void;

const smooth = (a: number, b: number, x: number) => {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

/** Pieces that fly off one creature when it dies, and that shots knock off it while it lives. */
const MOST_TORN = 14, MOST_CHIPPED = 12;
/** Long bones get knuckles; small ones that end in nothing are teeth, claws and horns, and get a point. */
function shapeBones(model: Sculpture) {
  const bones = model.blocks.filter(b => b.finish === .63 && !b.glow).map(b => {
    const e = b.matrix.elements;
    const sides = [0, 4, 8].map(k => Math.hypot(e[k], e[k + 1], e[k + 2]));
    const long = Math.max(...sides), k = sides.indexOf(long) * 4;
    const [thin, thick] = sides.filter((_, i) => i * 4 !== k).sort((a, b) => a - b);
    const middle = new Vector3(e[12], e[13], e[14]), half = new Vector3(e[k], e[k + 1], e[k + 2]).multiplyScalar(.5);
    return { b, long, thin, thick, ends: [middle.clone().sub(half), middle.clone().add(half)], up: middle.dot(half) >= 0 };
  });
  for (const bone of bones) {
    const { b, long, thin, thick, ends, up } = bone;
    if (long < Math.sqrt(thin * thick) * 1.5 || thick > thin * 2.3) continue;
    const tip = ends[up ? 1 : 0];
    const carriesOn = bones.some(o => o !== bone && o.b.part === b.part && o.ends.some(end => end.distanceTo(tip) < thick * .8));
    b.form = long > 6.5 ? Form.shaft : carriesOn ? Form.flesh : up ? Form.spikeUp : Form.spikeDown;
  }
}
const fell = new Matrix4(), lean = new Quaternion(), axis = new Vector3();

/** Pieces smaller than this go, next to their distance: about 1.5 pixels up close, 7 from 22 m on. */
const SPECK = .002, CRUMB = .0095;
/** Pieces thicker than these, next to their distance, get the full round shape or the middle one: about 24 and 12 pixels. */
const LARGE = .032, FAIR = .016;

/** From here on a creature thinks of a new pose this many times a second at most; it still moves every frame. */
const CALM = 14, POSES = 32;

/** Poses creatures of one kind, one after another, into a pile that other kinds can share. */
export function createRig(sculpt: Sculpt, scale: number, charge: number, pile = new Pile(), manner = LIVING) {
  const model = new Sculpture();
  const animate = sculpt(model);
  shapeBones(model);
  const weakPoint = new Vector3();
  const secondPoint = new Vector3();
  model.root.scale.setScalar(scale);
  const joints: Object3D[] = [];
  const vents = new Set(model.vents.map(v => v.part));
  model.root.traverse(part => { if (part !== model.root && !vents.has(part)) joints.push(part); });
  const shared = readGait(model, joints, animate, scale, manner);
  // What can come off: a few pieces spread over the body, whatever the number of parts.
  const order = model.blocks.map((_, i) => i).filter(i => !model.blocks[i].glow && !vents.has(model.blocks[i].part))
    .sort((a, b) => a * .618 % 1 - b * .618 % 1);
  const torn = new Set(order.filter(i => model.blocks[i].size > 1 && model.blocks[i].size < 7).slice(0, MOST_TORN));
  const chipped = new Map(order.filter(i => model.blocks[i].size < 3.2).slice(0, MOST_CHIPPED)
    .map((i, n) => [i, .12 + .8 * n / MOST_CHIPPED]));
  const parts: Object3D[] = [];
  model.root.traverse(part => void parts.push(part));
  const owner = model.blocks.map(b => parts.indexOf(b.part));
  const placed = parts.map(() => new Matrix4());
  /** Per part: -1 hidden, else how much of it has dissolved. */
  const shown = new Float32Array(parts.length);
  const wound = new Vector3();
  const rest = readJoints(joints);
  const bodies = new Map<number, Body>();
  const bodyOf = (id: number) => {
    let body = bodies.get(id);
    if (!body) bodies.set(id, body = new Body(model, joints, shared, scale, id, rest, manner));
    return body;
  };

  function append(input: Motion, placement?: Matrix4) {
    const { state, time } = input;
    const body = input.clock === undefined ? null : bodyOf(input.id ?? 0);
    const hitAge = state === "hit" ? time : input.hitAge ?? Infinity;
    const far = input.distance ?? 0;
    const { raise, blow, nerves } = manner;
    const release = smooth(0, .07 * blow, time);
    // Most of the wind-up shows in its first part; the rest is strain.
    const load = state === "windup" ? .84 * smooth(0, charge * raise, time) + .26 * smooth(charge * (raise - .04), charge * .95, time)
      : state === "attack" ? 1.1 * (1 - release) : 0;
    const strike = state === "attack" ? release * (1 - smooth(.1 * blow, .41 * blow, time)) : 0;
    const flinch = 1 - smooth(.025, .27, hitAge);
    const burst = state === "death" ? time : 0;
    const stun = state === "stagger" ? smooth(0, .1, time) : state === "death" ? smooth(0, .09, time) : 0;
    if (burst >= 1) return;
    const beat = body && far > CALM && !burst && hitAge > .4 && !body.hits.length
      ? Math.floor(input.clock! * POSES + (input.id ?? 0) * .5) : -1;
    const held = body && beat >= 0 && body.beat === beat ? body.held : null;
    if (held) body!.seen = true;
    else {
      model.root.rotation.y = input.facing;
      const pose: Movement = {
        t: time, stride: time * (6 + Math.min(12, Math.abs(input.velocity))),
        run: state === "move" ? Math.min(1, Math.abs(input.velocity) * .45) : 0,
        breathe: .77 * Math.sin(time * 3.1) + .18 * Math.sin(time * 6.2) + .4 * twitch(time) * nerves,
        load, strike, flinch: body ? flinch * .45 : flinch, stun,
        phase: input.phase ?? 1, exposed: input.exposed, move: input.move,
      };
      if (body) body.begin(input, pose);
      animate(pose);
      model.exhaust(pose.life ?? time, far);
      if (body) body.settle(input, pose, 1 - (shared.height < 1 ? smooth(13, 18, far) : smooth(25, 32, far)));
      else model.root.updateMatrixWorld();
      weakPoint.setFromMatrixPosition(model.weakPoint.matrixWorld);
      if (model.secondPoint) secondPoint.setFromMatrixPosition(model.secondPoint.matrixWorld);
      parts.forEach((part, i) => void (shown[i] = part.visible ? part.userData.dissolve ?? 0 : -1));
      if (body) {
        body.beat = beat;
        if (beat >= 0) body.hold(parts, shown);
      }
    }
    if (held) shown.set(body!.shown);
    const pulse = state === "stagger" ? stun * (.5 + Math.sin(time * 9) * .5) : 0;
    const flash = state === "death" ? 0 : 1 - smooth(0, .09, hitAge);
    // No more than what its sculpt allows for, in its own units: thin bones are all a skeleton has.
    const cut = Math.min(far * (SPECK + (CRUMB - SPECK) * smooth(8, 22, far)),
      scale * (1.9 * smooth(6, 20, far) + 1.15 * smooth(25, 36, far)));
    const stretch = 1 + (.77 * smooth(15, 35, far) + .8 * load) * smooth(12, 17, far);
    const lost = 1 - (input.health ?? 1);
    const struck = body && hitAge < .3 ? body.struck : null;
    // A dying body goes over the way the last shot pushed it.
    if (burst) {
      const fall = body?.fall ?? axis.set(0, 0, -1);
      const u = Math.min(1, burst / .3);
      lean.setFromAxisAngle(axis.set(fall.z, 0, -fall.x), 1.32 * u * u);
      fell.makeRotationFromQuaternion(lean);
      const slide = .9 * (1 - (1 - Math.min(1, burst * 2.4)) ** 2);
      fell.setPosition(fall.x * slide, 0, fall.z * slide);
    }
    // Alive, every piece goes from its joint to the world in one step.
    const direct = !burst;
    if (direct) for (let i = 0; i < parts.length; i++) {
      if (held) placed[i].fromArray(held, i * 16);
      else placed[i].copy(parts[i].matrixWorld);
      if (placement) placed[i].premultiply(placement);
    }
    if (struck) {
      wound.copy(struck);
      if (placement) wound.applyMatrix4(placement);
    }
    for (let i = 0; i < model.blocks.length; i++) {
      const b = model.blocks[i];
      const width = b.size * scale;
      // Bone is pale and shows from further away.
      const least = b.glow ? 0 : cut * (b.finish === .63 ? .74 : 1);
      const dissolved = shown[owner[i]];
      if (dissolved < 0 || width <= least * .75) continue;
      const threshold = chipped.get(i) ?? 1;
      const broken = lost > threshold;
      if (!burst && broken && (hitAge >= .38 || lost - threshold > .3)) continue;
      const chip = broken && hitAge < .38;
      world.multiplyMatrices(direct && !chip ? placed[owner[i]] : b.part.matrixWorld, b.matrix);
      // It shrinks away before it is gone, so nothing pops.
      const k = b.glow ? (width < .25 ? stretch : 1) : Math.min(1, (width / least - .75) * 4);
      if (k !== 1) {
        const v = world.elements;
        for (let j = 0; j < 11; j++) v[j] *= k;
      }
      // Death: the body topples limb by limb, and a few pieces tear loose.
      const loose = burst > 0 && torn.has(i);
      if (burst && !loose) {
        world.premultiply(fell);
        const v = world.elements;
        const drop = Math.max(0, burst - .1 - (i % 6) * .025);
        const fallen = Math.max(.04 + width * .2 + (i % 5) * .02, v[13] - 9 * drop * drop);
        const spread = 1 + .12 * smooth(.2, .5, burst);
        const slump = v[13] > 0 ? fallen / v[13] : 1;
        v[12] *= spread;
        v[14] *= spread;
        // Flattens as it lands.
        const flat = 1 - .4 * smooth(.2, .6, burst) * (1 - Math.min(1, slump));
        v[1] *= flat; v[5] *= flat; v[9] *= flat;
        v[13] = fallen;
      } else if (loose || chip) {
        // It keeps its own shape and tumbles away from the body, mostly the way the shot was going.
        const age = burst || hitAge * 2.6;
        const angle = i * 2.39996;
        const v = world.elements;
        const x = v[12], y = v[13], z = v[14];
        const reach = (1 - (1 - age) ** 3) * (.35 + i % 7 * .19) * (burst ? 1 : .5);
        const along = body ? body.fall : axis.set(0, 0, 0);
        const spin = Math.min(age, .5) * (7 + i % 5 * 2);
        temp.position.set(0, 0, 0);
        temp.rotation.set(spin * (i % 2 ? 1 : -1), spin * .4, spin * .7);
        temp.scale.setScalar(1);
        temp.updateMatrix();
        v[12] = v[13] = v[14] = 0;
        world.premultiply(temp.matrix);
        v[12] = x + reach * (Math.sin(angle) * .7 + along.x);
        v[13] = Math.max(.03 + width * .15, y + age * (1.6 + i % 4 * .8 - age * 13));
        v[14] = z + reach * (Math.cos(angle) * .7 + along.z);
      }
      if (placement && (burst || chip)) world.premultiply(placement);
      let sore = struck ? .06 : .25;
      if (struck) {
        const v = world.elements;
        const d = (v[12] - wound.x) ** 2 + (v[13] - wound.y) ** 2 + (v[14] - wound.z) ** 2;
        sore += .7 * Math.exp(-d / (.05 + .006 * shared.height * shared.height));
      }
      tint.copy(b.color);
      if (b.glow) tint.lerp(white, Math.min(1, load) * .05).multiplyScalar(.89 + load * 2 + strike);
      if (burst) {
        // The fire inside goes out first; what is left is meat and ash.
        if (b.glow) tint.multiplyScalar(Math.max(.02, 1 - burst * 4.5));
        else if (loose) tint.lerp(viscera[i % 4], b.finish === .63 ? .2 : .6).multiplyScalar(.8);
        else tint.lerp(viscera[3], (b.finish === .63 ? .15 : .45) * smooth(0, .3, burst)).multiplyScalar(1 - .6 * smooth(.1, .7, burst));
      }
      if (pulse) tint.lerp(b.glow ? white : amber, pulse * (b.glow ? .5 : .11)).multiplyScalar(1 + pulse * (b.glow ? 1.6 : .35));
      if (flinch > 0 && !burst) tint.lerp(red, flinch * sore * .7);
      if (flash) tint.lerp(white, flash * sore * .6);
      const row = (input.probeRow ?? 0) + (world.elements[13] > (input.center ?? 0) ? 1 : 0);
      const fade = Math.max(smooth(.72, 1, burst), dissolved, (input.fade ?? 0) * (b.glow ? .32 : 1));
      const gore = Math.min(1, (body ? body.gore[i] : 0) + lost * .22 + (burst ? .3 : 0));
      // x: which piece (keeps its own grain), its shape and its finish. y: light it gives off, or blood when negative.
      const thick = b.thick * scale;
      pile.put(thick > LARGE * far ? 0 : thick > FAIR * far ? 1 : 2, world, tint, (i + 1) * 4 + b.form + b.finish, b.glow ? (burst < .2 ? 1.42 : .12) : -gore, row, fade);
    }
  }
  /** Still there, though out of sight: it keeps its wounds. */
  function keep(id: number) {
    const body = bodies.get(id);
    if (!body) return;
    body.seen = true;
    body.hits.length = 0;
  }
  /** Once a frame, after all of them: forgets the ones neither drawn nor kept. */
  function prune() {
    for (const [id, body] of bodies) if (!body.seen) bodies.delete(id); else body.seen = false;
  }
  /** The only one in its pile. */
  function update(input: Motion) {
    pile.begin();
    append(input);
    pile.end();
    prune();
  }
  /** A hit at `point` going along `dir`, both in the world: throws the part it lands on and leaves it bloody. */
  function strike(id: number, point: Vector3, dir: Vector3, power: number) {
    bodies.get(id)?.hits.push({ point: point.clone(), dir: dir.clone(), power });
  }
  return { pile, weakPoint, secondPoint, append, keep, prune, update, strike };
}
