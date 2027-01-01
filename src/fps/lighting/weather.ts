// What falls through the air: ash, embers and rain. Each is one draw call of soft specks in a box that
// wraps around the camera, and isn't drawn at all when the mood has none of it.
import * as THREE from "three";
import { shared } from "../../voxel/material";
import { look } from "./waveMood";

const BOX = new THREE.Vector3(34, 17, 34);

interface Kind {
  amount: "ash" | "embers" | "rain";
  count: number;
  /** Metres per second. */
  wind: [number, number, number];
  /** Half width and half length (m). */
  size: [number, number];
  color: [number, number, number];
  alpha: number;
  define: string;
}
const KINDS: Kind[] = [
  { amount: "ash", count: 2600, wind: [0.9, -0.85, 0.35], size: [0.044, 0.044], color: [0.44, 0.37, 0.31], alpha: 0.85, define: "ASH" },
  { amount: "embers", count: 480, wind: [1.7, -0.3, 0.8], size: [0.02, 0.03], color: [6.5, 1.5, 0.22], alpha: 1, define: "EMBER" },
  { amount: "rain", count: 1900, wind: [2.6, -19, 1.1], size: [0.0065, 0.45], color: [0.24, 0.28, 0.34], alpha: 0.5, define: "RAIN" },
];

function specks(kind: Kind) {
  const plane = new THREE.PlaneGeometry(2, 2);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = plane.index;
  geometry.setAttribute("position", plane.getAttribute("position"));
  const seeds = Float32Array.from({ length: kind.count * 4 }, Math.random);
  geometry.setAttribute("seed", new THREE.InstancedBufferAttribute(seeds, 4));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    defines: { [kind.define]: 1 },
    uniforms: {
      time: shared.time,
      box: { value: BOX },
      wind: { value: new THREE.Vector3(...kind.wind) },
      size: { value: new THREE.Vector2(...kind.size) },
      color: { value: new THREE.Vector3(...kind.color) },
      alpha: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute vec4 seed;
      uniform vec3 box, wind;
      uniform vec2 size;
      uniform float time;
      varying vec2 p;
      varying float fade, chance;
      void main() {
        p = position.xy;
        chance = seed.w;
        vec3 at = seed.xyz * box + wind * time * (.7 + .6 * seed.w);
        #ifndef RAIN
          float s = time * (.5 + seed.x) + seed.y * 40.;
          at += vec3(sin(s), .4 * sin(s * 1.7 + 2.), cos(s * .8)) * .55;
        #endif
        at = mod(at - cameraPosition, box) - box * .5 + cameraPosition;
        vec4 view = viewMatrix * vec4(at, 1.);
        vec2 half2 = size * (.55 + .9 * seed.z);
        #ifdef RAIN
          vec2 along = normalize((viewMatrix * vec4(wind, 0.)).xy + 1e-4);
        #else
          float turn = time * (seed.x - .5) * 5. + seed.y * 6.28;
          vec2 along = vec2(sin(turn), cos(turn));
          #ifdef ASH
            half2.x *= .35 + .65 * abs(sin(turn * 1.3 + seed.z * 9.));
          #endif
        #endif
        view.xy += along * p.y * half2.y + vec2(along.y, -along.x) * p.x * half2.x;
        float d = -view.z;
        fade = smoothstep(.5, 2.2, d) * (1. - smoothstep(box.x * .36, box.x * .5, d));
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 color;
      uniform float alpha, time;
      varying vec2 p;
      varying float fade, chance;
      void main() {
        #ifdef RAIN
          float body = (1. - abs(p.x)) * (1. - p.y * p.y);
        #else
          // A torn edge, different on each one.
          float a = atan(p.y, p.x);
          float edge = .72 + .17 * sin(a * 3. + chance * 50.) + .1 * sin(a * 5. + chance * 90.);
          float body = 1. - smoothstep(edge - .35, edge, length(p));
        #endif
        vec3 c = color;
        #ifdef EMBER
          c *= .4 + .6 * pow(.5 + .5 * sin(time * (3. + chance * 6.) + chance * 80.), 2.);
        #else
          c *= .12 + 1.1 * chance * chance;
        #endif
        gl_FragColor = vec4(c, body * alpha * fade);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  return mesh;
}

export function createWeather(low: boolean) {
  const group = new THREE.Group();
  const meshes = KINDS.map(specks);
  group.add(...meshes);
  return {
    group,
    update({ x, y, z }: THREE.Vector3) {
      // No rain under Rosalila's roof.
      const inside = y > 12 && y < 27 && ((Math.abs(x - 72) < 10.5 && Math.abs(z - 330) < 18) || (y < 15.5 && Math.abs(z - 316) < 1.3 && x > 82 && x < 91));
      meshes.forEach((mesh, i) => {
        const amount = inside ? 0 : look[KINDS[i].amount];
        mesh.visible = amount > 0.01;
        mesh.geometry.instanceCount = Math.ceil(KINDS[i].count * amount * (low ? 0.4 : 1));
        mesh.material.uniforms.alpha.value = KINDS[i].alpha * Math.min(1, amount * 2);
      });
    },
    dispose() {
      for (const mesh of meshes) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    },
  };
}
