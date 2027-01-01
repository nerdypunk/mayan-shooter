// What the arenas draw on top of the stone: the field of a closed barrier, and the
// jade trail that shows the way (`showTrail`).
import { useMemo, useRef } from "react";
import { create } from "zustand";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { shared } from "../../voxel/material";
import { groundY } from "../core/physics";
import { clock } from "../core/system";
import { useArenaLock } from "./arenaSystem";
import { ARENAS } from "./data";
import type { Point } from "./places";
import type { Box } from "./types";

const useTrail = create<{ points: Point[] | null }>(() => ({ points: null }));
/** Draws the way along these points, or nothing. Call it when the way changes, not every frame. */
export const showTrail = (points: Point[] | null) => useTrail.setState({ points });

/** Height of the field that is drawn; the collider goes on above it. */
const FIELD_HEIGHT = 5.5;

function Field({ box: [x0, y0, z0, x1, , z1] }: { box: Box }) {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: { time: shared.time, base: { value: y0 } },
        vertexShader: /* glsl */ `
          varying vec3 vWorld;
          void main() {
            vec4 w = modelMatrix * vec4(position, 1.0);
            vWorld = w.xyz;
            gl_Position = projectionMatrix * viewMatrix * w;
          }`,
        fragmentShader: /* glsl */ `
          uniform float time;
          uniform float base;
          varying vec3 vWorld;
          float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
          void main() {
            // Square glyph cells, 1 m, with a stepped fret inside, over embers that rise.
            vec2 uv = vec2(vWorld.x + vWorld.z, vWorld.y - base);
            vec2 px = floor(uv * 8.0) / 8.0;
            vec2 c = abs(fract(px) - 0.4375);
            float ring = max(c.x, c.y);
            float fret = step(0.36, ring) + step(ring, 0.2) * step(0.06, ring) * step(0.5, hash(floor(px)));
            float ember = step(0.86, hash(floor(vec2(uv.x, uv.y - time * 1.6) * 4.0)));
            float pulse = 0.75 + 0.25 * sin(time * 3.0 + floor(px.y));
            float fade = 1.0 - smoothstep(3.5, ${FIELD_HEIGHT.toFixed(1)}, px.y);
            vec3 color = mix(vec3(0.85, 0.12, 0.05), vec3(1.0, 0.55, 0.18), ember);
            gl_FragColor = vec4(color, fade * (0.2 + 0.4 * min(1.0, fret) * pulse + 0.3 * ember));
          }`,
      }),
    [y0],
  );
  return (
    <mesh material={material} position={[(x0 + x1) / 2, y0 + FIELD_HEIGHT / 2, (z0 + z1) / 2]}>
      {x1 - x0 > z1 - z0 ? <planeGeometry args={[x1 - x0, FIELD_HEIGHT]} /> : <planeGeometry args={[z1 - z0, FIELD_HEIGHT]} onUpdate={(g) => g.rotateY(Math.PI / 2)} />}
    </mesh>
  );
}

const SPACING = 3;
const MAX_MARKS = 200;

/** A flat piece of ground for one arrowhead pointing to -z; the shader cuts its shape. */
const arrowGeometry = () => new THREE.PlaneGeometry(1.5, 1.2).rotateX(-Math.PI / 2);

/** Marks every few metres along the way, each lying on whatever is under it. */
function marks(points: Point[]) {
  const up = new THREE.Vector3(0, 1, 0);
  const out: THREE.Matrix4[] = [];
  const pts = points.map((p) => new THREE.Vector3(...p));
  let left = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const dir = pts[i + 1].clone().sub(pts[i]);
    const len = dir.length();
    dir.divideScalar(len);
    for (let d = left; d < len && out.length < MAX_MARKS; d += SPACING) {
      const at = pts[i].clone().addScaledVector(dir, d);
      const ground = (x: number, z: number) => groundY(x, z, at.y + 2.5) ?? at.y;
      const y = ground(at.x, at.z);
      const ahead = ground(at.x + dir.x * 0.5, at.z + dir.z * 0.5) - ground(at.x - dir.x * 0.5, at.z - dir.z * 0.5);
      const flat = new THREE.Vector3(dir.x, Math.abs(ahead) < 1.3 ? ahead : 0, dir.z).normalize();
      const side = new THREE.Vector3().crossVectors(flat, up).normalize();
      const normal = new THREE.Vector3().crossVectors(side, flat);
      out.push(new THREE.Matrix4().makeBasis(side, normal, flat.clone().negate()).setPosition(at.x, y + 0.12, at.z));
    }
    left = (left - len) % SPACING;
    if (left < 0) left += SPACING;
  }
  return out;
}

function Trail({ points }: { points: Point[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const placed = useRef(false);
  const geometry = useMemo(arrowGeometry, []);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: { time: shared.time },
        vertexShader: /* glsl */ `
          uniform float time;
          varying float vGlow, vSeed;
          varying vec2 p;
          void main() {
            p = position.xz;
            vSeed = float(gl_InstanceID) * 3.7;
            vGlow = pow(0.5 + 0.5 * sin(time * 4.0 - float(gl_InstanceID) * 0.7), 3.0);
            gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          varying float vGlow, vSeed;
          varying vec2 p;
          float hash(vec2 q) { return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
          float noise(vec2 q) {
            vec2 i = floor(q), f = fract(q);
            f = f * f * (3.0 - 2.0 * f);
            return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
          }
          void main() {
            // Two strokes scraped into the earth, thick at the point and thin at the ends, with light inside.
            float worn = noise(p * 9.0 + vSeed) * 0.6 + noise(p * 23.0 + vSeed) * 0.4;
            float across = abs(p.x);
            float line = abs(p.y + 0.3 - across * 0.95);
            float wide = 0.15 * (1.0 - across / 0.72);
            float cut = 1.0 - smoothstep(wide * 0.45, wide, line + (worn - 0.5) * 0.09);
            float halo = 1.0 - smoothstep(0.0, wide + 0.16, line);
            float a = cut * (0.4 + 0.5 * vGlow) * smoothstep(0.15, 0.45, worn + 0.15) + halo * halo * 0.16 * (0.3 + vGlow);
            a *= 1.0 - smoothstep(0.55, 0.72, across);
            if (a < 0.01) discard;
            gl_FragColor = vec4(mix(vec3(0.04, 0.36, 0.27), vec3(0.34, 0.9, 0.68), vGlow * cut), a);
          }`,
      }),
    [],
  );
  useFrame(() => {
    // The ground can only be found once the physics has stepped, and the clock waits for that.
    if (placed.current || !ref.current || clock.time === 0) return;
    placed.current = true;
    const list = marks(points);
    list.forEach((m, i) => ref.current!.setMatrixAt(i, m));
    ref.current.count = list.length;
    ref.current.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[geometry, material, MAX_MARKS]} count={0} frustumCulled={false} />;
}

export function ArenaVisuals() {
  const locked = useArenaLock((s) => s.locked);
  const points = useTrail((s) => s.points);
  return (
    <>
      {ARENAS.find((a) => a.id === locked)?.barriers.map((box) => (
        <Field key={box.join()} box={box} />
      ))}
      {points && points.length > 1 && <Trail key={points.join()} points={points} />}
    </>
  );
}
