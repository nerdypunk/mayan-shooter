import {
  BoxGeometry, Color, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Matrix4,
  Object3D, Sphere, Vector3,
} from "three";
import { roughness, skin } from "./skin";
export { bone, shade, pit, gold } from "./skin";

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
  blocks: { part: Object3D; matrix: Matrix4; color: Color; glow: boolean; finish: number; size: number }[] = [];

  box(part: Object3D, color: number, x: number, y: number, z: number,
      w: number, h: number, d: number, roll = 0, pitch = 0, glow = false) {
    temp.position.set(x, y, z);
    temp.rotation.set(pitch, 0, roll);
    temp.scale.set(w, h, d);
    temp.updateMatrix();
    const size = Math.sqrt(Math.max(w * h, w * d, d * h));
    this.blocks.push({ part, matrix: temp.matrix.clone(), color: new Color(color), glow, finish: roughness(color), size });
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
    const breathe = Math.sin(t * 3.1);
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
      if (burst || (hitAge < .38 && broken)) {
        const age = burst || hitAge * 2.6;
        const angle = i * 2.39996;
        const radius = Math.min(age, .68) * (1 + i % 9 * .25) * (burst ? 1 : .48);
        const size = 1 - smooth(.32 + (i % 5) * .08, 1, age);
        const v = world.elements;
        const y = Math.max(.055 * size, v[13] + age * (1 + i % 6 - age * 12));
        temp.position.set(v[12] + radius * Math.sin(angle), y, v[14] + radius * Math.cos(angle));
        temp.rotation.set(y * angle, age * 8, angle);
        temp.scale.setScalar(size * scale * (.6 + i % 7 * .35) * (burst ? 1 : .46));
        temp.updateMatrix();
        world.copy(temp.matrix);
      }
      if (placement) world.premultiply(placement);
      const index = mesh.count++;
      mesh.setMatrixAt(index, world);
      tint.copy(b.color);
      if (b.glow) tint.lerp(white, load * .035).multiplyScalar(1.36 + load * 1.36 + strike);
      if (stun) tint.lerp(b.glow ? white : amber, pulse * (b.glow ? 1 : .68)).multiplyScalar(1 + pulse);
      if (flinch) tint.lerp(red, flinch * .68);
      if (flash) tint.lerp(white, flash);
      mesh.setColorAt(index, tint);
      const row = (input.probeRow ?? 0) + (world.elements[13] > (input.center ?? 0) ? 1 : 0);
      finish.setXYZW(index, b.finish, b.glow ? 1.65 : .19, row, (input.fade ?? 0) * (b.glow ? .32 : 1));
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
