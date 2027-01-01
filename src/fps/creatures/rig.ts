import {
  BoxGeometry, Color, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Matrix4,
  Object3D, Sphere, Vector3,
} from "three";
import { skin } from "./skin";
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
};

export const sides = [-1, 1];
const temp = new Object3D();
const world = new Matrix4();
const tint = new Color();
const amber = new Color(0xff9b15), white = new Color(0xfff9ca), red = new Color(0xff3821);
const viscera = [new Color(clot), new Color(raw), new Color(muscle), new Color(0x390511)];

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
  blocks: { part: Object3D; matrix: Matrix4; color: Color; glow: boolean; finish: number; size: number }[] = [];

  box(part: Object3D, color: number, x: number, y: number, z: number,
      w: number, h: number, d: number, roll = 0, pitch = 0, glow = false) {
    temp.position.set(x, y, z);
    temp.rotation.set(pitch, 0, roll);
    temp.scale.set(w, h, d);
    temp.updateMatrix();
    const size = Math.sqrt(Math.max(w * h, w * d, d * h));
    const finish = color === bone || color === shade ? .63 : color === glass || color === pit ? .18 : color === gold ? .31 : .28;
    this.blocks.push({ part, matrix: temp.matrix.clone(), color: new Color(color), glow, finish, size });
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
  t: number; stride: number; run: number; breathe: number;
  load: number; strike: number; flinch: number; stun: number; phase: number;
  exposed?: readonly boolean[]; move?: number;
};
export type Sculpt = (model: Sculpture) => (motion: Movement) => void;

function batch(count: number) {
  const cube = new BoxGeometry();
  const finish = new InstancedBufferAttribute(new Float32Array(count * 4), 4);
  cube.setAttribute("finish", finish.setUsage(DynamicDrawUsage));
  const mesh = new InstancedMesh(cube, skin, count);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.setColorAt(0, white);
  mesh.instanceColor!.setUsage(DynamicDrawUsage);
  return { mesh, finish };
}

const smooth = (a: number, b: number, x: number) => {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

export function createRig(sculpt: Sculpt, scale: number, charge: number, capacity = 1) {
  const model = new Sculpture();
  const animate = sculpt(model);
  const { mesh, finish } = batch(model.blocks.length * capacity);
  mesh.boundingSphere = new Sphere(new Vector3(0, 1, 0), Math.max(5, scale * 52));
  mesh.frustumCulled = capacity === 1;
  const group = new Group();
  const weakPoint = new Vector3();
  const secondPoint = new Vector3();
  group.add(mesh);
  model.root.scale.setScalar(scale);

  function append(input: Motion, placement?: Matrix4) {
    const { state, time: t } = input;
    const hitAge = state === "hit" ? t : input.hitAge ?? Infinity;
    const run = state === "move" ? Math.min(1, Math.abs(input.velocity) * .45) : 0;
    const stride = t * (6 + Math.min(12, Math.abs(input.velocity)));
    const breathe = .77 * Math.sin(t * 3.1) + .18 * Math.sin(t * 6.2) + .4 * twitch(t);
    const release = smooth(0, .07, t);
    const load = state === "windup" ? smooth(0, charge * .8, t) : state === "attack" ? 1 - release : 0;
    const strike = state === "attack" ? release * (1 - smooth(.1, .41, t)) : 0;
    const flinch = 1 - smooth(.025, .27, hitAge);
    const stun = state === "stagger" ? smooth(0, .1, t) : 0;
    const burst = state === "death" ? t : 0;
    if (burst >= 1) return;
    model.root.rotation.y = input.facing;
    animate({ t, stride, run, breathe, load, strike, flinch, stun, phase: input.phase ?? 1,
      exposed: input.exposed, move: input.move });
    model.exhaust(t, input.distance ?? 0);
    model.root.updateMatrixWorld();
    weakPoint.setFromMatrixPosition(model.weakPoint.matrixWorld);
    if (model.secondPoint) secondPoint.setFromMatrixPosition(model.secondPoint.matrixWorld);
    const pulse = stun * (.65 + Math.sin(t * 13) * .35);
    const flash = 1 - smooth(0, .1, state === "death" ? t : hitAge);
    const far = input.distance ?? 0;
    const lod = far > 28 ? 3.05 : far > 15 ? 1.9 : 0;
    const lost = 1 - (input.health ?? 1);
    for (let i = 0; i < model.blocks.length; i++) {
      const b = model.blocks[i];
      const width = b.size * scale;
      if (!b.part.visible || (!b.glow && b.size < lod * (b.finish === .63 ? .74 : 1))) continue;
      const fragile = !b.glow && b.size < 3.2 && i % 3 === 0;
      const threshold = .12 + ((i * 71) % 81) * .01;
      const broken = fragile && lost > threshold;
      if (!burst && broken && (hitAge >= .38 || lost - threshold > .3)) continue;
      world.multiplyMatrices(b.part.matrixWorld, b.matrix);
      if (b.glow && lod > 0 && width < .25) {
        const stretch = 1 + .77 * smooth(15, 35, far);
        temp.scale.setScalar(stretch);
        world.scale(temp.scale);
      }
      // Death: the body drops where it stood, limb by limb, and only a third of it tears loose.
      const torn = burst > 0 && !b.glow && i % 3 === 1 && b.size < 9;
      if (burst && !torn) {
        const v = world.elements;
        const drop = Math.max(0, burst - (i % 6) * .025);
        const fallen = Math.max(.05 + width * .18 + (i % 5) * .035, v[13] - 11 * drop * drop);
        const spread = 1 + .32 * smooth(.05, .5, burst);
        const slump = v[13] > 0 ? fallen / v[13] : 1;
        v[12] *= spread;
        v[14] *= spread;
        // Flattens as it lands.
        const flat = 1 - .55 * smooth(.15, .6, burst) * (1 - Math.min(1, slump));
        v[1] *= flat; v[5] *= flat; v[9] *= flat;
        v[13] = fallen;
      } else if (torn || (hitAge < .38 && broken)) {
        const age = burst || hitAge * 2.6;
        const angle = i * 2.39996;
        const radius = (1 - (1 - age) ** 3) * (.3 + i % 7 * .17) * (burst ? 1 : .48);
        const v = world.elements;
        const y = Math.max(.04, v[13] + age * (1.6 + i % 4 * .8 - age * 13));
        temp.position.set(v[12] + radius * Math.sin(angle), y, v[14] + radius * Math.cos(angle));
        const spin = Math.min(age, .45) * 7;
        temp.rotation.set(spin * (i % 2 ? 1 : -1) + angle, spin, angle);
        const chunk = scale * (.7 + i % 5 * .3) * (burst ? 1 : .46);
        temp.scale.set(chunk, chunk * (i % 3 ? 1.2 : 2), chunk * .8);
        temp.updateMatrix();
        world.copy(temp.matrix);
      }
      if (placement) world.premultiply(placement);
      const index = mesh.count++;
      mesh.setMatrixAt(index, world);
      tint.copy(b.color);
      if (b.glow) tint.lerp(white, load * .025).multiplyScalar(.89 + load * 1.36 + strike);
      if (burst) {
        // The fire inside goes out first; what is left is meat and ash.
        if (b.glow) tint.multiplyScalar(Math.max(.02, 1 - burst * 4.5));
        else if (torn) tint.copy(viscera[i % 4]).multiplyScalar(.55);
        else tint.lerp(viscera[3], .5 * smooth(0, .3, burst)).multiplyScalar(1 - .6 * smooth(.1, .7, burst));
      }
      if (stun) tint.lerp(b.glow ? white : amber, pulse * (b.glow ? 1 : .68)).multiplyScalar(1 + pulse);
      if (flinch) tint.lerp(red, flinch * .68);
      if (flash && state !== "death") tint.lerp(white, flash * .4);
      mesh.setColorAt(index, tint);
      const row = (input.probeRow ?? 0) + (world.elements[13] > (input.center ?? 0) ? 1 : 0);
      const fade = Math.max(smooth(.72, 1, burst), b.part.userData.dissolve ?? 0, (input.fade ?? 0) * (b.glow ? .32 : 1));
      finish.setXYZW(index, b.finish, b.glow && burst < .2 ? 1.42 : .12, row, fade);
    }
  }
  function begin() { mesh.count = 0; }
  function end() {
    group.visible = mesh.count > 0;
    mesh.instanceMatrix.needsUpdate = mesh.instanceColor!.needsUpdate = finish.needsUpdate = true;
  }
  function update(input: Motion) {
    begin();
    append(input);
    end();
  }
  function dispose() {
    mesh.geometry.dispose();
    mesh.dispose();
  }
  return { group, weakPoint, secondPoint, mesh, begin, append, end, update, dispose };
}
