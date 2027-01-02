// What makes a creature move like something alive, on top of whatever pose its sculpt asks for: joints with
// weight, feet that stay where they step, and parts that are thrown by the shot that hits them.
import { Matrix4, Object3D, Quaternion, Vector3 } from "three";
import type { Motion, Movement, Sculpture } from "./rig";

/** How a kind carries itself. What isn't given is like the living: quick, loose and restless. */
export interface Manner {
  /** Times as long a step for the same speed, so fewer of them. */
  reach: number;
  /** 0..1: how much its flesh jumps and trembles by itself. */
  nerves: number;
  /** Times as long for its joints to come to rest, and how little they swing past (1 = not at all). */
  heavy: number;
  damping: number;
  /** Share of the wind-up it spends raising the blow; the rest is holding it. */
  raise: number;
  /** Times as long for the blow itself. */
  blow: number;
}
export const LIVING: Manner = { reach: 1, nerves: 1, heavy: 1, damping: .44, raise: .34, blow: 1 };

interface Foot {
  /** The joint the sole belongs to, and the joints between it and the body, lowest first. */
  owner: number;
  chain: number[];
  sole: Vector3;
  /** Where it rests in the creature's space, in metres. */
  home: Vector3;
  reach: number;
  /** Where in the stride it touches down. */
  offset: number;
}

/** Read once per sculpt: what is a foot, when each one steps, and how heavy each part is. */
export interface Anatomy {
  feet: Foot[];
  /** How much `stride` the sculpt takes for one full cycle of its legs. */
  period: number;
  trunk: number;
  head: number;
  height: number;
  /** Radians per second at which each joint swings back. */
  pace: Float32Array;
  damping: Float32Array;
  mass: Float32Array;
  centre: Vector3[];
  girth: Float32Array;
}

const m = new Matrix4();
const p = new Vector3(), q = new Vector3(), r = new Vector3(), goal = new Vector3();
const level = new Quaternion(), turn = new Quaternion(), basis = new Quaternion(), UP = new Vector3(0, 1, 0);
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const frac = (x: number) => x - Math.floor(x);
const still = { t: 0, stride: 0, run: 0, breathe: 0, load: 0, strike: 0, flinch: 0, stun: 0, phase: 1 };

export function readGait(model: Sculpture, joints: Object3D[], animate: (m: Movement) => void, scale: number, manner = LIVING): Anatomy {
  const count = joints.length;
  const index = new Map(joints.map((part, i) => [part, i]));
  const up = joints.map(part => index.get(part.parent!) ?? -1);
  const mass = new Float32Array(count), girth = new Float32Array(count), weight = new Float32Array(count);
  const centre = joints.map(() => new Vector3());
  const low = joints.map(() => ({ y: Infinity, points: [] as Vector3[] }));
  model.root.rotation.y = 0;
  animate(still);
  model.root.updateMatrixWorld();
  let height = 0;
  for (const b of model.blocks) {
    const i = index.get(b.part);
    if (i === undefined) continue;
    const area = (b.size * scale) ** 2;
    for (let j = i; j >= 0; j = up[j]) mass[j] += area;
    p.setFromMatrixPosition(b.matrix);
    centre[i].addScaledVector(p, area);
    weight[i] += area;
    const e = m.multiplyMatrices(b.part.matrixWorld, b.matrix).elements;
    const half = (Math.abs(e[1]) + Math.abs(e[5]) + Math.abs(e[9])) / 2;
    height = Math.max(height, e[13] + half);
    low[i].points.push(new Vector3(e[12], e[13] - half, e[14]));
    low[i].y = Math.min(low[i].y, e[13] - half);
  }
  joints.forEach((_, i) => {
    if (weight[i]) centre[i].divideScalar(weight[i]);
    girth[i] = Math.sqrt(weight[i]) * .3;
  });
  const trunk = joints.reduce((best, part, i) => part.parent === model.root && mass[i] > mass[best] ? i : best, up.indexOf(-1));
  const held = index.get(model.weakPoint?.parent as Object3D) ?? trunk;
  const head = held === trunk ? -1 : held;

  // A foot is a part near the ground that swings back and forth when the sculpt walks.
  const near = Math.min(...low.map(l => l.y)) + height * .13;
  const soles = joints.flatMap((part, i) => {
    if (low[i].y > near || i === trunk) return [];
    const flat = low[i].points.filter(v => v.y < low[i].y + height * .04);
    const sole = flat.reduce((sum, v) => sum.add(v), new Vector3()).divideScalar(flat.length).setY(low[i].y);
    return [{ owner: i, home: sole.clone(), sole: part.worldToLocal(sole), track: [] as number[] }];
  });
  const STEP = .22, SAMPLES = 210;
  if (soles.length) for (let n = 0; n < SAMPLES; n++) {
    animate({ ...still, run: 1, stride: n * STEP });
    model.root.updateMatrixWorld();
    for (const s of soles) s.track.push(p.copy(s.sole).applyMatrix4(joints[s.owner].matrixWorld).z);
  }
  // A shin that nearly touches the ground isn't the foot below it.
  const above = new Set<number>();
  for (const s of soles) for (let j = up[s.owner]; j >= 0; j = up[j]) above.add(j);
  const swinging = soles.filter(s => !above.has(s.owner) && Math.max(...s.track) - Math.min(...s.track) > height * .035);
  const wave = (track: number[], period: number) => {
    const mean = track.reduce((a, b) => a + b, 0) / track.length;
    let a = 0, b = 0;
    track.forEach((z, n) => {
      const angle = n * STEP / period * Math.PI * 2;
      a += (z - mean) * Math.cos(angle);
      b += (z - mean) * Math.sin(angle);
    });
    return [a, b];
  };
  let period = 2 * Math.PI, strongest = 0;
  for (let c = 2.5; c < 24; c *= 1.025) {
    const power = swinging.reduce((sum, s) => sum + Math.hypot(...wave(s.track, c)), 0);
    if (power > strongest) { strongest = power; period = c; }
  }
  const under = joints.map(() => 0);
  for (const s of swinging) for (let j = s.owner; j >= 0; j = up[j]) under[j]++;
  const legs = swinging.filter(s => under[s.owner] === 1).map((s): Foot => {
    const chain: number[] = [];
    for (let j = s.owner; j >= 0 && under[j] === 1 && j !== trunk; j = up[j]) chain.push(j);
    const [a, b] = wave(s.track, period);
    return { owner: s.owner, chain, sole: s.sole, home: s.home.setY(0), reach: 0, offset: frac(Math.atan2(b, a) / (2 * Math.PI)) };
  });
  animate(still);
  model.root.updateMatrixWorld();
  for (const leg of legs) leg.reach = p.setFromMatrixPosition(joints[leg.chain.at(-1)!].matrixWorld).distanceTo(leg.home);
  // Coils, hems and tails drag on the ground too, but nothing stands on them.
  const long = legs.filter(leg => leg.reach > height * .2);
  const feet = long.length > 1 ? long : [];
  const pace = mass.map(k => 2 * Math.PI * (3.1 + 7 / (1 + .32 * k)) / manner.heavy);
  const damping = mass.map((_, i) => i === trunk ? Math.max(.6, manner.damping) : manner.damping);
  return { feet, period, trunk, head, height, pace, damping, mass, centre, girth };
}

/** Rotation and position of every joint, six numbers each. */
export function readJoints(joints: Object3D[], out: Float32Array = new Float32Array(joints.length * 6)): Float32Array {
  joints.forEach(({ rotation: a, position: b }, i) => {
    const k = i * 6;
    out[k] = a.x; out[k + 1] = a.y; out[k + 2] = a.z;
    out[k + 3] = b.x; out[k + 4] = b.y; out[k + 5] = b.z;
  });
  return out;
}

/** One creature's memory between frames. */
export class Body {
  seen = false;
  gore: Float32Array;
  hits: { point: Vector3; dir: Vector3; power: number }[] = [];
  /** Where the last shot landed, in the creature's space. */
  struck = new Vector3(0, -99, 0);
  /** Flat, where the last shot pushed it: it falls that way. */
  fall = new Vector3(0, 0, 1);
  /** Its last pose, for the frames it goes without a new one (see `append`), and when that was. */
  held = new Float32Array(0);
  shown = new Float32Array(0);
  beat = -1;
  private clock = -1;
  private dt = 0;
  private t: number;
  private stride: number;
  private run = 0;
  private effort = 0;
  private yaw = 0;
  private spin = 0;
  private place = new Vector3();
  private speed = new Vector3();
  private pull = new Vector3();
  private twitchAt = 0;
  private breath = 0;
  private duty = .6;
  private half = .2;
  private cadence = 0;
  private haste = 0;
  private fresh = true;
  /** Sideways shift over the foot that carries the weight. */
  private sway = 0;
  /** Per joint: rotation and position asked for, where they are, how fast they go. */
  private want: Float32Array;
  private have: Float32Array;
  private rate: Float32Array;
  private lift: Float32Array;
  private steps: { at: Vector3; from: Vector3; u: number; time: number; beat: number; grip: number }[];

  constructor(private model: Sculpture, private joints: Object3D[], private anatomy: Anatomy, private scale: number, private id: number, rest: Float32Array, private manner = LIVING) {
    this.gore = new Float32Array(model.blocks.length);
    this.t = frac(id * .618) * 20;
    this.stride = frac(id * .381) * anatomy.period;
    this.want = rest.slice();
    this.have = rest.slice();
    this.rate = new Float32Array(rest.length);
    this.lift = new Float32Array(rest.length);
    this.steps = anatomy.feet.map(() => ({ at: new Vector3(), from: new Vector3(), u: 1, time: .2, beat: 0, grip: 1 }));
  }

  hold(parts: Object3D[], shown: Float32Array) {
    if (!this.held.length) this.held = new Float32Array(parts.length * 16);
    parts.forEach((part, i) => part.matrixWorld.toArray(this.held, i * 16));
    if (this.shown.length) this.shown.set(shown); else this.shown = shown.slice();
  }

  private write(from: Float32Array) {
    this.joints.forEach((part, i) => {
      const k = i * 6;
      part.rotation.set(from[k], from[k + 1], from[k + 2]);
      part.position.set(from[k + 3], from[k + 4], from[k + 5]);
    });
  }

  /** World to the creature's space and back. */
  private local(v: Vector3) { return v.sub(this.place).applyAxisAngle(UP, -this.yaw); }
  private global(v: Vector3) { return v.applyAxisAngle(UP, this.yaw).add(this.place); }

  /** Before the sculpt poses itself: how far it has walked, how hard it breathes. */
  begin(input: Motion, pose: Movement) {
    this.seen = true;
    // The sculpt finds its joints as it left them, not where their weight took them.
    this.write(this.want);
    const first = this.clock < 0;
    const away = input.clock! - this.clock > .25;
    if (away) this.fresh = true;
    const dt = this.dt = first ? 0 : clamp(input.clock! - this.clock, 0, .1);
    this.clock = input.clock!;
    const { feet, period, height } = this.anatomy;
    const yaw = input.yaw ?? 0;
    p.copy(this.place);
    if (input.place) this.place.copy(input.place);
    else this.place.addScaledVector(q.set(Math.sin(input.facing), 0, Math.cos(input.facing)), pose.run * input.velocity * dt);
    // Nobody was looking for a while: it picks up from where it is now.
    const jumped = first || away || p.distanceTo(this.place) > 3;
    if (jumped) {
      this.speed.set(0, 0, 0);
      this.pull.set(0, 0, 0);
      this.yaw = yaw;
      this.steps.forEach((s, i) => {
        this.global(s.at.copy(feet[i].home).applyAxisAngle(UP, input.facing));
        s.u = 1;
        s.beat = Math.floor(this.stride / period - feet[i].offset);
      });
    } else if (dt > 0) {
      const ease = 1 - Math.exp(-dt * 14);
      q.copy(this.place).sub(p).divideScalar(dt).sub(this.speed);
      this.speed.addScaledVector(q, ease);
      this.pull.addScaledVector(q.multiplyScalar(14).clampLength(0, 30).sub(this.pull), 1 - Math.exp(-dt * 7));
      const turned = Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)) / dt;
      this.spin += (clamp(turned, -9, 9) - this.spin) * (1 - Math.exp(-dt * 11));
      this.yaw = yaw;
    }
    const flat = Math.hypot(this.speed.x, this.speed.z);
    this.run += (pose.run - this.run) * (1 - Math.exp(-dt * 12));
    const hurt = pose.stun;
    this.effort += (Math.max(this.run, hurt, pose.load) - this.effort) * (1 - Math.exp(-dt * .9));
    const rate = (1 + .9 * this.effort) / (.75 + .2 * height);
    pose.life = this.t += dt * (hurt ? 1.3 : 1);
    this.breath += dt * rate * 2.6;
    const inhale = Math.sin(this.breath + .5 * Math.sin(this.breath));
    pose.run = this.run;
    pose.breathe = inhale * (.9 + .9 * this.effort) + .3 * Math.sin(this.t * 23) * hurt * this.manner.nerves;

    if (!feet.length) {
      this.stride += dt * (2.5 + Math.min(12, flat) * 1.6);
      pose.stride = this.stride;
      return;
    }
    const leg = feet.reduce((sum, f) => sum + f.reach, 0) / feet.length;
    const wide = feet.reduce((sum, f) => sum + Math.hypot(f.home.x, f.home.z), 0) / feet.length;
    const haste = Math.min(1, flat / (2.1 * Math.sqrt(9.8 * leg)));
    const { reach } = this.manner;
    const duty = this.duty = (.66 - .24 * haste) / Math.sqrt(reach);
    const half = this.half = leg * (.24 + .3 * haste) * Math.sqrt(reach);
    const cadence = this.cadence = (flat + Math.abs(this.spin) * wide * .8) * duty / (2 * half);
    this.haste = haste;
    this.stride += dt * cadence * period;
    pose.stride = this.stride;
  }
  /** After the sculpt has posed itself: gives the joints weight, then puts the feet on the ground. */
  settle(input: Motion, pose: Movement, detail: number) {
    const { joints, anatomy, want, have, rate, lift, dt } = this;
    const { trunk, head, pace, damping, mass, height } = anatomy;
    readJoints(joints, want);
    if (detail <= 0) {
      have.set(want);
      rate.fill(0);
      this.model.root.updateMatrixWorld();
      this.takeHits(input);
      this.fresh = true;
      return;
    }
    const c = Math.cos(input.facing + this.yaw), s = Math.sin(input.facing + this.yaw);
    const ahead = this.speed.x * s + this.speed.z * c, aside = this.speed.x * c - this.speed.z * s;
    const push = this.pull.x * s + this.pull.z * c, shove = this.pull.x * c - this.pull.z * s;
    const { t } = this;
    const { load, strike, stun, run } = pose;
    const light = 1 / (1 + mass[trunk] * .012);
    const unit = height / this.scale;
    const strain = Math.max(0, load - .75) * 3 * this.manner.nerves;
    const drift = Math.sin(t * .83) + .6 * Math.sin(t * 1.9 + 1);
    const add = (i: number, k: number, by: number) => { lift[i * 6 + k] += by; };
    lift.fill(0);
    // Leans into speed, braking and turns; rears back before a blow and falls into it.
    add(trunk, 0, light * clamp(ahead * .03 + push * .016, -.3, .36) - .13 * load + .17 * strike
      + stun * (.2 + .09 * Math.sin(t * 2.3)) + strain * .02 * Math.sin(t * 61));
    add(trunk, 2, light * clamp(-this.spin * Math.min(6, Math.abs(ahead)) * .03 - aside * .025 - shove * .012, -.34, .34)
      + .022 * drift * (1 - run) + stun * (.13 * Math.sin(t * 1.7) + .08) + strain * .02 * Math.sin(t * 53 + 1));
    add(trunk, 1, clamp(this.spin * .05, -.25, .25) + .3 * stun * Math.sin(t * 1.3) * .5);
    add(trunk, 3, unit * (.012 * drift * (1 - run) + this.sway));
    add(trunk, 4, -unit * (.035 * load + .045 * stun + .018 * Math.abs(run) * this.haste));
    add(trunk, 5, unit * (-.05 * load + .05 * strike));
    if (head >= 0) {
      // The head gets there first, and stays level while the body rolls under it.
      add(head, 1, clamp(this.spin * .13, -.5, .5) + .1 * Math.sin(t * .61 + 2) * (1 - run));
      add(head, 0, -light * clamp(ahead * .018, -.12, .2) + .3 * stun + .1 * stun * Math.sin(t * 3.1));
      add(head, 2, -.5 * lift[trunk * 6 + 2] + .2 * stun * Math.sin(t * 1.9 + .6));
    }
    if (input.state === "idle" || input.state === "move" || stun) if (this.manner.nerves) this.shudder(stun);

    const snap = this.fresh;
    for (let i = 0; i < joints.length; i++) {
      const w = pace[i], z = damping[i], wd = w * Math.sqrt(1 - z * z);
      const fade = Math.exp(-z * w * dt), co = Math.cos(wd * dt), si = Math.sin(wd * dt);
      for (let k = i * 6, n = 0; n < 6; n++, k++) {
        const target = want[k] + lift[k];
        let off = have[k] - target;
        const limit = n < 3 ? 1 : unit * .2;
        if (snap || Math.abs(off) > limit * 2.2) { have[k] = target; rate[k] = 0; continue; }
        off = clamp(off, -limit, limit);
        const b = (rate[k] + z * w * off) / wd;
        have[k] = target + fade * (off * co + b * si);
        rate[k] = fade * (rate[k] * co - (w * w * off + z * w * rate[k]) / wd * si);
      }
    }
    this.fresh = false;
    this.write(have);
    this.model.root.updateMatrixWorld();
    this.takeHits(input);
    if (anatomy.feet.length && input.state !== "death") this.walk(input, pose, detail);
  }

  /** Flesh that won't keep still: now and then a muscle jumps. */
  private shudder(stun: number) {
    this.twitchAt -= this.dt;
    if (this.twitchAt > 0) return;
    const roll = frac(Math.sin(this.clock * 91.7 + this.id * 13.1) * 43758.5);
    this.twitchAt = .25 + roll * (stun ? .5 : 1.9);
    const i = Math.floor(frac(roll * 57.3) * this.joints.length);
    if (i === this.anatomy.trunk) return;
    const force = this.anatomy.pace[i] * (.05 + .1 * frac(roll * 311)) * this.manner.nerves;
    for (let n = 0; n < 3; n++) this.rate[i * 6 + n] += force * (frac(roll * (17 + n * 40)) - .5) * 2;
  }

  private takeHits(input: Motion) {
    const { joints, anatomy, rate, model } = this;
    for (const hit of this.hits) {
      const at = this.struck.copy(hit.point);
      const dir = q.copy(hit.dir);
      if (input.place) { this.local(at); dir.applyAxisAngle(UP, -this.yaw); }
      if (dir.x || dir.z) this.fall.set(dir.x, 0, dir.z).normalize();
      const size = .1 + .09 * anatomy.height + .08 * hit.power;
      let nearest = anatomy.trunk, least = Infinity;
      joints.forEach((part, i) => {
        if (!anatomy.girth[i]) return;
        const d = p.copy(anatomy.centre[i]).applyMatrix4(part.matrixWorld).distanceTo(at) - anatomy.girth[i];
        if (d < least) { least = d; nearest = i; }
      });
      model.blocks.forEach((b, i) => {
        p.setFromMatrixPosition(b.matrix).applyMatrix4(b.part.matrixWorld);
        this.gore[i] = Math.min(1, this.gore[i] + .5 * hit.power * Math.exp(-p.distanceToSquared(at) / (size * size)));
      });
      let share = hit.power;
      for (let part = joints[nearest]; part !== model.root && share > .1; part = part.parent!, share *= .55) {
        const i = joints.indexOf(part);
        const heavy = 1 / (1 + anatomy.mass[i] * .05);
        // The push turns the part around its joint, by the lever between the two.
        p.setFromMatrixPosition(part.matrixWorld);
        r.copy(at).sub(p);
        const arm = Math.max(.12, r.length());
        r.divideScalar(arm).cross(dir);
        part.parent!.getWorldQuaternion(basis).invert();
        r.applyQuaternion(basis).multiplyScalar(anatomy.pace[i] * 1.35 * share * heavy);
        p.copy(dir).applyQuaternion(basis).multiplyScalar(anatomy.pace[i] * anatomy.height / this.scale * .05 * share * heavy);
        const k = i * 6, top = anatomy.pace[i] * 1.3;
        rate[k] = clamp(rate[k] + r.x, -top, top);
        rate[k + 1] = clamp(rate[k + 1] + r.y, -top, top);
        rate[k + 2] = clamp(rate[k + 2] + r.z, -top, top);
        rate[k + 3] += p.x; rate[k + 4] += p.y * .5; rate[k + 5] += p.z;
      }
    }
    this.hits.length = 0;
  }

  private walk(input: Motion, pose: Movement, detail: number) {
    const { joints, anatomy, steps, dt, duty, half, cadence } = this;
    const acting = pose.load > 0 || pose.strike > 0;
    const { trunk, feet, height } = anatomy;
    const unit = height / this.scale;
    let side = 0, held = 0;
    feet.forEach((foot, i) => {
      const step = steps[i];
      const beat = Math.floor(this.stride / anatomy.period - foot.offset - duty);
      // Where it will be needed: under the hip halfway through the step to come.
      const ahead = duty / Math.max(.4, cadence) / 2;
      const rest = this.global(goal.copy(foot.home).applyAxisAngle(UP, input.facing));
      const stray = Math.hypot(step.at.x - rest.x, step.at.z - rest.z);
      const late = stray > half * 1.35 + .05 && steps.every(o => o === step || o.u >= .6 || feet.length > 3);
      // A fist it walks on comes off the ground to hit.
      const raised = acting && p.copy(foot.sole).applyMatrix4(joints[foot.owner].matrixWorld).y > height * (step.grip > .5 ? .09 : .04);
      step.grip += ((input.airborne || raised ? 0 : 1) - step.grip) * (1 - Math.exp(-dt * 18));
      if (input.airborne || raised) {
        step.at.copy(rest);
        step.u = 1;
      } else if (step.u >= 1 && (beat > step.beat && stray > half * .2 || late || stray > foot.reach * 1.6)) {
        step.u = 0;
        step.from.copy(step.at);
        step.time = clamp((1 - duty) / Math.max(.1, cadence), .11 * this.manner.reach, .34 * this.manner.reach);
      }
      step.beat = beat;
      if (step.u < 1) {
        step.u = Math.min(1, step.u + dt / step.time);
        p.copy(this.speed).multiplyScalar(ahead).clampLength(0, half * 1.15);
        rest.add(p.applyAxisAngle(UP, this.spin * ahead * .5));
        const e = step.u * step.u * (3 - 2 * step.u);
        step.at.lerpVectors(step.from, rest, e);
        if (step.u >= 1) {
          // The whole body takes the weight of the step.
          const k = trunk * 6, thud = Math.min(1, .25 + this.haste);
          this.rate[k + 4] -= unit * .016 * anatomy.pace[trunk] * thud;
          this.rate[k + 2] += foot.home.x / height * .5 * anatomy.pace[trunk] * .07 * thud;
        }
      } else {
        side += foot.home.x;
        held++;
      }
      goal.copy(step.at);
      if (step.u < 1) goal.y += foot.reach * (.13 + .16 * this.haste) * Math.sin(Math.PI * step.u ** .8);
      this.local(goal);
      goal.y = clamp(goal.y, -.35 * foot.reach, .7 * foot.reach);
      this.plant(foot, goal, step.grip * detail);
    });
    const lean = held ? clamp(side / held / height, -.3, .3) * .22 : 0;
    this.sway += (lean - this.sway) * (1 - Math.exp(-dt * 9));
  }

  /** Turns the joints of a leg until its sole is on `target`; what is missing comes from the hip. */
  private plant(foot: Foot, target: Vector3, grip: number) {
    if (grip < .01) return;
    const { joints } = this;
    const ankle = joints[foot.owner];
    // With a knee to bend, the leg carries the ankle and the foot keeps the angle the sculpt gave it.
    const bends = foot.chain.length > 2;
    p.copy(foot.sole).applyMatrix4(ankle.matrixWorld);
    const end = target.lerpVectors(p, target, grip);
    if (bends) {
      end.sub(p).add(r.setFromMatrixPosition(ankle.matrixWorld));
      ankle.getWorldQuaternion(level);
    }
    const tip = (out: Vector3) => bends ? out.setFromMatrixPosition(ankle.matrixWorld) : out.copy(foot.sole).applyMatrix4(ankle.matrixWorld);
    for (let round = foot.chain.length > 1 ? 4 : 1; round > 0; round--) for (const j of foot.chain) {
      const part = joints[j];
      if (bends && part === ankle) continue;
      r.setFromMatrixPosition(part.matrixWorld);
      tip(p).sub(r);
      q.copy(end).sub(r);
      if (p.lengthSq() < 1e-5 || q.lengthSq() < 1e-5) continue;
      turn.setFromUnitVectors(p.normalize(), q.normalize());
      part.parent!.getWorldQuaternion(basis);
      part.quaternion.premultiply(basis).premultiply(turn).premultiply(basis.invert());
      part.updateMatrixWorld();
    }
    if (bends) {
      ankle.parent!.getWorldQuaternion(basis);
      ankle.quaternion.copy(level).premultiply(basis.invert());
    }
    const hip = joints[foot.chain.at(-1)!];
    q.copy(end).sub(tip(p)).clampLength(0, foot.reach * .45);
    hip.parent!.getWorldQuaternion(basis).invert();
    hip.position.add(q.applyQuaternion(basis).divideScalar(this.scale));
    hip.updateMatrixWorld();
  }
}
