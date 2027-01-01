// Placeholder effects, all pixel cubes: impacts, bursts, tracers, projectiles. Two draw calls.
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { on } from "../core/events";
import { projectiles } from "../core/projectiles";
import { getPhase } from "../core/session";
import { FRAME } from "../core/system";
import { addLight, flashLight, removeLight, type Light } from "../lighting/lights";
import { PROJECTILE_LOOKS } from "./projectileLooks";

const MAX = 400;
interface Bit {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  size: number;
  color: THREE.Color;
  life: number;
  age: number;
}
interface Trace {
  from: THREE.Vector3;
  to: THREE.Vector3;
  age: number;
}
const TRACE_LIFE = 0.07;

export function Vfx() {
  const cubes = useRef<THREE.InstancedMesh>(null);
  const lines = useRef<THREE.InstancedMesh>(null);
  const bits = useMemo<Bit[]>(() => [], []);
  const traces = useMemo<Trace[]>(() => [], []);
  const lights = useMemo(() => new Map<number, Light>(), []);
  const o = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);

  useEffect(() => {
    const burst = (at: THREE.Vector3, n: THREE.Vector3 | null, count: number, speed: number, size: number, colors: string[], life: number) => {
      for (let i = 0; i < count && bits.length < MAX - 40; i++) {
        const vel = new THREE.Vector3().randomDirection().multiplyScalar(speed * (0.4 + Math.random() * 0.6));
        if (n) vel.addScaledVector(n, speed * 0.8);
        bits.push({
          pos: at.clone(),
          vel,
          size: size * (0.6 + Math.random() * 0.8),
          color: new THREE.Color(colors[i % colors.length]),
          life: life * (0.6 + Math.random() * 0.4),
          age: 0,
        });
      }
    };
    const off = [
      on("hit:world", ({ point, normal }) => burst(point, normal, 7, 2.6, 0.06, ["#ffe0a0", "#a59a86", "#7d7464"], 0.45)),
      on("hit:enemy", ({ point, normal }) => burst(point, normal, 9, 3.4, 0.07, ["#ffb02e", "#ffffff", "#e2762a"], 0.4)),
      on("enemy:died", ({ pos }) => burst(pos.clone().setY(pos.y + 1.1), null, 26, 6, 0.16, ["#e2762a", "#f4f1e8", "#6d747c"], 0.8)),
      on("explosion", ({ point, radius }) => {
        burst(point, null, 30, radius * 2, 0.2, ["#ffd479", "#ff7a3c", "#5a5148"], 0.7);
        flashLight({ pos: point, color: "#ff9a4a", intensity: 4, radius: radius * 3, life: 0.35 });
      }),
      on("shot:trace", ({ from, to }) => {
        if (from.distanceTo(to) > 2) traces.push({ from: from.clone(), to: to.clone(), age: 0 });
      }),
      on("session:reset", () => {
        bits.length = traces.length = 0;
      }),
    ];
    return () => off.forEach((f) => f());
  }, [bits, traces]);

  useFrame((_, delta) => {
    const dt = getPhase() === "playing" ? Math.min(delta, 0.05) : 0;
    const c = cubes.current;
    const t = lines.current;
    if (!c || !t) return;
    let n = 0;
    const put = (size: number, col: THREE.Color) => {
      o.scale.setScalar(size);
      o.updateMatrix();
      c.setMatrixAt(n, o.matrix);
      c.setColorAt(n++, col);
    };
    o.rotation.set(0, 0, 0);
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i];
      b.age += dt;
      if (b.age >= b.life) {
        bits.splice(i, 1);
        continue;
      }
      b.vel.y -= 14 * dt;
      b.pos.addScaledVector(b.vel, dt);
      o.position.copy(b.pos);
      put(b.size * (1 - (b.age / b.life) ** 2), b.color);
    }
    const seen = new Set<number>();
    for (const p of projectiles) {
      if (n >= MAX) break;
      const look = PROJECTILE_LOOKS[p.kind] ?? PROJECTILE_LOOKS.default;
      o.position.copy(p.renderPos);
      put(look.size, color.set(look.color));
      if (!look.light) continue;
      seen.add(p.id);
      let l = lights.get(p.id);
      if (!l) lights.set(p.id, (l = addLight({ pos: p.renderPos, color: look.color, ...look.light })));
      l.pos.copy(p.renderPos);
    }
    for (const [id, l] of lights)
      if (!seen.has(id)) {
        removeLight(l);
        lights.delete(id);
      }
    c.count = n;
    c.instanceMatrix.needsUpdate = true;
    if (c.instanceColor) c.instanceColor.needsUpdate = true;

    n = 0;
    for (let i = traces.length - 1; i >= 0; i--) {
      const s = traces[i];
      s.age += dt;
      if (s.age >= TRACE_LIFE) {
        traces.splice(i, 1);
        continue;
      }
      if (n >= 32) continue;
      const k = s.age / TRACE_LIFE;
      const len = s.from.distanceTo(s.to);
      o.position.lerpVectors(s.from, s.to, 0.5 + k * 0.5);
      o.lookAt(s.to);
      o.scale.set(0.025 * (1 - k), 0.025 * (1 - k), len * (1 - k));
      o.updateMatrix();
      t.setMatrixAt(n++, o.matrix);
    }
    t.count = n;
    t.instanceMatrix.needsUpdate = true;
  }, FRAME.visuals);

  return (
    <>
      <instancedMesh ref={cubes} args={[undefined, undefined, MAX]} frustumCulled={false}>
        <boxGeometry />
        <meshBasicMaterial />
      </instancedMesh>
      <instancedMesh ref={lines} args={[undefined, undefined, 32]} frustumCulled={false}>
        <boxGeometry />
        <meshBasicMaterial color="#ffe6a8" transparent opacity={0.8} depthWrite={false} />
      </instancedMesh>
    </>
  );
}
