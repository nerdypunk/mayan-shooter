import {
  DataTexture, DynamicDrawUsage, InstancedMesh, LinearFilter, Matrix4, MeshBasicMaterial, PlaneGeometry,
} from "three";

const n = 64;
const pixels = new Uint8Array(n * n * 4);
for (let y = 0; y < n; y++) {
  for (let x = 0; x < n; x++) {
    const distance = Math.hypot((x + .5) / n - .5, (y + .5) / n - .5) * 2;
    pixels[(x + n * y) * 4 + 3] = 220 * Math.pow(Math.max(0, 1 - distance * distance), 2);
  }
}
const mask = new DataTexture(pixels, n, n);
mask.minFilter = mask.magFilter = LinearFilter;
mask.needsUpdate = true;
const material = new MeshBasicMaterial({ map: mask, transparent: true, depthWrite: false });
const plane = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

export function contactShadows(capacity: number) {
  const mesh = new InstancedMesh(plane, material, capacity);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  const transform = new Matrix4();
  function add(x: number, y: number, z: number, radius: number) {
    if (radius <= 0) return;
    transform.makeScale(radius * 3.98, 1, radius * 3.98).setPosition(x, y + .018, z);
    mesh.setMatrixAt(mesh.count++, transform);
  }
  function begin() { mesh.count = 0; }
  function end() { mesh.instanceMatrix.needsUpdate = true; }
  return { mesh, begin, add, end };
}
