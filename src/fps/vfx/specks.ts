// Small burning crumbs, one draw call: torn, soft and stretched along the way they move. For what rises from a
// pickup or flies off it. Put them again every frame.
import * as THREE from "three";

const MAX = 900;

export class Specks {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private n = 0;
  private at = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage);
  private path = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage);
  private tone = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3).setUsage(THREE.DynamicDrawUsage);

  constructor() {
    const plane = new THREE.PlaneGeometry(2, 2);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = plane.index;
    geometry.setAttribute("position", plane.getAttribute("position"));
    geometry.setAttribute("at", this.at);
    geometry.setAttribute("path", this.path);
    geometry.setAttribute("tone", this.tone);
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec4 at, path;
        attribute vec3 tone;
        varying vec2 p;
        varying vec3 vTone;
        varying float seed;
        void main() {
          p = position.xy;
          seed = path.w;
          vec4 view = viewMatrix * vec4(at.xyz, 1.);
          vec2 go = (viewMatrix * vec4(path.xyz, 0.)).xy;
          vec2 along = normalize(go + 1e-4);
          float least = -view.z * .0011;
          float r = max(at.w, least);
          vTone = tone * pow(min(1., at.w / least), 2.);
          view.xy += along * p.y * (r + .5 * length(go)) + vec2(along.y, -along.x) * p.x * r;
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 p;
        varying vec3 vTone;
        varying float seed;
        void main() {
          float a = atan(p.y, p.x);
          float rim = .74 + .16 * sin(a * 2. + seed * 50.) + .1 * sin(a * 3. + seed * 90.);
          float body = 1. - smoothstep(rim * .2, rim, length(p));
          gl_FragColor = vec4(vTone * body, 1.);
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
  }

  begin() {
    this.n = 0;
  }
  /** `way` is how far it smears (m); `seed` 0..1 gives its shape. */
  put(pos: THREE.Vector3, radius: number, way: THREE.Vector3, color: THREE.Color, heat: number, seed: number) {
    if (this.n >= MAX) return;
    this.at.setXYZW(this.n, pos.x, pos.y, pos.z, radius);
    this.path.setXYZW(this.n, way.x, way.y, way.z, seed);
    this.tone.setXYZ(this.n++, color.r * heat, color.g * heat, color.b * heat);
  }
  end() {
    this.mesh.geometry.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    for (const a of [this.at, this.path, this.tone]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.n * a.itemSize);
      a.needsUpdate = this.n > 0;
    }
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
