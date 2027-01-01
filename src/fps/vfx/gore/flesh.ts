// Shapes of what comes out of a body: lumps of meat, long bones and ribs. Smooth, wet and dark.
import {
  BufferAttribute, type BufferGeometry, CatmullRomCurve3, IcosahedronGeometry, LatheGeometry, ShaderMaterial, TubeGeometry, Vector2, Vector3,
} from "three";
import { lightGlsl, lightRows } from "./light";

/** A torn lump about 1 m across, longer than it is wide. */
export function lump() {
  const g = new IcosahedronGeometry(0.5, 3);
  const p = g.getAttribute("position") as BufferAttribute;
  const v = new Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = v.clone().normalize();
    const k =
      0.78 + 0.2 * Math.sin(n.x * 5.1 + 1.3) * Math.cos(n.y * 4.3 + n.z * 2) + 0.13 * Math.sin(n.z * 9.2 + n.x * 6) + 0.07 * Math.sin(n.y * 17 + n.x * 13);
    v.multiplyScalar(k).multiply(new Vector3(0.72, 0.6, 1.25));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  return smooth(g);
}

/** Icosahedrons come without shared corners: average the normals of corners in the same place. */
function smooth(g: BufferGeometry) {
  g.computeVertexNormals();
  const p = g.getAttribute("position"), n = g.getAttribute("normal");
  const sums = new Map<string, Vector3>();
  const key = (i: number) => `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
  for (let i = 0; i < p.count; i++) {
    const sum = sums.get(key(i)) ?? new Vector3();
    sums.set(key(i), sum.add(new Vector3().fromBufferAttribute(n as BufferAttribute, i)));
  }
  for (let i = 0; i < p.count; i++) {
    const s = sums.get(key(i))!.clone().normalize();
    n.setXYZ(i, s.x, s.y, s.z);
  }
  return g;
}

/** A long bone, 1 m along z, with its knuckles. */
export function longBone() {
  const half = [[0, 0.5], [0.05, 0.492], [0.082, 0.46], [0.088, 0.425], [0.07, 0.38], [0.048, 0.31], [0.038, 0.2], [0.034, 0.05]];
  const points = [...half.map(([r, y]) => new Vector2(r, -y)), ...half.reverse().map(([r, y]) => new Vector2(r, y))];
  const g = new LatheGeometry(points, 9);
  const p = g.getAttribute("position") as BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const end = Math.max(0, Math.abs(p.getY(i)) - 0.34) * 6;
    // Two knobs at each end, and a slight bow.
    p.setX(i, p.getX(i) * (1 + end * 0.75) + 0.05 * Math.cos(p.getY(i) * 3));
  }
  g.computeVertexNormals();
  return g.rotateX(Math.PI / 2);
}

/** A rib, about 1 m from end to end. */
export function rib() {
  const g = new TubeGeometry(
    new CatmullRomCurve3([[-0.05, -0.5], [0.16, -0.36], [0.3, -0.05], [0.25, 0.27], [0.06, 0.5]].map(([x, z]) => new Vector3(x - 0.14, 0, z))),
    14, 0.034, 6,
  );
  const p = g.getAttribute("position") as BufferAttribute;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * 1.7);
  g.computeVertexNormals();
  return g;
}

export const MEAT = 0, BONE = 1, CHAR = 2;

/** One material for all of them; `look` = light row, what it is made of, seed, how bloody. */
export const fleshMaterial = () =>
  new ShaderMaterial({
    uniforms: { probes: { value: lightRows } },
    vertexShader: /* glsl */ `
      attribute vec4 look;
      varying vec3 vLocal, vNormalW, vWorld;
      flat varying vec4 vLook;
      void main() {
        vLook = look;
        vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.);
        vec3 size = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vLocal = position * size;
        vNormalW = mat3(instanceMatrix) * (normal / max(size * size, vec3(1e-6)));
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vLocal, vNormalW, vWorld;
      flat varying vec4 vLook;
      ${lightGlsl}
      float hash(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
      float noise(vec3 p) {
        vec3 i = floor(p), f = fract(p);
        f = f * f * (3. - 2. * f);
        return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
      }
      void main() {
        vec3 p = vLocal + vLook.z * 17.;
        bool isBone = vLook.y > .5 && vLook.y < 1.5;
        // Fibres run along the piece.
        float fibre = noise(p * vec3(42., 42., 9.));
        float clot = noise(p * 13.);
        float fine = noise(p * 90.);
        float h = (isBone ? .15 * fibre + .3 * fine : .6 * fibre + .5 * clot + .2 * fine) * .012;
        vec3 n = normalize(vNormalW), dx = dFdx(vWorld), dy = dFdy(vWorld);
        vec3 r1 = cross(dy, n), r2 = cross(n, dx);
        float det = dot(dx, r1);
        n = normalize(abs(det) * n - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2));
        vec3 v = normalize(cameraPosition - vWorld);
        vec3 color;
        float wet;
        if (vLook.y > 1.5) {
          color = mix(vec3(.012, .009, .008), vec3(.07, .012, .009), smoothstep(.55, .8, clot));
          wet = .25;
        } else if (isBone) {
          color = mix(vec3(.34, .24, .14), vec3(.56, .46, .31), fibre * .6 + fine * .4);
          // Blood stays in the knuckles and runs in streaks.
          float blood = smoothstep(1. - vLook.w, 1.25 - vLook.w, clot * .75 + .35 * fibre);
          color = mix(color, vec3(.11, .008, .007), blood * .93);
          wet = .15 + .6 * blood;
        } else {
          color = mix(vec3(.05, .003, .005), vec3(.21, .014, .013), smoothstep(.2, .85, fibre * .6 + clot * .5));
          color = mix(color, vec3(.36, .2, .11), smoothstep(.72, .86, noise(p * vec3(24., 24., 7.) + 9.)) * .55);
          wet = .9;
        }
        vec3 shine;
        vec3 sum = lit(vLook.x, n, v, mix(14., 46., wet), shine);
        gl_FragColor = vec4(color * sum + shine * wet * .32, 1.);
        #include <colorspace_fragment>
      }`,
  });
