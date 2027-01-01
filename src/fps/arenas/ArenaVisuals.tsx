// Placeholder barriers, drawn while an arena is locked. Cover and props for the arenas go here too.
import { useMemo } from "react";
import * as THREE from "three";
import { shared } from "../../voxel/material";
import { useArenaLock } from "./arenaSystem";
import { ARENAS } from "./data";

export function ArenaVisuals() {
  const locked = useArenaLock((s) => s.locked);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: { time: shared.time },
        vertexShader: /* glsl */ `
          varying vec3 vWorld;
          void main() {
            vec4 w = modelMatrix * vec4(position, 1.0);
            vWorld = w.xyz;
            gl_Position = projectionMatrix * viewMatrix * w;
          }`,
        fragmentShader: /* glsl */ `
          uniform float time;
          varying vec3 vWorld;
          void main() {
            vec2 p = floor(vec2(vWorld.x + vWorld.z, vWorld.y - time * 1.5) * 2.0);
            float n = fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
            float fade = 1.0 - smoothstep(1.0, 14.0, vWorld.y);
            gl_FragColor = vec4(vec3(1.0, 0.28, 0.12), fade * (0.14 + 0.4 * step(0.82, n)));
          }`,
      }),
    [],
  );
  const arena = ARENAS.find((a) => a.id === locked);
  return arena?.barriers.map(([x0, y0, z0, x1, y1, z1], i) => (
    <mesh key={i} material={material} position={[(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]}>
      <boxGeometry args={[x1 - x0, y1 - y0, z1 - z0]} />
    </mesh>
  ));
}
