import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Gore } from "./gore/Gore";
import { puffs } from "./puffs";
import "./thrown";
import { on } from "../core/events";
import { projectiles } from "../core/projectiles";
import { getPhase } from "../core/session";
import { FRAME } from "../core/system";
import { flashLight, trackProjectile } from "../lighting/lights";
import { useQualityLevel } from "../../state/useGame";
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
const TRACE_LIFE = 0.085;

/** Shared with the landing marks so their embers and smoke live in the same pool. */
export { puffs };

/** A splinter of stone: no two corners alike, never a cube. */
const splinter = new THREE.IcosahedronGeometry(0.62, 0);
{
  const p = splinter.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const k = 0.72 + 0.28 * Math.sin(x * 9 + y * 5 + z * 7);
    p.setXYZ(i, x * k, y * k * 0.6, z * k * 1.5);
  }
}

export function Vfx() {
  const chips = useRef<THREE.InstancedMesh>(null);
  const lines = useRef<THREE.InstancedMesh>(null);
  const low = useQualityLevel() === "low";
  const bits = useMemo<Bit[]>(() => [], []);
  const traces = useMemo<Trace[]>(() => [], []);
  const direction = useMemo(() => new THREE.Vector3(), []);
  const o = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);

  useEffect(() => {
    const burst = (
      at: THREE.Vector3,
      n: THREE.Vector3 | null,
      count: number,
      speed: number,
      size: number,
      colors: string[],
      life: number,
      glow = true,
    ) => {
      for (let i = 0; i < (low ? count / 2 : count) && bits.length < MAX - 120; i++) {
        const vel = new THREE.Vector3().randomDirection().multiplyScalar(speed * (0.4 + Math.random() * 0.6));
        if (n) vel.addScaledVector(n, speed * 0.8);
        bits.push({
          pos: at.clone(),
          vel,
          size: size * (0.6 + Math.random() * 0.8),
          color: new THREE.Color(colors[i % colors.length]).multiplyScalar(glow && i % 3 === 0 ? 3 : 1),
          life: life * (0.6 + Math.random() * 0.4),
          age: 0,
        });
      }
    };
    const off = [
      on("hit:world", ({ point, normal }) =>
        burst(point, normal, 9, 3.4, 0.03, ["#4a3a2c", "#332a25", "#1c1716"], 0.4, false),
      ),
      on("explosion", ({ point, radius }) => {
        burst(point, null, 30, radius * 2.6, 0.06, ["#2b1a14", "#120c0b", "#4a2413"], 0.8, false);
        puffs.throw(point, 8, radius * 1.1, radius * 0.5, "#2a1c16", 0, 1.1, 0.6);
        puffs.throw(point, 12, radius * 1.9, radius * 0.42, "#c2440f", 1, 0.55, 0.9);
        flashLight({ pos: point, color: "#ff7d35", intensity: 6, radius: radius * 3, life: 0.35 });
      }),
      on("shot:trace", ({ from, to }) => {
        if (traces.length < 32 && from.distanceTo(to) > 2) traces.push({ from: from.clone(), to: to.clone(), age: 0 });
      }),
      on("session:reset", () => {
        bits.length = traces.length = 0;
        puffs.clear();
      }),
    ];
    return () => off.forEach((f) => f());
  }, [bits, traces, low]);

  useFrame(({ camera }, delta) => {
    const dt = getPhase() === "playing" ? Math.min(delta, 0.05) : 0;
    const c = chips.current;
    const t = lines.current;
    if (!c || !t) return;
    puffs.begin(dt, camera);
    let n = 0;
    const put = (size: number, col: THREE.Color) => {
      o.scale.setScalar(size);
      o.updateMatrix();
      c.setMatrixAt(n, o.matrix);
      c.setColorAt(n++, col);
    };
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
      o.rotation.set(b.size * 90 + b.age * 11, i + b.age * 7, 0);
      if (n < MAX) put(b.size * (1 - (b.age / b.life) ** 2), b.color);
    }
    for (const p of projectiles) {
      const look =
        PROJECTILE_LOOKS[p.kind] ?? (p.owner === "player" ? PROJECTILE_LOOKS.eclipse : PROJECTILE_LOOKS.default);
      const size = look.size;
      direction.copy(p.vel).normalize();
      color.set(look.color);
      const seed = (p.age * 0.13) % 1;
      // Smoke and dying fire behind, oldest first, then the burning lump.
      const tail = low ? 4 : 9;
      for (let j = tail; j >= 1; j--) {
        o.position.copy(p.renderPos).addScaledVector(direction, -Math.min(j * size * 0.62, p.age * p.vel.length()));
        const k = j / (tail + 1);
        puffs.put(o.position, size * (0.75 + k * 0.8), j * 1.7 + p.age * 3, color, (1 - k) ** 2 * 0.7, (j * 0.37) % 1, p.age, 0.55 * (1 - k));
      }
      puffs.put(p.renderPos, size * 1.15, p.age * 5, color, 1, seed * 0.1, p.age, 0.95, 1);
      if (look.light) trackProjectile(camera, { pos: p.renderPos, color: look.color, ...look.light });
    }
    puffs.end();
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
      // A short hot streak on its way, not a beam.
      const streak = Math.min(7, len * 0.5);
      o.position.lerpVectors(s.from, s.to, (streak / 2 + k * (len - streak)) / len);
      o.lookAt(s.to);
      const width = 0.007 + 0.0006 * len * k;
      o.scale.set(width, width, streak);
      o.updateMatrix();
      t.setMatrixAt(n++, o.matrix);
    }
    t.count = n;
    t.instanceMatrix.needsUpdate = true;
  }, FRAME.visuals);

  return (
    <>
      <instancedMesh ref={chips} args={[splinter, undefined, MAX]} frustumCulled={false}>
        <meshBasicMaterial />
      </instancedMesh>
      <Gore />
      <primitive object={puffs.mesh} />
      <instancedMesh ref={lines} args={[undefined, undefined, 32]} frustumCulled={false}>
        <boxGeometry />
        <meshBasicMaterial
          color={[1.9, 0.85, 0.32]}
          transparent
          opacity={0.6}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </instancedMesh>
    </>
  );
}
