// What the jaguar's pellets do to stone and earth: a burst of dust, and a broken pit that glows for a
// moment and stays. One draw call for all of them.
import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { on } from "../core/events";
import { clock, FRAME } from "../core/system";
import { puffs } from "../vfx/Vfx";

/** Ten shots' worth; the oldest pits give way. */
const MAX = 160;
const LIFE = 14;
const Z = new THREE.Vector3(0, 0, 1);

function build() {
  const plane = new THREE.PlaneGeometry(1, 1);
  const born = new THREE.InstancedBufferAttribute(new Float32Array(MAX).fill(-99), 1);
  plane.setAttribute("born", born);
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { now: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute float born;
      uniform float now;
      varying vec2 p;
      varying float age, seed;
      void main() {
        p = position.xy * 2.;
        age = now - born;
        seed = fract(born * 17.31 + float(gl_InstanceID) * .618) * 40.;
        vec4 eye = modelViewMatrix * instanceMatrix * vec4(position, 1.);
        gl_Position = projectionMatrix * eye;
        // Shots hit smooth colliders, but the voxels drawn over them stand out a little: tested that much closer.
        vec4 near = projectionMatrix * (eye + vec4(0., 0., min(.35, -eye.z * .3), 0.));
        gl_Position.z = near.z / near.w * gl_Position.w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float now;
      varying vec2 p;
      varying float age, seed;
      float hash(vec2 q) { return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 q) {
        vec2 i = floor(q), f = fract(q);
        f = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y);
      }
      void main() {
        float r = length(p) + (noise(p * 3.1 + seed) - .5) * .5 + (noise(p * 8. + seed) - .5) * .2;
        float pit = 1. - smoothstep(.16, .34, r);
        float soot = (1. - smoothstep(.2, .92, r)) * .5;
        float gone = 1. - smoothstep(${(LIFE - 4).toFixed(1)}, ${LIFE.toFixed(1)}, age);
        float cover = max(pit * .93, soot) * gone;
        // The broken lip catches what light there is on its upper side.
        float lip = smoothstep(.2, .32, r) * (1. - smoothstep(.34, .48, r)) * smoothstep(-.1, .5, p.y);
        float ember = pit * exp(-age * 8.);
        vec3 light = vec3(1.9, .42, .06) * ember + vec3(.018, .017, .016) * lip * gone;
        if (cover + ember < .01) discard;
        gl_FragColor = vec4(vec3(.008, .006, .005) * cover + light, cover);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.InstancedMesh(plane, material, MAX);
  mesh.frustumCulled = false;
  mesh.visible = false;
  return { mesh, born, material };
}

export function JaguarScars() {
  const { mesh, born, material } = useMemo(build, []);
  useEffect(() => {
    const o = new THREE.Object3D();
    const out = new THREE.Vector3();
    let next = 0;
    let last = -99;
    const off = [
      on("jaguar:scar", ({ point, normal, distance }) => {
        // Spent pellets leave less.
        const force = Math.max(0.55, 1.1 - distance * 0.022);
        o.position.copy(point).addScaledVector(normal, 0.012);
        o.quaternion.setFromUnitVectors(Z, normal);
        o.rotateZ(Math.random() * 0.8 - 0.4);
        o.scale.setScalar((0.34 + Math.random() * 0.26) * force);
        o.updateMatrix();
        mesh.setMatrixAt(next, o.matrix);
        born.setX(next, clock.time);
        next = (next + 1) % MAX;
        mesh.instanceMatrix.needsUpdate = born.needsUpdate = mesh.visible = true;
        last = clock.time;
        puffs.throw(out.copy(point).addScaledVector(normal, 0.1), 1, 1.5, 0.3 * force, "#4a3b2f", 0, 0.75, 0.5);
      }),
      on("session:reset", () => {
        born.array.fill(-99);
        born.needsUpdate = true;
        mesh.visible = false;
      }),
    ];
    const tick = () => void (mesh.visible &&= clock.time - last < LIFE);
    const timer = setInterval(tick, 1000);
    return () => {
      off.forEach((f) => f());
      clearInterval(timer);
      mesh.geometry.dispose();
      material.dispose();
      mesh.dispose();
    };
  }, [mesh, born, material]);
  useFrame(() => void (material.uniforms.now.value = clock.time), FRAME.visuals);
  return <primitive object={mesh} />;
}
