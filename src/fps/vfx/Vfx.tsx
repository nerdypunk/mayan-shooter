import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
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
const RINGS = 12;

export function Vfx() {
  const cubes = useRef<THREE.InstancedMesh>(null);
  const lines = useRef<THREE.InstancedMesh>(null);
  const rings = useRef<THREE.InstancedMesh>(null);
  const low = useQualityLevel() === "low";
  const bits = useMemo<Bit[]>(() => [], []);
  const traces = useMemo<Trace[]>(() => [], []);
  const waves = useMemo(
    () => Array.from({ length: RINGS }, () => ({ pos: new THREE.Vector3(), age: 1, radius: 0 })),
    [],
  );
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
        burst(point, normal, 9, 3.4, 0.045, ["#8a6a4c", "#5b4a42", "#2c2422"], 0.4, false),
      ),
      on("hit:enemy", ({ point, normal }) =>
        burst(point, normal, 14, 3.8, 0.05, ["#4d0508", "#2a0305", "#6d0a0d"], 0.5, false),
      ),
      on("enemy:died", ({ pos }) => {
        // Blood and tar, low and heavy. Nothing that shines.
        burst(pos.clone().setY(pos.y + 1), null, 46, 4.6, 0.075, ["#4a0407", "#1d0203", "#330305", "#0c0506"], 0.95, false);
        burst(pos.clone().setY(pos.y + 0.6), null, 16, 2.2, 0.16, ["#22070a", "#120405"], 0.7, false);
      }),
      on("explosion", ({ point, radius }) => {
        const wave = waves.reduce((a, b) => (a.age > b.age ? a : b));
        wave.age = 0;
        wave.pos.copy(point);
        wave.radius = radius;
        burst(point, null, 28, radius * 2.8, 0.18, ["#ffbe48", "#ff5621", "#481729"], 0.65);
        burst(point, null, 14, radius * 1.5, 0.44, ["#ffdd78", "#ff732e", "#fb371a"], 0.28);
        flashLight({ pos: point, color: "#ff7d35", intensity: 6, radius: radius * 3, life: 0.35 });
      }),
      on("shot:trace", ({ from, to }) => {
        if (traces.length < 32 && from.distanceTo(to) > 2) traces.push({ from: from.clone(), to: to.clone(), age: 0 });
      }),
      on("session:reset", () => {
        bits.length = traces.length = 0;
        for (const w of waves) w.age = 1;
      }),
    ];
    return () => off.forEach((f) => f());
  }, [bits, traces, waves, low]);

  useFrame(({ camera }, delta) => {
    const dt = getPhase() === "playing" ? Math.min(delta, 0.05) : 0;
    const c = cubes.current;
    const t = lines.current;
    const r = rings.current;
    if (!c || !t || !r) return;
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
      if (n < MAX - projectiles.length) put(b.size * (1 - (b.age / b.life) ** 2), b.color);
    }
    let remaining = projectiles.length;
    for (const p of projectiles) {
      if (n >= MAX) break;
      remaining--;
      const look =
        PROJECTILE_LOOKS[p.kind] ?? (p.owner === "player" ? PROJECTILE_LOOKS.eclipse : PROJECTILE_LOOKS.default);
      const size = look.size;
      direction.copy(p.vel).normalize();
      o.rotation.set(p.age * 7, p.age * 12, p.age * 5);
      o.position.copy(p.renderPos);
      put(size * 0.72, color.set(look.color).multiplyScalar(1.7));
      if (n < MAX - remaining) {
        o.rotation.set(0, 0, 0);
        put(size * 0.34, color.set(look.color).multiplyScalar(5));
      }
      for (let j = 1; j <= (low ? 1 : 5) && n < MAX - remaining; j++) {
        o.position.copy(p.renderPos).addScaledVector(direction, -j * size * 0.82);
        o.rotation.y = p.age * 10 + j;
        put(size * (1 - j * 0.16), color.set(look.color).multiplyScalar(2.4 - j * 0.4));
      }
      if (look.light) trackProjectile(camera, { pos: p.renderPos, color: look.color, ...look.light });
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
      const width = 0.019 * (1 - k);
      o.scale.set(width, width, len * (1 - k));
      o.updateMatrix();
      t.setMatrixAt(n++, o.matrix);
    }
    t.count = n;
    t.instanceMatrix.needsUpdate = true;

    n = 0;
    for (const wave of waves) {
      if (wave.age >= 0.32) continue;
      const k = wave.age / 0.32;
      o.position.copy(wave.pos);
      o.quaternion.copy(camera.quaternion);
      o.scale.setScalar(wave.radius * (1 - 0.88 * (1 - k) ** 3));
      o.updateMatrix();
      r.setMatrixAt(n, o.matrix);
      r.setColorAt(n++, color.set("#ff8c3d").multiplyScalar(3 * (1 - k) ** 2));
      wave.age += dt;
    }
    r.count = n;
    r.instanceMatrix.needsUpdate = true;
    if (r.instanceColor) r.instanceColor.needsUpdate = true;
  }, FRAME.visuals);

  return (
    <>
      <instancedMesh ref={cubes} args={[undefined, undefined, MAX]} frustumCulled={false}>
        <boxGeometry />
        <meshBasicMaterial />
      </instancedMesh>
      <instancedMesh ref={lines} args={[undefined, undefined, 32]} frustumCulled={false}>
        <boxGeometry />
        <meshBasicMaterial
          color={[2.4, 1.5, 0.45]}
          transparent
          opacity={0.7}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </instancedMesh>
      <instancedMesh ref={rings} args={[undefined, undefined, RINGS]} frustumCulled={false}>
        <ringGeometry args={[0.92, 1, 16]} />
        <meshBasicMaterial transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </instancedMesh>
    </>
  );
}
