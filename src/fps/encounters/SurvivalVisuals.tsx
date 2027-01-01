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
import { puffs } from "../vfx/Vfx";
import { guidePath } from "../enemies/nav";
import { ObjectiveModel } from "../pickups/PickupVisuals";
import { blackSun, POWERS } from "../pickups/powers";
import { player } from "../player/player";
import { MissionVisuals } from "./MissionVisuals";
import { useSurvival, type Objective } from "./survival";

const REWARD_COLORS = { ammo: "#ffb02e", health: "#ff4a5c", armor: "#3cc7ff", calm: "#fff2b8", power: "#2ff0a0" };
export const objectiveColor = (o: Objective) => (o.power ? POWERS[o.power].color : REWARD_COLORS[o.reward]);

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
        // Dust and heat climbing it.
        float y = vUv.y * 60.0 - time * 1.1;
        float steps = 0.8 + 0.12 * sin(y * 2.3 + sin(y * 0.7 + vUv.x * 5.0) * 2.0) + 0.08 * sin(y * 5.9 + vUv.x * 9.0);
        float fade = pow(1.0 - vUv.y, 1.4);
        gl_FragColor = vec4(mix(color, vec3(1.0), core * 0.5), (across * across * 0.35 + core * 0.55) * steps * fade);
      }`,
  });

function Shard({ objective }: { objective: Objective }) {
  const beam = useRef<THREE.Mesh>(null);
  const color = objectiveColor(objective);
  const light = useMemo(beamMaterial, []);
  useEffect(() => {
    light.uniforms.color.value.set(color);
    const l = addLight({ pos: objective.pos.clone().setY(objective.pos.y + 1.6), color, intensity: 2.2, radius: 14 });
    return () => {
      removeLight(l);
      light.dispose();
    };
  }, [color, light, objective]);
  useFrame(({ camera }) => {
    if (!beam.current) return;
    light.uniforms.time.value = clock.time;
    const dx = camera.position.x - objective.pos.x;
    const dz = camera.position.z - objective.pos.z;
    const d = Math.hypot(dx, dz);
    // Turns to the camera, and stays visible from across the map without blinding anyone next to it.
    beam.current.rotation.y = Math.atan2(dx, dz);
    beam.current.scale.x = Math.max(0.9, d * 0.018) * (1 + Math.max(0, 1 - (clock.time - objective.bornAt) / 1.5) * 5);
  }, FRAME.visuals);
  return (
    <group position={objective.pos}>
      <ObjectiveModel pos={objective.pos} color={color} />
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
        <icosahedronGeometry args={[1.5, 4]} />
        <meshBasicMaterial color="#050205" />
      </mesh>
      <mesh ref={ring}>
        <torusGeometry args={[2.3, 0.14, 10, 72]} />
        <meshBasicMaterial color={[3, 0.5, 0.25]} />
      </mesh>
      <mesh rotation-x={1.3}>
        <torusGeometry args={[3, 0.08, 10, 84]} />
        <meshBasicMaterial color={[2.4, 1.1, 0.3]} />
      </mesh>
    </group>
  );
}

const MAX_MARKS = 16;
interface Mark {
  at: THREE.Vector3;
  radius: number;
  from: number;
  time: number;
  puffAt: number;
}

/** Scorched earth under a mortar shot: the ground chars, ember cracks spread out to the blast radius as it falls,
 * and a few embers and thin smoke rise inside it. */
function LandingMarks() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const list = useMemo<Mark[]>(() => [], []);
  const o = useMemo(() => new THREE.Object3D(), []);
  const puffAt = useMemo(() => new THREE.Vector3(), []);
  const fill = useMemo(() => new THREE.InstancedBufferAttribute(new Float32Array(MAX_MARKS), 1), []);
  const appear = useMemo(() => new THREE.InstancedBufferAttribute(new Float32Array(MAX_MARKS), 1), []);
  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    g.setAttribute("fill", fill);
    g.setAttribute("appear", appear);
    return g;
  }, [fill, appear]);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        premultipliedAlpha: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: { uTime: { value: 0 } },
        vertexShader: /* glsl */ `
          attribute float fill;
          attribute float appear;
          varying vec2 vAt;
          varying vec2 vWorld;
          varying float vFill;
          varying float vAppear;
          void main() {
            vAt = position.xz;
            vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
            vWorld = wp.xz;
            vFill = fill;
            vAppear = appear;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }`,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          varying vec2 vAt;
          varying vec2 vWorld;
          varying float vFill;
          varying float vAppear;

          float hash12(vec2 p) {
            vec3 p3 = fract(vec3(p.xyx) * 0.1031);
            p3 += dot(p3, p3.yzx + 33.33);
            return fract((p3.x + p3.y) * p3.z);
          }
          float noise(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), f.x), f.y);
          }
          // One soil layer: burnt earth grain, also warps the cracks so every mark differs.
          float soil(vec2 p) {
            return 0.64 * noise(p) + 0.36 * noise(p * 2.17 + 11.3);
          }
          // One voronoi layer: F2 - F1, the distance to the nearest cell edge. Small values are the cracks.
          float cellEdge(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            float f1 = 9.0;
            float f2 = 9.0;
            for (int y = -1; y <= 1; y++)
              for (int x = -1; x <= 1; x++) {
                vec2 g = vec2(float(x), float(y));
                vec2 r = g + vec2(hash12(i + g), hash12(i + g + 19.7)) - f;
                float d = dot(r, r);
                if (d < f1) { f2 = f1; f1 = d; }
                else if (d < f2) { f2 = d; }
              }
            return sqrt(f2) - sqrt(f1);
          }

          void main() {
            float d = length(vAt);
            if (d > 1.26) discard;
            float fwD = fwidth(d);

            float grain = soil(vWorld * 0.85);

            // Scorched earth: near-black burnt ground with an irregular, soft edge reaching the blast radius.
            float edge = d + (grain - 0.5) * 0.26;
            float char = 1.0 - smoothstep(0.74, 1.05 + fwD * 2.0, edge);
            if (char <= 0.002) discard;
            float charMask = char * (0.8 + 0.2 * smoothstep(0.2, 0.8, grain));

            // Cracks: dense jagged world-space cells spreading from the centre outwards with vFill.
            vec2 warp = vec2(grain, soil(vWorld * 0.85 + 41.0)) - 0.5;
            vec2 cp = vWorld * 1.6 + warp * 1.6;
            float edgeDist = cellEdge(cp);
            float fw = fwidth(edgeDist);
            float line = 1.0 - smoothstep(0.02, 0.055 + fw * 1.3, edgeDist);
            float halo = 1.0 - smoothstep(0.04, 0.14 + fw * 1.8, edgeDist);
            float front = vFill * 1.28 + (grain - 0.5) * 0.16;
            float spread = 1.0 - smoothstep(front - 0.05, front + 0.05, d);
            float started = smoothstep(0.0, 0.025, vFill);
            float crack = line * spread * started * char;
            float emberHalo = halo * spread * started * 0.16 * char;

            // Dull deep red early, clearly glowing by half, hot orange in the last stretch.
            float heat = smoothstep(0.5, 0.82, vFill);
            vec3 ember = mix(vec3(0.55, 0.06, 0.012), vec3(1.0, 0.27, 0.045), heat);
            ember += vec3(1.0, 0.42, 0.1) * line * line * smoothstep(0.8, 0.96, vFill) * 0.3;
            float flicker = 0.84 + 0.16 * sin(uTime * 12.0 + grain * 23.0 + vWorld.x * 1.7);
            vec3 glow = ember * (crack * 1.6 + emberHalo) * flicker;

            // Soft smouldering rim: a band about 12% of the radius, broken by the soil, brightest outwards.
            float band = smoothstep(0.84, 1.0, d) * (1.0 - smoothstep(1.0, 1.12, d));
            float breaks = smoothstep(0.24, 0.6, soil(vWorld * 0.5 + 7.0));
            float rim = band * breaks * mix(0.5, 1.0, vFill);
            float rimFlicker = 0.72 + 0.28 * sin(uTime * (7.0 + 6.0 * vFill) + grain * 22.0 + d * 9.0);
            vec3 rimCol = mix(vec3(0.55, 0.055, 0.012), vec3(1.0, 0.3, 0.05), 0.2 + 0.8 * vFill);
            glow += rimCol * rim * rimFlicker * 0.9;

            // Premultiplied: the char darkens the ground, the embers add their own light.
            float a = charMask * 0.93;
            vec3 charCol = vec3(0.022, 0.018, 0.015) * (0.8 + 0.4 * grain);
            gl_FragColor = vec4((charCol * a + glow * 0.9) * vAppear, a * vAppear);
          }`,
      }),
    [],
  );
  useEffect(() => {
    const off = [
      on("enemy:lobbed", ({ point, radius, time }) => void (list.length < MAX_MARKS && list.push({ at: point.clone(), radius, from: clock.time, time, puffAt: clock.time }))),
      on("session:reset", () => void (list.length = 0)),
    ];
    return () => off.forEach((f) => f());
  }, [list]);
  useFrame(() => {
    const mesh = ref.current;
    if (!mesh) return;
    for (let i = list.length - 1; i >= 0; i--) if (clock.time - list[i].from > list[i].time) list.splice(i, 1);
    list.forEach((m, i) => {
      o.position.copy(m.at).y += 0.18;
      o.scale.set(m.radius, 1, m.radius);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      const f = (clock.time - m.from) / m.time;
      fill.setX(i, f);
      appear.setX(i, Math.min(1, (clock.time - m.from) / 0.15));
      // Embers and thin smoke rise from inside the mark: sparse at first, denser as it lands.
      if (clock.time >= m.puffAt) {
        m.puffAt = clock.time + Math.max(0.07, 0.5 - 0.42 * f);
        const a = Math.random() * Math.PI * 2;
        const r = Math.sqrt(Math.random()) * m.radius * 0.82;
        puffAt.set(m.at.x + Math.cos(a) * r, m.at.y + 0.3, m.at.z + Math.sin(a) * r);
        puffs.throw(puffAt, 1, 0.22, 0.2, "#c2440f", 1, 0.65, 0.45 * (0.3 + f));
        if (Math.random() < 0.45) puffs.throw(puffAt, 1, 0.28, 0.38, "#2a1c16", 0, 1.3, 0.32 * (0.25 + f));
      }
    });
    mesh.count = list.length;
    mesh.instanceMatrix.needsUpdate = fill.needsUpdate = appear.needsUpdate = true;
    material.uniforms.uTime.value = clock.time;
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
      <MissionVisuals />
    </>
  );
}
