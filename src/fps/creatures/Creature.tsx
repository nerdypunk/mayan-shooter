import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import {
  BoxGeometry, DynamicDrawUsage, Frustum, Group, InstancedBufferAttribute, InstancedMesh, MathUtils, Matrix4, Sphere,
} from "three";
import { clock, FRAME } from "../core/system";
import type { Enemy } from "../enemies/types";
import { enemies } from "../enemies/enemies";
import { worldSkin } from "./worldSkin";
import { createCreature, profiles, type Kind } from "./index";
import type { Motion } from "./rig";

type Appearance = { fade?: number; phase?: number; exposed?: readonly boolean[] };

function motion(enemy: Enemy & Appearance, distance: number): Motion {
  const { action, actionTime, state, stateTime, def } = enemy;
  const health = enemy.health / def.maxHealth;
  const move = def.kind === "coloso" ? enemy.memory.move : 0;
  const phase = enemy.phase ?? (health > 2 / 3 ? 1 : health > 1 / 3 ? 2 : 3);
  const probeRow = enemies.indexOf(enemy) * 2;
  const center = def.height * .5 + (def.kind === "cria" ? enemy.renderPos.y : 0);
  const base = { facing: Math.PI, velocity: enemy.vel.length(), distance, health, phase, move,
    exposed: enemy.exposed, probeRow, center };
  if (state === "dying")
    return { ...base, state: "death", time: stateTime / Math.max(.01, def.dyingTime) };
  if (state === "staggered") return { ...base, state: "stagger", time: stateTime };
  if (action === "stunned") return { ...base, state: "stagger", time: actionTime };
  const hitAge = clock.time - enemy.hurtAt;
  if (action === "windup" || action === "attack") {
    const pace = def.kind === "coloso" && action === "windup" && enemy.memory.windup > 0
      ? profiles.coloso.windup / enemy.memory.windup : 1;
    return { ...base, state: action, time: actionTime * pace, hitAge };
  }
  const fade = (enemy.fade ?? 0) * .81;
  return { ...base, state: action === "move" ? "move" : "idle", time: actionTime, hitAge, fade };
}

/** Detail goes away between these distances, in metres, and is gone where the rig's own coarser level starts. */
const BANDS = [
  { near: 15, far: 20, from: 0, to: 1.9 },
  { near: 28, far: 34, from: 1.9, to: 3.05 },
];
/** In `finish.z`, next to the row of its light (see worldSkin.ts): which piece of its creature a box is. */
const PIECE = 256;

/**
 * Every creature on screen in one draw call, whatever its kind: the rig of each kind poses them one after
 * another, writing its boxes straight into the buffers of one shared mesh. Nothing is made or thrown away
 * when one arrives or dies.
 */
function createHerd() {
  const rigs = new Map(Object.keys(profiles).map(kind => [kind, createCreature(kind as Kind)]));
  const group = new Group();
  let mesh!: InstancedMesh;
  let streams: InstancedBufferAttribute[] = [];
  let used = 0;

  const buffers = (rig: Rig) => ({ matrix: rig.mesh.instanceMatrix, color: rig.mesh.instanceColor!,
    ...rig.mesh.geometry.attributes }) as Record<string, InstancedBufferAttribute>;

  /** Room for this many boxes, keeping the ones already there. The rigs write here from now on. */
  function build(capacity: number) {
    if (mesh) discard(mesh);
    const box = new BoxGeometry();
    mesh = new InstancedMesh(box, worldSkin, capacity);
    streams = [];
    const first = rigs.values().next().value!;
    for (const [name, a] of Object.entries(buffers(first))) {
      if (!(a instanceof InstancedBufferAttribute)) continue;
      // No size at all: what is drawn before the first creature comes only gets the shaders ready.
      const to = new InstancedBufferAttribute(new Float32Array(capacity * a.itemSize), a.itemSize);
      if (used) to.array.set(a.array.subarray(0, used * a.itemSize));
      streams.push(to.setUsage(DynamicDrawUsage) as InstancedBufferAttribute);
      if (name === "matrix") mesh.instanceMatrix = to;
      else if (name === "color") mesh.instanceColor = to;
      else box.setAttribute(name, to);
      for (const rig of rigs.values()) buffers(rig)[name].array = to.array;
    }
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  function discard(mesh: InstancedMesh) {
    group.remove(mesh);
    mesh.geometry.dispose();
    mesh.dispose();
  }
  build(6144);

  /** Between two levels of detail the small boxes shrink away one by one, so nothing pops. */
  function soften(from: number, count: number, scale: number, distance: number, band: typeof BANDS[number]) {
    const matrix = mesh.instanceMatrix.array, finish = mesh.geometry.getAttribute("finish").array;
    const level = band.from + (band.to - band.from) * (distance - band.near) / (band.far - band.near);
    const glow = (1 + .77 * MathUtils.smoothstep(distance, 15, 35)) / (1 + .77 * MathUtils.smoothstep(band.near, 15, 35));
    for (let i = from; i < from + count; i++) {
      const o = i * 16;
      const w = Math.sqrt(matrix[o] ** 2 + matrix[o + 1] ** 2 + matrix[o + 2] ** 2);
      const h = Math.sqrt(matrix[o + 4] ** 2 + matrix[o + 5] ** 2 + matrix[o + 6] ** 2);
      const d = Math.sqrt(matrix[o + 8] ** 2 + matrix[o + 9] ** 2 + matrix[o + 10] ** 2);
      const width = Math.sqrt(Math.max(w * h, w * d, d * h));
      let k = 1;
      if (finish[i * 4 + 1] > 1) k = width < .25 ? glow : 1;
      else {
        // Bone is light: it stays a little longer.
        const size = width / scale / (finish[i * 4] > .6 ? .74 : 1);
        if (size < band.to) k = MathUtils.clamp((size - level) / (.2 * Math.max(.01, size - band.from)), 0, 1);
      }
      if (k !== 1) for (let j = 0; j < 11; j++) matrix[o + j] *= k;
    }
  }

  function add(kind: string, pose: Motion, place: Matrix4) {
    const rig = rigs.get(kind)!;
    const distance = pose.distance ?? 0;
    const band = pose.state === "death" ? undefined : BANDS.find(b => distance > b.near && distance < b.far);
    if (band) pose.distance = band.near;
    const most = used + rig.mesh.instanceMatrix.count;
    if (most > mesh.instanceMatrix.count) build(Math.max(most, mesh.instanceMatrix.count * 2));
    rig.mesh.count = used;
    rig.append(pose, place);
    const count = rig.mesh.count - used;
    const finish = mesh.geometry.getAttribute("finish").array;
    for (let i = 0; i < count; i++) finish[(used + i) * 4 + 2] += i * PIECE;
    if (band) soften(used, count, profiles[kind as Kind].scale, distance, band);
    used += count;
  }

  let warming = 3;
  return {
    group,
    add,
    /** How far a creature of this kind can reach from its feet, limbs and death included. */
    reach: (kind: string) => rigs.get(kind)?.mesh.boundingSphere?.radius,
    begin() { used = 0; },
    end() {
      mesh.count = used || (warming-- > 0 ? 1 : 0);
      mesh.visible = mesh.count > 0;
      if (!used) return;
      for (const to of streams) {
        // Only what changed goes to the graphics card.
        to.clearUpdateRanges();
        to.addUpdateRange(0, used * to.itemSize);
        to.needsUpdate = true;
      }
    },
    dispose() {
      discard(mesh);
      for (const rig of rigs.values()) rig.dispose();
    },
  };
}
type Rig = ReturnType<typeof createCreature>;

export const inHerd = (kind: string) => kind in profiles;

export function Swarm() {
  const herd = useMemo(createHerd, []);
  const { view, frustum, sphere, place, near } = useMemo(() => ({
    view: new Matrix4(), frustum: new Frustum(), sphere: new Sphere(), place: new Matrix4(),
    near: [] as { row: number; distance: number }[],
  }), []);
  useEffect(() => herd.dispose, [herd]);
  useFrame(({ camera }) => {
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    let n = 0;
    for (let row = 0; row < enemies.length; row++) {
      const enemy = enemies[row], reach = herd.reach(enemy.def.kind);
      if (!reach) continue;
      sphere.center.copy(enemy.renderPos).y += 1;
      sphere.radius = reach;
      if (!frustum.intersectsSphere(sphere)) continue;
      const spot = near[n] ??= { row: 0, distance: 0 };
      spot.row = row;
      spot.distance = camera.position.distanceTo(enemy.renderPos);
      n++;
    }
    near.length = n;
    // The nearest first: what they cover is not painted twice.
    near.sort((a, b) => a.distance - b.distance);
    herd.begin();
    for (const { row, distance } of near) {
      const enemy = enemies[row], { def, renderPos, state, stateTime } = enemy;
      place.makeRotationY(enemy.yaw);
      if (state === "spawning") place.elements[5] = MathUtils.clamp(stateTime / Math.max(.01, def.spawnTime), .01, 1);
      place.setPosition(renderPos);
      const pose = motion(enemy, distance);
      pose.probeRow = row * 2;
      pose.center = def.height * .5 + renderPos.y;
      herd.add(def.kind, pose, place);
    }
    herd.end();
  }, FRAME.visuals);
  return <primitive object={herd.group} />;
}
