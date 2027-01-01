import { BufferGeometry, Color, Euler, Float32BufferAttribute, Mesh, Quaternion, ShaderMaterial, Vector3 } from "three";

export type Point = [number, number, number];
export const stone = "#c8b48a",
  cut = "#826b52",
  ash = "#544339",
  bone = "#ffe3a3";
export const gold = "#e49639",
  brass = "#99502a",
  rust = "#7d3120",
  red = "#be4026";
export const jade = "#127365",
  mint = "#37c59a",
  patina = "#104339";
export const steel = "#73818d",
  hotSteel = "#505264",
  iron = "#3b4250",
  black = "#1b1a24",
  glass = "#29223c";
export const leather = "#492721",
  hide = "#8a4830",
  seam = "#120e19";
export const plasma = "#4bffcb",
  ice = "#e1ffce",
  fire = "#ff6619",
  sun = "#ffcf46";

export const alloyLighting = {
  upDirection: { value: new Vector3(0, 1, 0) },
  skyLight: { value: new Color(0.64, 0.73, 0.88) },
  groundLight: { value: new Color(0.18, 0.12, 0.16) },
  radiance: { value: [new Color(0.92, 0.84, 0.68), new Color(0), new Color(0), new Color(0)] },
  toward: { value: [new Vector3(-0.55, 0.88, 0.18).normalize(), new Vector3(), new Vector3(), new Vector3()] },
};

export function alloy() {
  return new ShaderMaterial({
    uniforms: { ...alloyLighting, kick: { value: 0 }, light: { value: new Color(fire) }, heat: { value: 0 } },
    vertexShader: `
      attribute vec3 pigment;
      attribute vec2 finish;
      varying vec3 base, p, n, v;
      varying vec2 surface;
      void main(){
        base = pigment;
        p = position;
        surface = finish;
        vec4 local = vec4(position,1.);
        vec3 face = normal;
        #ifdef USE_INSTANCING
          local = instanceMatrix * local;
          face = mat3(instanceMatrix) * face;
        #endif
        vec4 eye = modelViewMatrix * local;
        n = normalize(normalMatrix * face);
        v = -eye.xyz;
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `
      varying vec3 base, p, n, v;
      varying vec2 surface;
      uniform float kick, heat;
      uniform vec3 light, upDirection, skyLight, groundLight;
      uniform vec3 radiance[4], toward[4];
      float hash(vec3 q) {
        q = fract(q * vec3(.1031,.103,.0973));
        q += dot(q, q.yzx + 33.33);
        return fract((q.x+q.y)*q.z);
      }
      void main(){
        vec3 N = normalize(n), V = normalize(v);
        float shine = surface.x;
        float worn = hash(floor(p*2.8));
        float grain = hash(floor(p*5.6));
        float freckle = smoothstep(.91, .99, worn);
        vec3 albedo = base * (.76 + .32*grain + .22*hash(floor(p*1.4)) - .34*freckle);
        vec3 fill = mix(groundLight, skyLight, dot(N,upDirection)*.5+.5);
        float rim = pow(max(0.,1.-abs(dot(N,V))),3.);
        vec3 rgb = albedo*max(fill,vec3(.042)) + fill*(.06+.4*shine)*rim;
        float gloss = shine*(.85+grain*.22);
        for (int i=0; i<4; i++) {
          vec3 L = toward[i], H = L+V;
          float diffuse = max(0.,dot(N,L));
          float spec = max(0.,dot(N,H)*inversesqrt(max(.0001,dot(H,H))));
          float wet = gloss*(pow(spec,23.)*.24 + pow(spec,110.)*.55);
          rgb += radiance[i]*(albedo*(.055+.945*diffuse) + wet*min(1.,8.*diffuse) + .19*gloss*rim*diffuse);
        }
        rgb += base*max(0.,surface.y) + light*kick*(.12+.74*max(0.,dot(N,normalize(vec3(-.3,.25,-1.)))));
        if(surface.y < 0.) {
          float h = heat*(.76+.22*grain+.12*cos(p.z*1.45));
          rgb = rgb*(1.-.96*h) + vec3(1.85*h,.135*h*h*h,.005*h);
        }
        gl_FragColor = vec4(rgb,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

const metals = new Set([gold, brass, steel, hotSteel, glass, iron, jade, mint, patina, red, rust]);
const lights = new Set([plasma, ice, fire, sun]);
const zAxis = new Vector3(0, 0, 1);

export class Casting {
  private positions: number[] = [];
  private pigments: number[] = [];
  private finish: number[] = [];
  private indices: number[] = [];

  private solid(center: Point, rings: Point[][], paint: string, rot: Quaternion) {
    const tint = new Color(paint);
    const offset = new Vector3(...center);
    const spec = metals.has(paint) ? 1 : paint === seam ? 0 : 0.12;
    const glow = paint === hotSteel ? -1 : lights.has(paint) ? 2.6 : 0;
    const face = (...points: Point[]) => {
      const idx = this.positions.length / 3;
      for (const point of points) {
        const pos = new Vector3(...point).applyQuaternion(rot).add(offset);
        this.positions.push(pos.x, pos.y, pos.z);
        this.pigments.push(tint.r, tint.g, tint.b);
        this.finish.push(spec, glow);
      }
      for (let i = 2; i < points.length; i++) this.indices.push(idx, idx + i - 1, idx + i);
    };
    face(...rings[0].slice().reverse());
    for (let r = 1; r < rings.length; r++) {
      const a = rings[r - 1],
        b = rings[r];
      for (let i = 0; i < a.length; i++) {
        const j = (i + 1) % a.length;
        face(a[i], a[j], b[j], b[i]);
      }
    }
    face(...rings[rings.length - 1]);
  }

  box(p: Point, size: Point, paint: string, cut = 0, angles: Point = [0, 0, 0]) {
    const [x, y, z] = size.map((a) => a / 2);
    const b = Math.min(cut, x * 0.92, y * 0.92);
    const ring = (d: number, s: number): Point[] =>
      b
        ? [
            [x - b, -y + s, d],
            [x - s, -y + b, d],
            [x - s, y - b, d],
            [x - b, y - s, d],
            [-x + b, y - s, d],
            [-x + s, y - b, d],
            [-x + s, -y + b, d],
            [-x + b, -y + s, d],
          ]
        : [
            [x, -y, d],
            [x, y, d],
            [-x, y, d],
            [-x, -y, d],
          ];
    const end = Math.min(z * 0.68, b * 0.62);
    const rings = b ? [ring(-z, end), ring(-z + end, 0), ring(z - end, 0), ring(z, end)] : [ring(-z, 0), ring(z, 0)];
    this.solid(p, rings, paint, new Quaternion().setFromEuler(new Euler(...angles)));
  }

  pipe(a: Point, b: Point, radius: number, paint: string, sides = 10, end = radius) {
    const dir = new Vector3(...b).sub(new Vector3(...a));
    const z = dir.length() / 2;
    const ring = (r: number, d: number): Point[] =>
      Array.from({ length: sides }, (_, i) => {
        const angle = ((i + 0.5) * 2 * Math.PI) / sides;
        return [Math.cos(angle) * r, Math.sin(angle) * r, d];
      });
    const center = new Vector3(...a).addScaledVector(dir, 0.5);
    this.solid(
      center.toArray(),
      [ring(radius, -z), ring(end, z)],
      paint,
      new Quaternion().setFromUnitVectors(zAxis, dir.normalize()),
    );
  }

  tube(x: number, y: number, front: number, back: number, r: number, paint: string, n = 12) {
    this.pipe([x, y, front], [x, y, back], r, paint, n);
  }

  mesh(material: ShaderMaterial) {
    const geo = new BufferGeometry();
    geo.setAttribute("position", new Float32BufferAttribute(this.positions, 3));
    geo.setAttribute("pigment", new Float32BufferAttribute(this.pigments, 3));
    geo.setAttribute("finish", new Float32BufferAttribute(this.finish, 2));
    geo.setIndex(this.indices);
    geo.computeVertexNormals();
    return new Mesh(geo, material);
  }
}
