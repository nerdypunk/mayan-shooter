// What a mission puts on the map, built once per mission: bone totems, a stone brazier, a pyre inside a circle
// of blood. Real bone and stone shapes with their own small shader, lit by the same probe as the creatures.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { createLightProbe, sampleLight } from "../lighting/probe";

const BONE = "#a39a85";
const OLD = "#6a5d4a";
const CHAR = "#17110e";
const STONE = "#5b4c43";
const SINEW = "#45100f";
const SOCKET = "#0a0605";
const Y = new THREE.Vector3(0, 1, 0);

const NOISE = /* glsl */ `
  float hash(vec3 p) { p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 x) {
    vec3 i = floor(x), f = fract(x);
    f = f * f * (3. - 2. * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) { return noise(p) * .55 + noise(p * 2.1 + 5.) * .28 + noise(p * 4.3 + 9.) * .17; }`;

// ---------------------------------------------------------------- shapes

type Paint = (p: THREE.Vector3, color: THREE.Color) => number;
/** Gives a shape its colour and glow, and puts it in place. */
function part(geometry: THREE.BufferGeometry, color: string, matrix?: THREE.Matrix4, paint?: Paint) {
  const g = geometry.index ? geometry : mergeable(geometry);
  const n = g.attributes.position.count;
  const colors = new Float32Array(n * 3);
  const glow = new Float32Array(n);
  const p = new THREE.Vector3();
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    c.set(color);
    p.fromBufferAttribute(g.attributes.position, i);
    glow[i] = paint?.(p, c) ?? 0;
    c.toArray(colors, i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  g.setAttribute("glow", new THREE.BufferAttribute(glow, 1));
  g.deleteAttribute("uv");
  return matrix ? g.applyMatrix4(matrix) : g;
}
function mergeable(g: THREE.BufferGeometry) {
  g.setIndex([...Array(g.attributes.position.count).keys()]);
  return g;
}
const put = (x: number, y: number, z: number, scale = 1, yaw = 0, pitch = 0, roll = 0) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll, "YXZ")), new THREE.Vector3(scale, scale, scale));

const bump = (x: number, y: number, z: number, cx: number, cy: number, cz: number, r: number) => {
  const k = Math.max(0, 1 - Math.hypot(x - cx, y - cy, z - cz) / r);
  return k * k * (3 - 2 * k);
};
/** A human skull looking at +z, about 1 wide and 1.3 high. `embers` lights the back of the sockets. */
function skull(at: THREE.Matrix4, color = BONE, embers = 0) {
  const g = new THREE.SphereGeometry(1, 40, 30);
  const pos = g.attributes.position;
  const shade = new Float32Array(pos.count);
  const fire = new Float32Array(pos.count);
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const { x, y, z } = v;
    const face = Math.max(0, z);
    const low = Math.max(0, -y);
    const eye = bump(Math.abs(x), y * 1.15, z, 0.38, -0.02, 0.92, 0.42);
    const nose = bump(x, y, z, 0, -0.4, 0.91, 0.27) * (Math.abs(x) > 0.02 ? 1 : 0.5);
    const brow = bump(Math.abs(x), y, z, 0.36, 0.27, 0.9, 0.26);
    const cheek = bump(Math.abs(x), y, z, 0.66, -0.3, 0.68, 0.3);
    const temple = bump(Math.abs(x), y, z, 0.96, 0.05, 0.25, 0.42);
    const narrow = 1 - 0.42 * Math.min(1, low * 1.15);
    v.set(x * 0.55 * narrow, y * (y > 0 ? 0.62 : 0.72), z * (0.72 - 0.18 * low * (1 - face)) + 0.06);
    const out = brow * 0.05 + cheek * 0.07 - temple * 0.07;
    v.x += Math.sign(x) * (cheek * 0.07 - temple * 0.07);
    v.z += out - eye * 0.34 - nose * 0.2;
    pos.setXYZ(i, v.x, v.y, v.z);
    const teeth = y < -0.56 && y > -0.86 && z > 0.12 ? Math.abs(Math.sin(Math.atan2(x, z) * 13)) : 1;
    shade[i] = Math.max(0, 1 - eye * 2.6 - nose * 3.2) * (teeth < 0.45 ? 0.12 : 1) * (y < -0.5 && y > -0.58 && z > 0.3 ? 0.45 : 1);
    fire[i] = Math.max(0, eye - 0.78) * 4 * embers;
  }
  g.computeVertexNormals();
  let i = 0;
  const dark = new THREE.Color(SOCKET);
  return part(g, color, at, (_p, c) => {
    c.lerp(dark, 1 - shade[i]);
    return fire[i++];
  });
}

/** A long bone from a to b with its knuckles. */
function longBone(a: THREE.Vector3, b: THREE.Vector3, r: number, color = BONE) {
  const len = a.distanceTo(b);
  const g = new THREE.CylinderGeometry(1, 1, 1, 9, 14);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const t = pos.getY(i) * 2;
    const end = Math.max(0, (Math.abs(t) - 0.76) / 0.24);
    const w = r * (0.72 + 0.9 * Math.sin(Math.min(1, end) * Math.PI * 0.72) + 0.08 * Math.sin(t * 9));
    const flat = 1 + end * 0.35;
    pos.setXYZ(i, pos.getX(i) * w * flat, t * 0.5 * len, pos.getZ(i) * w);
  }
  g.computeVertexNormals();
  const way = b.clone().sub(a).normalize();
  const m = new THREE.Matrix4().compose(a.clone().lerp(b, 0.5), new THREE.Quaternion().setFromUnitVectors(Y, way), new THREE.Vector3(1, 1, 1));
  return part(g, color, m, (p, c) => {
    c.multiplyScalar(0.72 + 0.28 * Math.min(1, Math.abs(p.y / len) * 3));
    return 0;
  });
}

/** Bends and tapers along a curve: ribs, horns, sinew. */
function strand(points: [number, number, number][], r0: number, r1: number, color: string, matrix?: THREE.Matrix4) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const along = 16;
  const round = 7;
  const g = new THREE.TubeGeometry(curve, along, 1, round);
  const pos = g.attributes.position;
  const centre = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const t = Math.floor(i / (round + 1)) / along;
    curve.getPointAt(t, centre);
    v.fromBufferAttribute(pos, i).sub(centre).multiplyScalar(r0 + (r1 - r0) * t).add(centre);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return part(g, color, matrix);
}

/** Burnt wood: a crooked log with embers in its cracks at the hot end. */
function log(a: THREE.Vector3, b: THREE.Vector3, r: number, hot = 0) {
  const len = a.distanceTo(b);
  const g = new THREE.CylinderGeometry(r * 0.8, r, len, 9, 8);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const k = 1 + 0.2 * Math.sin(Math.atan2(pos.getZ(i), pos.getX(i)) * 3 + y * 5) + 0.08 * Math.sin(y * 21);
    pos.setXYZ(i, pos.getX(i) * k + Math.sin(y * 3) * r * 0.35, y, pos.getZ(i) * k);
  }
  g.computeVertexNormals();
  const m = new THREE.Matrix4().compose(a.clone().lerp(b, 0.5), new THREE.Quaternion().setFromUnitVectors(Y, b.clone().sub(a).normalize()), new THREE.Vector3(1, 1, 1));
  return part(g, CHAR, m, (p) => hot * Math.max(0, p.y / len + 0.35));
}
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- models

/** 2.8 m of the dead tied to a burnt trunk, looking at +z. */
export function totemGeometry(seed: number) {
  const r = (n: number) => { const x = Math.sin(seed * 91.7 + n * 47.3) * 43758.5; return x - Math.floor(x); };
  const g: THREE.BufferGeometry[] = [log(V(0, -0.4, 0), V(0.04, 2.5, -0.06), 0.17)];
  // Thigh bones lashed around it.
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + r(i) * 0.4;
    const y = 0.35 + (i % 3) * 0.62 + r(i + 20) * 0.15;
    const x = Math.sin(a) * 0.23;
    const z = Math.cos(a) * 0.23 - 0.03;
    g.push(longBone(V(x, y - 0.42, z), V(x * 0.9 + (r(i + 9) - 0.5) * 0.16, y + 0.42, z * 0.9), 0.05, i % 2 ? BONE : OLD));
  }
  // Two open rib cages, one under each row of skulls.
  for (const [y, size] of [[0.78, 1], [1.62, 0.82]])
    for (const s of [-1, 1])
      for (let i = 0; i < 5; i++) {
        const k = size * (1 - Math.abs(i - 1.5) * 0.08);
        const up = y + 0.3 - i * 0.115;
        g.push(strand([[s * 0.06, up + 0.08, -0.22], [s * 0.36 * k, up + 0.05, -0.12], [s * 0.45 * k, up - 0.05, 0.16], [s * 0.26 * k, up - 0.15, 0.4], [s * 0.1 * k, up - 0.17, 0.42]], 0.032, 0.016, i % 2 ? OLD : BONE));
      }
  // Skulls: the big horned one on top is the one that looks back.
  const faces: [number, number, number, number, number][] = [[0.23, 1.28, 0.24, 0.3, 0.55], [-0.24, 1.24, 0.2, 0.28, -0.65], [0.02, 1.95, 0.27, 0.3, 0.05], [-0.25, 1.92, -0.1, 0.26, -1.9], [0.25, 1.98, -0.08, 0.26, 1.7]];
  for (const [i, [x, y, z, s, yaw]] of faces.entries()) g.push(skull(put(x, y, z, s, yaw + (r(i + 40) - 0.5) * 0.3, 0.12, (r(i + 50) - 0.5) * 0.35), i % 2 ? OLD : BONE, 0.5));
  g.push(skull(put(0.02, 2.55, 0.08, 0.46, 0, 0.14), BONE, 1));
  for (const s of [-1, 1]) {
    g.push(strand([[s * 0.2, 2.66, 0], [s * 0.46, 2.78, -0.04], [s * 0.6, 3.02, 0.06], [s * 0.52, 3.3, 0.2]], 0.075, 0.006, OLD));
    g.push(strand([[s * 0.12, 2.78, -0.1], [s * 0.26, 3.0, -0.2], [s * 0.3, 3.2, -0.22]], 0.045, 0.005, OLD));
    // Arms hang from it.
    g.push(longBone(V(s * 0.16, 2.2, 0), V(s * 0.66, 1.92, 0.1), 0.045), longBone(V(s * 0.66, 1.92, 0.1), V(s * 0.74, 1.36, 0.2), 0.038, OLD));
    for (let i = 0; i < 4; i++) g.push(strand([[s * 0.74, 1.35, 0.2], [s * (0.7 + i * 0.045), 1.24, 0.23], [s * (0.68 + i * 0.05), 1.1, 0.26]], 0.016, 0.006, BONE));
  }
  // Sinew and hide, still wet.
  for (const y of [0.3, 0.98, 1.58, 2.24]) g.push(part(new THREE.TorusGeometry(0.26, 0.032, 7, 22), SINEW, put(0, y, -0.02, 1, 0, Math.PI / 2 + (r(y * 10) - 0.5) * 0.35)));
  for (let i = 0; i < 9; i++) {
    const a = r(i + 70) * Math.PI * 2;
    const y = 0.95 + r(i + 80) * 1.3;
    g.push(strand([[Math.sin(a) * 0.27, y, Math.cos(a) * 0.27], [Math.sin(a) * 0.31, y - 0.18, Math.cos(a) * 0.31], [Math.sin(a) * 0.28, y - 0.3 - r(i) * 0.3, Math.cos(a) * 0.3]], 0.022, 0.004, SINEW));
  }
  // A heap at its foot.
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * Math.PI * 2;
    const d = 0.42 + r(i + 90) * 0.42;
    const b = a + 1.2 + r(i + 95);
    g.push(longBone(V(Math.sin(a) * d, 0.05 + r(i) * 0.12, Math.cos(a) * d), V(Math.sin(a) * d + Math.sin(b) * 0.5, 0.06 + r(i + 5) * 0.16, Math.cos(a) * d + Math.cos(b) * 0.5), 0.042, i % 3 ? OLD : BONE));
  }
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + r(i + 33);
    g.push(skull(put(Math.sin(a) * 0.56, 0.17, Math.cos(a) * 0.56, 0.26, a, -0.15, (r(i + 60) - 0.5) * 0.9), i % 2 ? BONE : OLD));
  }
  return mergeGeometries(g);
}

/** Stepped and worn stone, 1.1 m high, with burnt wood in the bowl. */
export function brazierGeometry() {
  const profile: [number, number][] = [[0, -0.3], [0.52, -0.3], [0.53, 0.14], [0.49, 0.19], [0.4, 0.21], [0.38, 0.3], [0.27, 0.36], [0.25, 0.62], [0.31, 0.7], [0.45, 0.76], [0.47, 0.84], [0.56, 0.9], [0.6, 0.94], [0.6, 1.07], [0.56, 1.1], [0.5, 1.09], [0.44, 0.98], [0.25, 0.92], [0, 0.91]];
  const points: THREE.Vector2[] = [];
  for (let i = 0; i < profile.length - 1; i++)
    for (let k = 0; k < 3; k++) points.push(new THREE.Vector2(profile[i][0] + ((profile[i + 1][0] - profile[i][0]) * k) / 3, profile[i][1] + ((profile[i + 1][1] - profile[i][1]) * k) / 3));
  const bowl = new THREE.LatheGeometry(points, 56);
  const pos = bowl.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const a = Math.atan2(x, z);
    // Almost square, with the corners knocked off, and a worn relief around the rim.
    const square = Math.min(1.24, 1 / Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a))));
    const chip = Math.sin(a * 7 + y * 11) * Math.sin(a * 3 - y * 17) * 0.018;
    const carved = y > 0.93 && y < 1.07 ? (Math.sin(a * 16) > 0.2 ? -0.03 : 0) : 0;
    const k = square * (1 + chip + carved);
    pos.setXYZ(i, x * k, y + Math.sin(a * 5 + 1) * 0.008, z * k);
  }
  bowl.computeVertexNormals();
  const g = [part(bowl, STONE, undefined, (p, c) => {
    const soot = Math.max(0, Math.min(1, (p.y - 0.78) * 3));
    c.lerp(new THREE.Color(CHAR), soot * 0.72);
    return 0;
  })];
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4;
    g.push(log(V(Math.sin(a) * 0.42, 1.0, Math.cos(a) * 0.42), V(Math.sin(a + 2.7) * 0.16, 1.24 + (i % 3) * 0.05, Math.cos(a + 2.7) * 0.16), 0.055, 1));
  }
  g.push(skull(put(0.34, 1.16, 0.3, 0.2, 0.8, -0.1, 0.2), OLD), skull(put(-0.36, 1.15, 0.26, 0.19, -0.9, -0.1, -0.3), BONE));
  return mergeGeometries(g);
}

/** A pyre of burnt wood and bones, and six stakes with a head on each. */
export function pyreGeometry(radius: number) {
  const g: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + (i % 2) * 0.15;
    const d = 0.72 + (i % 3) * 0.1;
    g.push(log(V(Math.sin(a) * d, -0.06, Math.cos(a) * d), V(Math.sin(a + 0.5) * 0.12, 1.25 + (i % 4) * 0.14, Math.cos(a + 0.5) * 0.12), 0.075 + (i % 3) * 0.015, 1));
  }
  for (let i = 0; i < 12; i++) {
    const a = i * 2.1;
    g.push(longBone(V(Math.sin(a) * 1.0, 0.05, Math.cos(a) * 1.0), V(Math.sin(a + 0.6) * 0.5, 0.35, Math.cos(a + 0.6) * 0.5), 0.045, i % 2 ? OLD : BONE));
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const x = Math.sin(a) * radius;
    const z = Math.cos(a) * radius;
    const lean = ((i * 37) % 7) / 7 - 0.5;
    const top = 1.75 + ((i * 53) % 5) * 0.09;
    g.push(log(V(x, -0.3, z), V(x + lean * 0.25, top, z + lean * 0.18), 0.045));
    g.push(skull(put(x + lean * 0.25, top + 0.06, z + lean * 0.18, 0.3, a + Math.PI, 0.16, lean * 0.5), i % 2 ? BONE : OLD, 0.45));
    g.push(longBone(V(x - 0.3, top - 0.42, z), V(x + 0.3, top - 0.34, z + 0.05), 0.032, OLD));
    for (let k = 0; k < 2; k++) g.push(strand([[x + lean * 0.2, top - 0.1, z + 0.05], [x + 0.06 * (k ? 1 : -1), top - 0.4, z + 0.06], [x + 0.08 * (k ? 1 : -1), top - 0.75, z + 0.05]], 0.02, 0.005, SINEW));
  }
  return mergeGeometries(g);
}

// ---------------------------------------------------------------- materials

const probe = createLightProbe();
const probeAt = new THREE.Vector3();
export function boneMaterial() {
  const color = () => ({ value: new THREE.Color() });
  const dir = () => ({ value: new THREE.Vector3(0, 1, 0) });
  const uniforms = { time: { value: 0 }, hit: { value: 0 }, heat: { value: 1 }, sky: color(), ground: color(), sun: color(), fire: color(), flash: color(), sunDir: dir(), fireDir: dir(), flashDir: dir() };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexColors: true,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute float glow;
      varying vec3 vP, vN, vW, vColor;
      varying float vGlow;
      void main() {
        vP = position;
        vColor = color;
        vGlow = glow;
        vN = mat3(modelMatrix) * normal;
        vec4 w = modelMatrix * vec4(position, 1.);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float time, hit, heat;
      uniform vec3 sky, ground, sun, fire, flash, sunDir, fireDir, flashDir;
      varying vec3 vP, vN, vW, vColor;
      varying float vGlow;
      ${NOISE}
      void main() {
        vec3 p = vP * 9.;
        float grain = fbm(p);
        float stain = fbm(vP * 2.6 + 3.);
        float crack = smoothstep(.028, .0, abs(fbm(p * .55 + 20.) - .5));
        // The relief bends the light.
        float h = grain - crack * .4;
        vec3 n = normalize(vN) * (gl_FrontFacing ? 1. : -1.);
        vec3 dx = dFdx(vW), dy = dFdy(vW);
        vec3 r1 = cross(dy, n), r2 = cross(n, dx);
        float det = dot(dx, r1);
        vec3 bent = abs(det) * n - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2) * .035;
        if (dot(bent, bent) > 1e-20) n = normalize(bent);
        vec3 albedo = vColor * (.45 + .8 * grain) * (1. - .6 * crack);
        albedo = mix(albedo, vec3(.035, .007, .005), .85 * smoothstep(.47, .62, stain));
        albedo *= .55 + .45 * smoothstep(-.1, .7, vP.y);
        vec3 light = mix(ground, sky, .5 + .5 * n.y);
        light += sun * 2.6 * max(0., dot(n, sunDir));
        light += fire * (.2 + .8 * max(0., dot(n, fireDir)));
        light += min(flash, vec3(1.1)) * (.1 + .6 * max(0., dot(n, flashDir)));
        vec3 color = albedo * light * 1.5;
        vec3 view = normalize(cameraPosition - vW);
        float wet = smoothstep(.5, .66, stain);
        color += wet * .25 * pow(max(0., dot(reflect(-view, n), sunDir)), 18.) * sun;
        float ember = vGlow * heat * (.35 + .65 * smoothstep(.35, .7, fbm(p * 1.3 - vec3(0., time * .5, 0.))));
        color += vec3(2.2, .42, .05) * ember * (.8 + .2 * sin(time * 9. + vP.x * 7.));
        color += vec3(.55, .2, .08) * hit * (.3 + grain);
        float d = max(0., distance(cameraPosition, vW) - 5.);
        color = mix(color, vec3(.12, .07, .06), .73 * (1. - exp(-d * .005 - d * d * .000014)));
        gl_FragColor = vec4(color, 1.);
        #include <colorspace_fragment>
      }`,
  });
  return {
    material,
    light(pos: THREE.Vector3, height: number) {
      sampleLight(probeAt.copy(pos).setY(pos.y + height), probe);
      uniforms.sky.value.copy(probe.sky);
      uniforms.ground.value.copy(probe.ground);
      uniforms.sun.value.copy(probe.sun);
      uniforms.fire.value.copy(probe.fire);
      uniforms.flash.value.copy(probe.flash);
      uniforms.sunDir.value.copy(probe.sunDirection);
      uniforms.fireDir.value.copy(probe.direction);
      uniforms.flashDir.value.copy(probe.flashDirection);
    },
    uniforms,
  };
}

const standing = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 base = modelMatrix[3].xyz;
    vec3 to = cameraPosition - base;
    vec3 side = normalize(vec3(to.z, 0., -to.x));
    vec2 size = vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz));
    vec3 w = base + side * position.x * size.x + vec3(0., 1., 0.) * position.y * size.y;
    gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
  }`;
const premultiplied = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;
/** 1×1, standing on its lower edge. */
const upright = () => new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);

/** Fire that turns to the camera. Scale it to its size in metres. */
export function flame(seed: number) {
  const uniforms = { time: { value: 0 }, seed: { value: seed }, heat: { value: 1 } };
  const material = new THREE.ShaderMaterial({
    ...premultiplied,
    uniforms,
    vertexShader: standing,
    fragmentShader: /* glsl */ `
      uniform float time, seed, heat;
      varying vec2 vUv;
      ${NOISE}
      void main() {
        vec2 p = vec2((vUv.x - .5) * 2., vUv.y);
        float t = time * 1.5 + seed * 13.;
        float sway = (fbm(vec3(p.x * 1.1, p.y * 1.7 - t, seed * 9.)) - .5) * (.25 + p.y * 1.1);
        float x = p.x + sway;
        float tongues = fbm(vec3(x * 3.2, p.y * 2.3 - t * 1.6, t * .35 + seed * 31.));
        float width = .62 * sqrt(max(0., 1. - p.y)) * smoothstep(-.03, .12, p.y);
        float body = 1. - abs(x) / max(.02, width);
        float f = body * .95 + (tongues - .5) * 1.7 - p.y * .62 - (1. - heat) * .55;
        float a = smoothstep(.02, .42, f);
        if (a < .01) discard;
        vec3 color = mix(vec3(.5, .035, .004), vec3(1.6, .36, .035), smoothstep(.1, .55, f));
        color = mix(color, vec3(2.3, 1.15, .34), smoothstep(.5, 1.05, f));
        gl_FragColor = vec4(color * a, a * .55);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(upright(), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  return { mesh, uniforms };
}

/** Black smoke over the place, seen over the walls from far away. */
export function smokeColumn(ember: number) {
  const uniforms = { time: { value: 0 }, ember: { value: ember }, show: { value: 0 } };
  const material = new THREE.ShaderMaterial({
    ...premultiplied,
    uniforms,
    vertexShader: standing,
    fragmentShader: /* glsl */ `
      uniform float time, ember, show;
      varying vec2 vUv;
      ${NOISE}
      void main() {
        float y = vUv.y;
        float lean = (fbm(vec3(y * 2.2 - time * .09, 4., 1.)) - .5) * y * 1.1;
        float x = (vUv.x - .5) * 2. + lean;
        float width = .1 + .62 * pow(y, .7);
        float n = fbm(vec3(x * 2.6 / (width + .25), y * 11. - time * .55, time * .07));
        float body = 1. - smoothstep(.25, 1., abs(x) / width + (n - .5) * 1.5);
        float a = body * smoothstep(0., .04, y) * pow(1. - y, .8) * .95 * show;
        if (a < .01) discard;
        vec3 color = mix(vec3(.03, .021, .019), vec3(.085, .05, .042), n);
        color += vec3(.95, .15, .02) * ember * smoothstep(.45, .8, n) * exp(-y * 5.);
        gl_FragColor = vec4(color * a, a);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(upright(), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return { mesh, uniforms };
}

/** On the ground: a ring of embers as far as the fire protects (rite 0), or a circle of blood (rite 1). */
export function groundMark(radius: number, rite: number) {
  const uniforms = { time: { value: 0 }, show: { value: 0 }, done: { value: 0 }, rite: { value: rite }, radius: { value: radius } };
  const material = new THREE.ShaderMaterial({
    ...premultiplied,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec2 vAt;
      void main() { vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: /* glsl */ `
      uniform float time, show, done, rite, radius;
      varying vec2 vAt;
      ${NOISE}
      float line(float d, float w) { return 1. - smoothstep(w * .5, w, abs(d)); }
      void main() {
        float d = length(vAt);
        float n = fbm(vec3(vAt * 1.9, 1.)), fine = fbm(vec3(vAt * 7., 2.));
        float a = atan(vAt.x, vAt.y);
        float rough = (n - .5) * .55;
        vec3 color; float cover;
        if (rite < .5) {
          float band = line(d - radius + rough, .34) * smoothstep(.4, .62, fine);
          // What is left to hold burns away around the circle.
          float left = step(done, fract(a / 6.2832 + .5));
          cover = band * .5;
          color = vec3(1.5, .24, .03) * band * (.12 + .7 * left) * (.7 + .3 * sin(time * 5. + n * 20.));
        } else {
          float w = .17 + .1 * fine;
          float s = line(d - radius + rough * .35, w) + line(d - radius * .72 + rough * .3, w * .7);
          float spoke = abs(sin(a * 3. + .9)) * d;
          s += line(spoke, w * .8) * step(.9, d) * step(d, radius * .72);
          s += line(abs(fract(a * 1.9099) - .5) * d * .5, w * .7) * step(radius * .74, d) * step(d, radius * .98);
          float pool = smoothstep(.72, .5, d / radius + (n - .5) * 1.1) * .55;
          cover = clamp(s * smoothstep(.22, .5, fine) + pool, 0., 1.) * .88;
          float lit = smoothstep(done * 1.1 + .05, done * 1.1 - .1, d / radius) * clamp(s, 0., 1.);
          color = vec3(.05, .003, .003) * cover + vec3(1.5, .16, .02) * lit * smoothstep(.42, .66, fine) * (.75 + .25 * sin(time * 6. + n * 30.));
        }
        if (cover < .01) discard;
        gl_FragColor = vec4(color * show, cover * show);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2.3, radius * 2.3).rotateX(-Math.PI / 2), material);
  mesh.renderOrder = 4;
  return { mesh, uniforms };
}

/** One rib or one splinter of skull, for what flies when a totem breaks. */
export const shardGeometry = () => longBone(V(0, -0.16, 0), V(0, 0.16, 0), 0.04);
