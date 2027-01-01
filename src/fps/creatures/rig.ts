import {
  BoxGeometry, Color, DataTexture, DynamicDrawUsage, Group, InstancedMesh, Matrix4, MeshBasicMaterial,
  type Material, NearestMipmapLinearFilter, Object3D, Sphere, Vector3,
} from "three";

export type Pose = "idle" | "move" | "attack" | "hit" | "stagger" | "death";
export type Motion = {
  state: Pose;
  time: number;
  velocity: number;
  facing: number;
  hitAge?: number;
};

export const sides = [-1, 1];
export const bone = 0xffdfac, shade = 0xaf7959, pit = 0x160f20, gold = 0xe9a347;
const cube = new BoxGeometry();

export function patina() {
  const pixels = new Uint8Array(12 * 12 * 4);
  for (let i = 0; i < 144; i++) {
    const x = i % 12, y = Math.floor(i / 12);
    const chip = (i * 71 + x * y * 19) % 47;
    const base = chip < 3 ? 150 : chip < 12 ? 191 : 221;
    const v = y === 11 || x === 0 ? 255 : y === 0 || x === 11 ? 134 : base;
    pixels.set([v, v, v, 255], i * 4);
  }
  const map = new DataTexture(pixels, 12, 12);
  map.generateMipmaps = true;
  map.minFilter = NearestMipmapLinearFilter;
  map.needsUpdate = true;
  return map;
}

const fire = new MeshBasicMaterial({ toneMapped: false });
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
  blocks: { part: Object3D; matrix: Matrix4; color: Color; glow: boolean }[] = [];

  box(part: Object3D, color: number, x: number, y: number, z: number,
      w: number, h: number, d: number, roll = 0, pitch = 0, glow = false) {
    temp.position.set(x, y, z);
    temp.rotation.set(pitch, 0, roll);
    temp.scale.set(w, h, d);
    temp.updateMatrix();
    this.blocks.push({ part, matrix: temp.matrix.clone(), color: new Color(color), glow });
  }
}

export type Movement = {
  t: number; stride: number; run: number; breathe: number;
  load: number; strike: number; flinch: number; stun: number;
};
export type Sculpt = (model: Sculpture) => (motion: Movement) => void;

function batch(count: number, material: Material) {
  const mesh = new InstancedMesh(cube, material, count);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.setColorAt(0, white);
  mesh.instanceColor!.setUsage(DynamicDrawUsage);
  mesh.boundingSphere = new Sphere(new Vector3(0, 1, 0), 5);
  return mesh;
}

const smooth = (a: number, b: number, x: number) => {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

export function createRig(sculpt: Sculpt, scale: number, charge: number, skin: Material) {
  const model = new Sculpture();
  const animate = sculpt(model);
  const bright = model.blocks.filter(b => b.glow).length;
  const solids = batch(model.blocks.length - bright, skin);
  const sparks = batch(bright, fire);
  const group = new Group();
  const weakPoint = new Vector3();
  group.add(solids, sparks);
  model.root.scale.setScalar(scale);

  function update(input: Motion) {
    const { state, time: t } = input;
    const hitAge = state === "hit" ? t : input.hitAge ?? Infinity;
    const run = state === "move" ? Math.min(1, Math.abs(input.velocity) * .45) : 0;
    const stride = t * (6 + Math.min(12, Math.abs(input.velocity)));
    const breathe = Math.sin(t * 3.1);
    const load = state === "attack" ? smooth(0, charge * .8, t) * (1 - smooth(charge - .05, charge + .04, t)) : 0;
    const strike = state === "attack" ? smooth(charge - .05, charge + .04, t) * (1 - smooth(charge + .08, charge + .38, t)) : 0;
    const flinch = 1 - smooth(.025, .27, hitAge);
    const stun = state === "stagger" ? smooth(0, .1, t) : 0;
    const burst = state === "death" ? t : 0;
    group.visible = burst < 1;
    if (!group.visible) return;
    group.rotation.y = input.facing;
    animate({ t, stride, run, breathe, load, strike, flinch, stun });
    model.root.updateMatrixWorld();
    weakPoint.setFromMatrixPosition(model.weakPoint.matrixWorld);
    const pulse = stun * (.65 + Math.sin(t * 13) * .35);
    const flash = 1 - smooth(0, .1, state === "death" ? t : hitAge);
    let lit = 0, normal = 0;
    for (let i = 0; i < model.blocks.length; i++) {
      const b = model.blocks[i];
      world.multiplyMatrices(b.part.matrixWorld, b.matrix);
      if (burst) {
        const angle = i * 2.39996;
        const radius = Math.min(burst, .68) * (1 + i % 9 * .25);
        const size = 1 - smooth(.32 + (i % 5) * .08, 1, burst);
        const v = world.elements;
        const y = Math.max(.055 * size, v[13] + burst * (1 + i % 6 - burst * 12));
        temp.position.set(v[12] + radius * Math.sin(angle), y, v[14] + radius * Math.cos(angle));
        temp.rotation.set(y * angle, burst * 8, angle);
        temp.scale.setScalar(size * (.06 + i % 7 * .035));
        temp.updateMatrix();
        world.copy(temp.matrix);
      }
      const mesh = b.glow ? sparks : solids;
      const index = b.glow ? lit++ : normal++;
      mesh.setMatrixAt(index, world);
      tint.copy(b.color);
      if (b.glow) tint.lerp(white, load * .95).multiplyScalar(1.45 + load + strike);
      if (stun) tint.lerp(b.glow ? white : amber, pulse * (b.glow ? 1 : .68)).multiplyScalar(1 + pulse);
      if (flinch) tint.lerp(red, flinch * .68);
      if (flash) tint.lerp(white, flash);
      mesh.setColorAt(index, tint);
    }
    solids.instanceMatrix.needsUpdate = sparks.instanceMatrix.needsUpdate = true;
    solids.instanceColor!.needsUpdate = sparks.instanceColor!.needsUpdate = true;
  }
  function dispose() {
    solids.dispose();
    sparks.dispose();
  }
  return { group, weakPoint, blockCount: model.blocks.length, update, dispose };
}
