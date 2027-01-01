// What the run draws in the world: the sun shard to fetch and its column of light, the trail that leads
// there, the black sun, and the mark on the ground where a mortar is about to land.
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { showTrail } from "../arenas/ArenaVisuals";
import type { Point } from "../arenas/places";
import { on } from "../core/events";
import { clock, FRAME } from "../core/system";
import { addLight, flashLight, removeLight } from "../lighting/lights";
import { guidePath } from "../enemies/nav";
import { blackSun, POWERS } from "../pickups/powers";
import { player } from "../player/player";
import { useSurvival, type Objective } from "./survival";

const REWARD_COLORS = { ammo: "#ffb02e", health: "#ff4a5c", armor: "#3cc7ff", calm: "#fff2b8", power: "#2ff0a0" };
export const objectiveColor = (o: Objective) => (o.power ? POWERS[o.power].color : REWARD_COLORS[o.reward]);

const PIXEL = 0.11;
/** A pixel sun: a face inside a disc, and stepped rays. White, so the colour comes from the material. */
function sunGeometry() {
  const position: number[] = [];
  const color: number[] = [];
  const box = new THREE.BoxGeometry(PIXEL, PIXEL, PIXEL * 2).toNonIndexed();
  const p = box.getAttribute("position");
  const n = box.getAttribute("normal");
  const R = 9;
  for (let y = -R; y <= R; y++)
    for (let x = -R; x <= R; x++) {
      const d = Math.hypot(x, y);
      const a = Math.atan2(y, x);
      const ray = d > 6.5 && d <= R && Math.cos(a * 8) > 0.55;
      const eye = y === 1 && (Math.abs(x) === 2 || Math.abs(x) === 3);
      const mouth = y === -2 && Math.abs(x) < 3;
      if (!(d <= 5.6 || ray) || eye || mouth) continue;
      const tone = ray ? 0.8 : d > 4.6 ? 1.5 : 1;
      for (let i = 0; i < p.count; i++) {
        position.push(p.getX(i) + x * PIXEL, p.getY(i) + y * PIXEL, p.getZ(i));
        const v = tone * (n.getY(i) > 0.5 ? 1.2 : Math.abs(n.getZ(i)) > 0.5 ? 1 : 0.55);
        color.push(v, v, v);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
  return g;
}

const BEAM_HEIGHT = 120;
const beamMaterial = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { time: { value: 0 }, color: { value: new THREE.Color() } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float time;
      uniform vec3 color;
      varying vec2 vUv;
      void main() {
        float across = 1.0 - abs(vUv.x - 0.5) * 2.0;
        float core = smoothstep(0.55, 1.0, across);
        float steps = 0.75 + 0.25 * step(0.5, fract(vUv.y * 60.0 - time * 1.5));
        float fade = pow(1.0 - vUv.y, 1.4);
        gl_FragColor = vec4(mix(color, vec3(1.0), core * 0.5), (across * across * 0.35 + core * 0.55) * steps * fade);
      }`,
  });

function Shard({ objective }: { objective: Objective }) {
  const sun = useRef<THREE.Mesh>(null);
  const beam = useRef<THREE.Mesh>(null);
  const color = objectiveColor(objective);
  const geometry = useMemo(sunGeometry, []);
  const material = useMemo(() => new THREE.MeshBasicMaterial({ vertexColors: true, color }), [color]);
  const light = useMemo(beamMaterial, []);
  useEffect(() => {
    light.uniforms.color.value.set(color);
    const l = addLight({ pos: objective.pos.clone().setY(objective.pos.y + 1.6), color, intensity: 2.2, radius: 14 });
    return () => {
      removeLight(l);
      geometry.dispose();
      material.dispose();
      light.dispose();
    };
  }, [color, geometry, light, material, objective]);
  useFrame(({ camera }) => {
    if (!sun.current || !beam.current) return;
    light.uniforms.time.value = clock.time;
    sun.current.position.y = 1.7 + Math.sin(clock.time * 2) * 0.15;
    sun.current.rotation.y = clock.time * 1.6;
    const dx = camera.position.x - objective.pos.x;
    const dz = camera.position.z - objective.pos.z;
    const d = Math.hypot(dx, dz);
    // Turns to the camera, and stays visible from across the map without blinding anyone next to it.
    beam.current.rotation.y = Math.atan2(dx, dz);
    beam.current.scale.x = Math.max(0.9, d * 0.018) * (1 + Math.max(0, 1 - (clock.time - objective.bornAt) / 1.5) * 5);
  }, FRAME.visuals);
  return (
    <group position={objective.pos}>
      <mesh ref={sun} geometry={geometry} material={material} />
      <mesh ref={beam} material={light} position-y={BEAM_HEIGHT / 2} renderOrder={5}>
        <planeGeometry args={[1, BEAM_HEIGHT]} />
      </mesh>
    </group>
  );
}

/** Draws the trail again when the player has left it. */
function Trail({ objective }: { objective: Objective }) {
  const drawn = useRef<Point[]>([]);
  const nextAt = useRef(0);
  useEffect(() => () => showTrail(null), []);
  useFrame(() => {
    if (clock.time < nextAt.current) return;
    nextAt.current = clock.time + 0.5;
    const p = player.pos;
    if (drawn.current.some(([x, y, z]) => Math.hypot(x - p.x, z - p.z) < 9 && Math.abs(y - p.y) < 5)) return;
    const path = guidePath(p, 200, 4).map((v): Point => [v.x, v.y, v.z]);
    if (!path.length) return;
    nextAt.current = clock.time + 1.5;
    drawn.current = [...path, objective.pos.toArray()];
    showTrail(drawn.current);
  }, FRAME.visuals);
  return null;
}

function BlackSun() {
  const ref = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const power = useSurvival((s) => s.powers.find((p) => p.kind === "blacksun"));
  useFrame(() => {
    if (!ref.current || !ring.current || !power) return;
    const age = power.duration - (power.until - clock.time);
    const grown = Math.min(1, age * 2.5);
    const shrink = Math.min(1, Math.max(0, power.until - clock.time) * 5);
    ref.current.position.copy(blackSun);
    ref.current.scale.setScalar(Math.max(0.01, grown * shrink * (1 + Math.sin(clock.time * 30) * 0.03)));
    ref.current.rotation.y = clock.time * 5;
    ring.current.rotation.x = clock.time * 3;
  }, FRAME.visuals);
  if (!power) return null;
  return (
    <group ref={ref}>
      <mesh>
        <icosahedronGeometry args={[1.5, 1]} />
        <meshBasicMaterial color="#050205" />
      </mesh>
      <mesh ref={ring}>
        <torusGeometry args={[2.3, 0.16, 4, 20]} />
        <meshBasicMaterial color={[3, 0.5, 0.25]} />
      </mesh>
      <mesh rotation-x={1.3}>
        <torusGeometry args={[3, 0.09, 4, 24]} />
        <meshBasicMaterial color={[2.4, 1.1, 0.3]} />
      </mesh>
    </group>
  );
}

const MAX_MARKS = 16;
/** A ring as wide as the blast that fills up until it lands. */
function LandingMarks() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const list = useMemo<{ at: THREE.Vector3; radius: number; from: number; time: number }[]>(() => [], []);
  const o = useMemo(() => new THREE.Object3D(), []);
  const fill = useMemo(() => new THREE.InstancedBufferAttribute(new Float32Array(MAX_MARKS), 1), []);
  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    g.setAttribute("fill", fill);
    return g;
  }, [fill]);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        vertexShader: /* glsl */ `
          attribute float fill;
          varying vec2 vAt;
          varying float vFill;
          void main() {
            vAt = position.xz;
            vFill = fill;
            gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          varying vec2 vAt;
          varying float vFill;
          void main() {
            vec2 p = (floor(vAt * 18.0) + 0.5) / 18.0;
            float d = length(p);
            if (d > 1.0) discard;
            float edge = step(0.86, d);
            float inside = step(d, vFill);
            gl_FragColor = vec4(mix(vec3(1.0, 0.2, 0.05), vec3(1.0, 0.75, 0.25), vFill), edge * 0.95 + inside * 0.4);
          }`,
      }),
    [],
  );
  useEffect(() => {
    const off = [
      on("enemy:lobbed", ({ point, radius, time }) => void (list.length < MAX_MARKS && list.push({ at: point.clone(), radius, from: clock.time, time }))),
      on("session:reset", () => void (list.length = 0)),
    ];
    return () => off.forEach((f) => f());
  }, [list]);
  useFrame(() => {
    const mesh = ref.current;
    if (!mesh) return;
    for (let i = list.length - 1; i >= 0; i--) if (clock.time - list[i].from > list[i].time) list.splice(i, 1);
    list.forEach((m, i) => {
      o.position.copy(m.at).y += 0.14;
      o.scale.set(m.radius, 1, m.radius);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      fill.setX(i, (clock.time - m.from) / m.time);
    });
    mesh.count = list.length;
    mesh.instanceMatrix.needsUpdate = fill.needsUpdate = true;
  }, FRAME.visuals);
  return <instancedMesh ref={ref} args={[geometry, material, MAX_MARKS]} count={0} frustumCulled={false} renderOrder={4} />;
}

export function SurvivalVisuals() {
  const objective = useSurvival((s) => s.objective);
  useEffect(
    () =>
      on("survival:taken", ({ objective: o }) => {
        flashLight({ pos: o.pos.clone().setY(o.pos.y + 1.6), color: objectiveColor(o), intensity: 6, radius: 40, life: 0.9 });
      }),
    [],
  );
  return (
    <>
      {objective && <Shard key={objective.id} objective={objective} />}
      {objective && <Trail key={`trail-${objective.id}`} objective={objective} />}
      <BlackSun />
      <LandingMarks />
    </>
  );
}
