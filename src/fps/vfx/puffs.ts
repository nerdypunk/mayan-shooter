// Fire, smoke and blood mist: soft, torn billboards in one draw call. Shots fly as a burning lump with
// a smoke trail; explosions and deaths throw the same stuff around. No cubes, nothing that looks like a toy.
import * as THREE from "three";

const MAX_PUFFS = 420;
interface Puff {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  size: number;
  grow: number;
  life: number;
  age: number;
  color: THREE.Color;
  /** 1 = burning, 0 = only smoke or mist. */
  heat: number;
  seed: number;
  alpha: number;
}

export class Puffs {
  readonly mesh: THREE.InstancedMesh;
  private list: Puff[] = [];
  private n = 0;
  private tone = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PUFFS * 4), 4);
  private look = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PUFFS * 4), 4);
  private o = new THREE.Object3D();

  constructor() {
    const plane = new THREE.PlaneGeometry(2, 2);
    plane.setAttribute("tone", this.tone.setUsage(THREE.DynamicDrawUsage));
    plane.setAttribute("look", this.look.setUsage(THREE.DynamicDrawUsage));
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      // Premultiplied: fire adds light, smoke covers, in the same quad.
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */ `
        attribute vec4 tone, look;
        varying vec2 p;
        varying vec4 vTone, vLook;
        void main() {
          p = position.xy;
          vTone = tone;
          vLook = look;
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 p;
        varying vec4 vTone, vLook;
        float hash(vec2 q) { return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 q) {
          vec2 i = floor(q), f = fract(q);
          f = f * f * (3. - 2. * f);
          return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y);
        }
        float fbm(vec2 q) { return noise(q) * .55 + noise(q * 2.3 + 7.) * .29 + noise(q * 5.1 + 3.) * .16; }
        void main() {
          float heat = vTone.w, seed = vLook.x, age = vLook.y, alpha = vLook.z, core = vLook.w;
          float r = length(p);
          float n = fbm(p * 2.1 + seed * 19. + vec2(0., -age * 2.4));
          float body = 1. - smoothstep(.3, .98, r + (n - .5) * 1.05);
          if (body < .01) discard;
          // Deep red at the skirts, the colour inside, pale only in the hottest threads.
          float t = clamp(body * 1.15 - (1. - heat) * .8 + (n - .5) * .7, 0., 1.);
          vec3 fire = mix(vec3(.05, .004, .002), vTone.rgb * .55, smoothstep(.25, .8, t)) * smoothstep(.1, .7, t);
          // Embers: thin bright threads through the smoke, not a glowing ball.
          float thread = smoothstep(.1, .0, abs(fbm(p * 3.4 + seed * 7. - vec2(0., age * 3.)) - .5)) * smoothstep(.3, .75, body);
          fire += vTone.rgb * vec3(2.3, 1.6, 1.1) * thread;
          // A lump of black glass rides inside a shot.
          float rock = core * (1. - smoothstep(.3, .46, r + (n - .5) * .5));
          float seam = smoothstep(.07, .0, abs(n - .5)) * rock;
          vec3 soot = mix(vTone.rgb * .12, vec3(.016, .012, .011), heat);
          float cover = body * alpha * mix(.9, .82, heat);
          cover = mix(cover, 1., rock);
          vec3 light = fire * heat * alpha * (1. - rock * .97) + vTone.rgb * seam * 1.3;
          gl_FragColor = vec4(soot * cover + light, cover);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.InstancedMesh(plane, material, MAX_PUFFS);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
  }

  /** One billboard, this frame only. */
  put(pos: THREE.Vector3, size: number, spin: number, color: THREE.Color, heat: number, seed: number, age: number, alpha: number, core = 0) {
    if (this.n >= MAX_PUFFS) return;
    const { o } = this;
    o.position.copy(pos);
    o.quaternion.copy(this.face);
    o.rotateZ(spin);
    o.scale.setScalar(size);
    o.updateMatrix();
    this.mesh.setMatrixAt(this.n, o.matrix);
    this.tone.setXYZW(this.n, color.r, color.g, color.b, heat);
    this.look.setXYZW(this.n++, seed, age, alpha, core);
  }

  throw(at: THREE.Vector3, count: number, speed: number, size: number, color: string, heat: number, life: number, alpha: number) {
    for (let i = 0; i < count && this.list.length < 240; i++)
      this.list.push({
        pos: at.clone(),
        vel: new THREE.Vector3().randomDirection().multiplyScalar(speed * (0.3 + Math.random() * 0.7)),
        size: size * (0.6 + Math.random() * 0.7),
        grow: 1.2 + Math.random(),
        life: life * (0.6 + Math.random() * 0.6),
        age: 0,
        color: new THREE.Color(color),
        heat,
        seed: Math.random(),
        alpha,
      });
  }

  /** One, going exactly this way. */
  add(at: THREE.Vector3, vel: THREE.Vector3, size: number, color: string, heat: number, life: number, alpha: number) {
    if (this.list.length >= 240) return;
    this.list.push({ pos: at.clone(), vel: vel.clone(), size, grow: 1.2 + Math.random(), life, age: 0, color: new THREE.Color(color), heat, seed: Math.random(), alpha });
  }

  private face = new THREE.Quaternion();
  begin(dt: number, camera: THREE.Camera) {
    this.n = 0;
    this.face.copy(camera.quaternion);
    for (let i = this.list.length - 1; i >= 0; i--) {
      const b = this.list[i];
      b.age += dt;
      if (b.age >= b.life) {
        this.list.splice(i, 1);
        continue;
      }
      const k = b.age / b.life;
      b.vel.multiplyScalar(Math.exp(-4 * dt));
      b.pos.addScaledVector(b.vel, dt);
      if (b.heat > 0) b.pos.y += 0.9 * k * dt;
      else b.pos.y -= 0.8 * dt;
      this.put(b.pos, b.size * (0.55 + b.grow * k), b.seed * 6 + k, b.color, b.heat * (1 - k) ** 1.6, b.seed, b.age, b.alpha * (1 - k) * Math.min(1, k * 9 + 0.3));
    }
  }
  end() {
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = this.tone.needsUpdate = this.look.needsUpdate = true;
  }
  clear() {
    this.list.length = 0;
  }
  dispose = () => {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
  };
}

/** One pool for everybody: shots, explosions, mist, embers of the landing marks. */
export const puffs = new Puffs();
