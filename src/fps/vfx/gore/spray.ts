// Blood in the air: smooth drops that stretch with their speed, in one draw call. Some of them are heavy:
// those look for the surface in their way and leave a stain on it.
import { DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from "three";
import { raycast } from "../../core/physics";
import { createLightProbe, sampleLight } from "../../lighting/probe";
import type { Stains } from "./stains";

const MAX = 640;
const GRAVITY = 15;

interface Drop {
  pos: Vector3;
  vel: Vector3;
  size: number;
  age: number;
  life: number;
  /** Half width of the stain it leaves (m); 0 = just for the eye. */
  stain: number;
  light: number;
}

const probe = createLightProbe();
const dir = new Vector3();

export class Spray {
  readonly mesh: Mesh;
  private geometry = new InstancedBufferGeometry();
  private a = new InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(DynamicDrawUsage) as InstancedBufferAttribute;
  private b = new InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(DynamicDrawUsage) as InstancedBufferAttribute;
  private drops: Drop[] = [];

  constructor(private stains: Stains) {
    const plane = new PlaneGeometry(2, 2);
    this.geometry.index = plane.index;
    this.geometry.setAttribute("position", plane.getAttribute("position"));
    this.geometry.setAttribute("a", this.a);
    this.geometry.setAttribute("b", this.b);
    this.geometry.instanceCount = 0;
    this.mesh = new Mesh(
      this.geometry,
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader: /* glsl */ `
          attribute vec4 a, b; // place and size; streak and light
          varying vec2 p;
          flat varying float vLight, vLong;
          void main() {
            vec3 seen = normalize(cameraPosition - a.xyz);
            float l = length(b.xyz);
            vec3 along = l > 1e-4 ? b.xyz / l : vec3(0., 1., 0.);
            vec3 side = cross(along, seen);
            float q = length(side);
            side = q > .05 ? side / q : normalize(cross(vec3(0., 1., .01), seen));
            vec3 top = cross(seen, side);
            vLong = 1. + l * q / a.w;
            p = position.xy;
            vLight = b.w;
            vec3 w = a.xyz + side * position.x * a.w + top * position.y * a.w * vLong;
            gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
          }`,
        fragmentShader: /* glsl */ `
          varying vec2 p;
          flat varying float vLight, vLong;
          void main() {
            // A drop with a tail: round in front, thin behind.
            float taper = mix(1., .28 + .72 * smoothstep(-1., .55, p.y), step(1.4, vLong));
            float r = length(vec2(p.x / taper, p.y));
            float edge = fwidth(r) + .05;
            float a = 1. - smoothstep(1. - edge * 1.6, 1., r);
            if (a < .02) discard;
            float glint = smoothstep(.45, .05, length(vec2(p.x / taper + .25, (p.y - .35) * 1.3)));
            vec3 c = mix(vec3(.26, .009, .008), vec3(.1, .003, .004), 1. - r * r) * vLight + vec3(.5, .32, .27) * glint * vLight * .22;
            gl_FragColor = vec4(c, a * .96);
            #include <colorspace_fragment>
          }`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
  }

  /**
   * `count` drops from `at`, going `dir` at `speed` within a cone (0 = a line, 1 = everywhere);
   * `heavy` of them stain what they hit, `stain` metres wide at most.
   */
  burst(at: Vector3, toward: Vector3 | null, cone: number, count: number, speed: number, size: number, heavy: number, stain: number) {
    const p = sampleLight(at, probe);
    const shade = (c: { r: number; g: number; b: number }) => (c.r + c.g + c.b) / 3;
    const light = 0.35 + shade(p.sky) + shade(p.sun) + shade(p.fire) * 1.3 + Math.min(1.5, shade(p.flash) * 0.4);
    for (let i = 0; i < count && this.drops.length < MAX; i++) {
      const vel = new Vector3().randomDirection();
      if (toward) vel.multiplyScalar(cone).add(toward).normalize();
      // Few fast ones in front, most of it slower behind: a jet, not a shell.
      const k = 0.25 + 0.75 * Math.random() ** 1.6;
      this.drops.push({
        pos: at.clone().addScaledVector(vel, Math.random() * 0.12),
        vel: vel.multiplyScalar(speed * k),
        size: size * (0.35 + 1.1 * Math.random() ** 3),
        age: 0,
        life: i < heavy ? 2.5 : 0.35 + Math.random() * 0.55,
        stain: i < heavy ? stain * (0.45 + Math.random() * 0.55) : 0,
        light,
      });
    }
  }

  step(dt: number) {
    const { drops } = this;
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.age += dt;
      d.vel.y -= GRAVITY * dt;
      const speed = d.vel.length();
      if (d.stain) {
        dir.copy(d.vel).divideScalar(speed || 1);
        const hit = raycast(d.pos, dir, speed * dt + 0.02);
        if (hit) {
          const straight = Math.abs(dir.dot(hit.normal));
          const wall = Math.abs(hit.normal.y) < 0.5;
          if (wall && d.stain > 0.22) this.stains.add("drip", hit.point, hit.normal, d.stain * 1.25, { spread: 5, long: 1.5 });
          else if (straight > 0.72) this.stains.add("splat", hit.point, hit.normal, d.stain);
          else this.stains.add("spray", hit.point, hit.normal, d.stain * 0.62, { toward: d.vel, long: Math.min(3, 1 / Math.max(0.3, straight)) });
          d.age = d.life;
        }
      }
      if (d.age >= d.life) {
        drops[i] = drops[drops.length - 1];
        drops.pop();
      } else d.pos.addScaledVector(d.vel, dt);
    }
  }

  /** `back` = seconds between what is drawn and the last step. */
  frame(back: number) {
    const { a, b, drops } = this;
    drops.forEach((d, i) => {
      const k = d.age / d.life;
      a.setXYZW(i, d.pos.x - d.vel.x * back, d.pos.y - d.vel.y * back, d.pos.z - d.vel.z * back, d.size * (d.stain ? 1 : Math.sqrt(1 - k * k)));
      const streak = Math.min(0.03, 0.22 / (d.vel.length() + 1));
      b.setXYZW(i, d.vel.x * streak, d.vel.y * streak, d.vel.z * streak, d.light);
    });
    this.geometry.instanceCount = drops.length;
    if (!drops.length) return;
    for (const x of [a, b]) {
      x.addUpdateRange(0, drops.length * 4);
      x.needsUpdate = true;
    }
  }
  get count() {
    return this.drops.length;
  }
  clear() {
    this.drops.length = 0;
  }
}
