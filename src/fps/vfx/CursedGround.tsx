// The priest's marks on the world: ground on fire, graves breaking open, and the smoke that pours from its ribs.
import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { on } from "../core/events";
import { clock, FRAME } from "../core/system";
import { enemies } from "../enemies/enemies";
import { scars, type Scar } from "../enemies/sacerdote";
import { addLight, removeLight, type Light } from "../lighting/lights";
import { Puffs } from "./puffs";

const MAX_SCARS = 24;
const SLABS = 9;
const TONGUES = 64;
const GOLDEN = 2.39996;
const FIRE = new THREE.Color("#d8591a");
const SOOT = new THREE.Color("#1c1512");
const DUST = new THREE.Color("#7a6250");

const material = new THREE.ShaderMaterial({
  transparent: true,
  premultipliedAlpha: true,
  depthWrite: false,
  uniforms: { time: { value: 0 } },
  vertexShader: /* glsl */ `
    attribute vec4 mark;
    varying vec2 at, place;
    varying vec4 vMark;
    void main() {
      at = position.xz;
      vMark = mark;
      vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.);
      place = world.xz;
      gl_Position = projectionMatrix * viewMatrix * world;
    }`,
  fragmentShader: /* glsl */ `
    uniform float time;
    varying vec2 at, place;
    varying vec4 vMark;
    float hash(vec2 p) {
      vec3 q = fract(vec3(p.xyx) * .1031);
      q += dot(q, q.yzx + 33.33);
      return fract((q.x + q.y) * q.z);
    }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y);
    }
    float soil(vec2 p) { return .55 * noise(p) + .3 * noise(p * 2.3 + 9.) + .15 * noise(p * 5.3 + 4.); }
    float cell(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      float a = 9., b = 9.;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec2 g = vec2(float(x), float(y));
        vec2 r = g + vec2(hash(i + g), hash(i + g + 19.7)) - f;
        float d = dot(r, r);
        if (d < a) { b = a; a = d; } else if (d < b) b = d;
      }
      return sqrt(b) - sqrt(a);
    }
    void main() {
      float open = vMark.x, show = vMark.y, grave = vMark.z, seed = vMark.w;
      float d = length(at), grain = soil(place * 1.3 + seed);
      float edge = d + (grain - .5) * .5;
      float scorch = (1. - smoothstep(.62, .98, edge)) * smoothstep(0., .25, open);
      if (scorch < .004) discard;
      vec2 bent = place * mix(1.5, 2.1, grave) + (vec2(grain, soil(place * 1.3 + 41.)) - .5) * 1.7;
      float gap = cell(bent), soft = fwidth(gap);
      float reach = 1. - smoothstep(open * 1.1 - .2, open * 1.1, edge);
      float line = (1. - smoothstep(.0, .012 + .05 * noise(place * 3.1 + seed) + soft, gap)) * reach * smoothstep(.22, .6, soil(place * 1.9 + seed * 3.));
      float halo = (1. - smoothstep(.02, .22 + soft, gap)) * reach;
      float flow = .55 + .45 * noise(place * 2.4 + vec2(time * .7, -time * .9));
      // A grave is a hole first: black inside, with the heat only on its broken lip.
      float mouth = grave * (1. - smoothstep(open * .5 - .07, open * .5, d + (soil(place * 2.6 + seed) - .5) * .55));
      float lip = grave * smoothstep(.0, .5, mouth) * (1. - smoothstep(.5, 1., mouth));
      vec3 ember = mix(vec3(.42, .03, .006), vec3(.95, .15, .012), flow);
      vec3 glow = ember * (line * mix(.6, .8, grave) + halo * .16) * flow * (1. - mouth) + ember * lip * .9;
      vec3 bed = vec3(.45, .07, .012) * smoothstep(.5, .9, flow * (1.15 - d)) * (1. - grave) * .5;
      float cover = max(scorch * mix(.93, .7, grave), mouth);
      vec3 burnt = vec3(.02, .015, .012) * (.6 + .8 * grain) * (1. - mouth);
      gl_FragColor = vec4((burnt * cover + (glow + bed) * scorch) * show, cover * show);
    }`,
});

/** One tongue of flame: white-hot at the root, red and torn at the tip, leaning with the draught. */
const flame = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
  uniforms: { time: { value: 0 } },
  vertexShader: /* glsl */ `
    attribute vec2 tongue;
    varying vec2 p;
    varying vec2 vTongue;
    void main() {
      p = vec2(position.x * 2., position.y + .5);
      vTongue = tongue;
      gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position + vec3(0., .5, 0.), 1.);
    }`,
  fragmentShader: /* glsl */ `
    uniform float time;
    varying vec2 p;
    varying vec2 vTongue;
    float hash(vec2 q) { q = fract(q * vec2(.1031, .1137)); q += dot(q, q.yx + 33.33); return fract((q.x + q.y) * q.x); }
    float noise(vec2 q) {
      vec2 i = floor(q), f = fract(q);
      f = f * f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y);
    }
    void main() {
      float seed = vTongue.x * 37., t = time * (1.5 + .5 * fract(seed));
      float sway = (noise(vec2(seed, p.y * 1.6 - t * 1.3)) - .5) * 1.5 * p.y;
      vec2 q = vec2((p.x + sway) * 3.6, p.y * 4.2 - t * 2.9) + seed;
      float n = noise(q) * .55 + noise(q * 2.2 + 5.) * .3 + noise(q * 4.7 + 9.) * .15;
      float wide = mix(.85, .12, pow(p.y, .75)) * smoothstep(0., .1, p.y + .03);
      float body = 1. - smoothstep(wide * .25, wide, abs(p.x + sway) + (n - .4) * 1.9);
      body *= 1. - smoothstep(.45, 1., p.y + (n - .5) * 1.5);
      body *= smoothstep(0., .14, p.y);
      if (body < .01) discard;
      float heat = body * (1.1 - p.y) * (.25 + 1.1 * n);
      vec3 fire = mix(vec3(.2, .012, .002), vec3(.8, .11, .008), smoothstep(.08, .45, heat));
      fire = mix(fire, vec3(1.35, .47, .07), smoothstep(.42, .85, heat));
      float a = body * vTongue.y;
      gl_FragColor = vec4(fire * a, a * .55);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});

/** 0 → 1 as it opens, and how much of it is still there. */
const opened = (s: Scar) => Math.min(1, (clock.time - s.born) / (s.kind === "burn" ? 0.45 : 1.1));
const left = (s: Scar) => Math.max(0, Math.min(1, (s.until - clock.time) / 0.8));

export function CursedGround() {
  const puffs = useMemo(() => new Puffs(), []);
  const marks = useMemo(() => {
    const plane = new THREE.PlaneGeometry(2.3, 2.3).rotateX(-Math.PI / 2);
    plane.setAttribute("mark", new THREE.InstancedBufferAttribute(new Float32Array(MAX_SCARS * 4), 4).setUsage(THREE.DynamicDrawUsage));
    const mesh = new THREE.InstancedMesh(plane, material, MAX_SCARS);
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    return mesh;
  }, []);
  const slabs = useMemo(() => {
    const mesh = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(1, 0),
      new THREE.MeshLambertMaterial({ color: "#7a5238", flatShading: true }),
      MAX_SCARS * SLABS,
    );
    mesh.frustumCulled = false;
    return mesh;
  }, []);
  const tongues = useMemo(() => {
    const plane = new THREE.PlaneGeometry(1, 1);
    plane.setAttribute("tongue", new THREE.InstancedBufferAttribute(new Float32Array(MAX_SCARS * TONGUES * 2), 2).setUsage(THREE.DynamicDrawUsage));
    const mesh = new THREE.InstancedMesh(plane, flame, MAX_SCARS * TONGUES);
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    return mesh;
  }, []);
  const lights = useMemo(() => new Map<object, Light>(), []);
  useEffect(() => {
    const off = on("session:reset", () => lights.clear());
    return () => {
      off();
      lights.forEach(removeLight);
      lights.clear();
      for (const mesh of [puffs.mesh, marks, slabs, tongues]) {
        mesh.geometry.dispose();
        mesh.dispose();
      }
    };
  }, [lights, marks, puffs, slabs, tongues]);
  const o = useMemo(() => new THREE.Object3D(), []);
  const at = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ camera }) => {
    const t = clock.time;
    material.uniforms.time.value = flame.uniforms.time.value = t;
    puffs.begin(0, camera);
    const lit = new Set<object>();
    const shine = (key: object, x: number, y: number, z: number, intensity: number, radius: number) => {
      lit.add(key);
      let l = lights.get(key);
      if (!l) lights.set(key, (l = addLight({ pos: at.set(x, y, z), color: "#ff8a3a", intensity, radius })));
      l.pos.set(x, y, z);
      l.intensity = intensity;
    };

    const mark = marks.geometry.getAttribute("mark") as THREE.InstancedBufferAttribute;
    let n = 0;
    let pieces = 0;
    const tongue = tongues.geometry.getAttribute("tongue") as THREE.InstancedBufferAttribute;
    let licks = 0;
    for (const s of scars) {
      if (n >= MAX_SCARS || t >= s.until) continue;
      const open = opened(s);
      const show = left(s);
      const seed = (s.at.x * 0.37 + s.at.z * 0.73) % 7;
      o.rotation.set(0, seed, 0);
      o.position.copy(s.at).y += 0.12 + n * 0.002;
      o.scale.set(s.radius, 1, s.radius);
      o.updateMatrix();
      marks.setMatrixAt(n, o.matrix);
      mark.setXYZW(n++, open, show, s.kind === "grave" ? 1 : 0, seed);

      if (s.kind === "burn") {
        shine(s, s.at.x, s.at.y + 0.9, s.at.z, 2.2 * open * show * (0.85 + 0.15 * Math.sin(t * 17 + seed)), s.radius * 2.6);
        for (let i = 0; i < TONGUES; i++) {
          const r = Math.sqrt((i + 0.5) / TONGUES) * s.radius * 0.95 * open;
          const a = i * GOLDEN + seed;
          const x = s.at.x + Math.cos(a) * r;
          const z = s.at.z + Math.sin(a) * r;
          const grow = open * show * (0.72 + 0.28 * Math.sin(t * (2.1 + (i % 5) * 0.4) + i * 2));
          o.position.set(x, s.at.y + 0.04, z);
          o.rotation.set(0, Math.atan2(camera.position.x - x, camera.position.z - z), 0);
          o.scale.set(0.5 + 0.35 * ((i * 0.37) % 1), (1.05 - 0.45 * (r / s.radius) + 0.5 * ((i * 0.53) % 1)) * grow, 1);
          o.updateMatrix();
          tongues.setMatrixAt(licks, o.matrix);
          tongue.setXY(licks++, (i * 0.618 + seed) % 1, show);
        }
        for (let i = 0; i < 7; i++) {
          const u = (t * 0.34 + i * 0.618) % 1;
          const a = i * GOLDEN * 2;
          at.set(s.at.x + Math.cos(a) * s.radius * 0.5, s.at.y + 0.9 + u * 2.3, s.at.z + Math.sin(a) * s.radius * 0.5);
          puffs.put(at, 0.5 + u * 0.8, i + u, SOOT, 0, (i * 0.29) % 1, t * 0.3 + i, show * open * 0.6 * (1 - u) * Math.min(1, u * 5));
        }
        continue;
      }
      // The earth is pushed up and out by what is under it.
      for (let i = 0; i < SLABS; i++) {
        const a = i * GOLDEN + seed;
        const size = 0.12 + 0.05 * Math.sin(i * 5.3);
        const r = s.radius * (0.58 + 0.24 * ((i * 0.618) % 1)) * (0.75 + 0.3 * open);
        const up = Math.min(1, Math.max(0, open * 1.7 - (i % 4) * 0.2)) * show;
        o.position.set(s.at.x + Math.cos(a) * r, s.at.y - 0.22 + up * (0.27 + size * 0.5), s.at.z + Math.sin(a) * r);
        o.rotation.set(Math.sin(a) * 0.9 * up, a, -Math.cos(a) * 0.9 * up);
        o.scale.set(size * 1.9, size * 0.5, size * 1.2);
        o.updateMatrix();
        slabs.setMatrixAt(pieces++, o.matrix);
      }
      shine(s, s.at.x, s.at.y + 0.4, s.at.z, 1.1 * open * show, 4);
      for (let i = 0; i < 8; i++) {
        const u = (t * 0.6 + i * 0.618) % 1;
        const a = i * GOLDEN;
        at.set(s.at.x + Math.cos(a) * s.radius * (0.25 + 0.5 * u), s.at.y + 0.15 + u * 0.9, s.at.z + Math.sin(a) * s.radius * (0.25 + 0.5 * u));
        puffs.put(at, 0.25 + u * 0.5, i + u, DUST, 0, (i * 0.41) % 1, t * 0.4 + i, show * open * 0.5 * (1 - u) * Math.min(1, u * 6));
      }
    }

    for (const e of enemies) {
      if (e.def.kind !== "sacerdote") continue;
      const out = e.state === "dying" ? Math.max(0, 1 - e.stateTime * 1.5) : e.state === "spawning" ? e.stateTime / e.def.spawnTime : 1;
      const low = e.state === "staggered" ? 0.6 : 0;
      const sin = Math.sin(e.renderYaw);
      const cos = Math.cos(e.renderYaw);
      const power = e.action === "windup" ? 1.9 : 1;
      shine(e, e.renderPos.x - sin * 0.5, e.renderPos.y + 1.9 - low, e.renderPos.z - cos * 0.5, 0.45 * out * power * (0.9 + 0.1 * Math.sin(t * 9)), 6);
      // The coals breathe out through the ribs.
      at.set(e.renderPos.x - sin * 0.12, e.renderPos.y + 1.93 - low, e.renderPos.z - cos * 0.12);
      for (let i = 0; i < 3; i++)
        puffs.put(at, (0.27 + 0.07 * i) * (0.9 + 0.1 * Math.sin(t * 7 + i)), t * (0.5 + i * 0.3) + i * 2, FIRE, 1, i * 0.31, t * 0.5 + i, 0.5 * out * Math.min(1.5, power));
      const count = 30;
      for (let i = 0; i < count; i++) {
        const u = (t * 0.42 + i * 0.618) % 1;
        const side = (i % 2 ? 1 : -1) * (0.1 + 0.12 * ((i * 0.37) % 1)) * (1 + u * 1.6);
        const back = 0.14 + u * 0.3;
        // Left behind as it walks.
        const trail = u * 0.55;
        at.set(
          e.renderPos.x + cos * side + sin * back - e.vel.x * trail + 0.12 * Math.sin(t * 1.3 + i) * u,
          e.renderPos.y + 1.62 - low + ((i * 0.29) % 1) * 0.45 + u * 3.1,
          e.renderPos.z - sin * side + cos * back - e.vel.z * trail,
        );
        const hot = Math.max(0, 1 - u * 7);
        puffs.put(at, 0.17 + 0.72 * u, i * 1.3 + u * 1.5, hot > 0 ? FIRE : SOOT, hot * 0.9, (i * 0.43) % 1, t * 0.35 + i, out * 0.8 * (1 - u) ** 1.3 * Math.min(1, u * 9));
      }
    }
    for (const [key, l] of lights)
      if (!lit.has(key)) {
        removeLight(l);
        lights.delete(key);
      }
    puffs.end();
    marks.count = n;
    slabs.count = pieces;
    tongues.count = licks;
    tongues.instanceMatrix.needsUpdate = tongue.needsUpdate = true;
    marks.instanceMatrix.needsUpdate = slabs.instanceMatrix.needsUpdate = mark.needsUpdate = true;
  }, FRAME.visuals);

  return (
    <>
      <primitive object={slabs} />
      <primitive object={marks} />
      <primitive object={tongues} />
      <primitive object={puffs.mesh} />
    </>
  );
}
