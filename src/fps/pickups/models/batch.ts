import {
  BoxGeometry, Color, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Matrix4,
  Object3D, Vector3,
} from "three";
import { roughness, skin } from "../../creatures/skin";
import { contactShadows } from "../../creatures/contact";
import { Specks } from "../../vfx/specks";
import { createLightProbe, sampleLight } from "../../lighting/probe";

export const red = 0xad101e, blood = 0x570823, coal = 0x210f1a, scar = 0xed5342;
export const jade = 0x02716c, mint = 0x03ffbc, fire = 0xff4705, honey = 0xffb518;
export const sides = [-1, 1];
export { bone, shade, glass, pit, gold, bronze, slate } from "../../creatures/skin";

const capacity = 12288;
const cube = new Object3D();
const origin = new Object3D();
const matrix = new Matrix4();
const tint = new Color();
const probe = createLightProbe();
const at = new Vector3();
const way = new Vector3();

export class Batch {
  group = new Group();
  mesh = new InstancedMesh(new BoxGeometry(), skin, capacity);
  finish = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
  shadows = contactShadows(160);
  specks = new Specks();
  light = new Color();
  far = false;
  glow = 1;

  constructor() {
    const { mesh, finish } = this;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.geometry.setAttribute("finish", finish.setUsage(DynamicDrawUsage));
    mesh.setColorAt(0, tint);
    mesh.instanceColor!.setUsage(DynamicDrawUsage);
    this.group.add(mesh, this.shadows.mesh, this.specks.mesh);
  }

  begin() {
    this.mesh.count = 0;
    this.shadows.begin();
    this.specks.begin();
  }

  place(pos: Vector3, yaw: number, size: number, rise: number, far: boolean, glow: number, tilt = 0, pivot = 0) {
    this.far = far;
    this.glow = glow;
    origin.position.copy(pos).y += rise;
    origin.rotation.set(tilt, yaw, 0, "YXZ");
    origin.position.y += pivot * size;
    origin.translateY(-pivot * size);
    origin.scale.setScalar(.055 * size);
    origin.updateMatrix();
    at.copy(pos).y += rise + (pivot || .48) * size;
    sampleLight(at, probe);
    this.light.copy(probe.sky).add(probe.ground).add(probe.sun.multiplyScalar(.46))
      .add(probe.fire.multiplyScalar(.51)).add(probe.flash.multiplyScalar(.74)).addScalar(.24);
  }

  box(color: number, x: number, y: number, z: number, w: number, h: number, d: number,
      roll = 0, pitch = 0, yaw = 0, emission = 0) {
    if (this.mesh.count >= capacity || (this.far && !emission && Math.max(w * h, h * d, d * w) < 6)) return;
    cube.position.set(x, y, z);
    cube.rotation.set(pitch, yaw, roll, "YXZ");
    cube.scale.set(w, h, d);
    cube.updateMatrix();
    matrix.multiplyMatrices(origin.matrix, cube.matrix);
    const i = this.mesh.count++;
    this.mesh.setMatrixAt(i, matrix);
    tint.setHex(color);
    if (!emission) tint.multiply(this.light);
    this.mesh.setColorAt(i, tint);
    this.finish.setXYZW(i, roughness(color), emission ? emission * this.glow : .26, x * .31 + y * .19 + z, 0);
  }

  /** A burning crumb in the same units as `box`; the second point is how far it smears. */
  ember(color: number, x: number, y: number, z: number, r: number, heat: number, seed: number, dx = 0, dy = 0, dz = 0) {
    at.set(x, y, z).applyMatrix4(origin.matrix);
    way.set(x + dx, y + dy, z + dz).applyMatrix4(origin.matrix).sub(at);
    this.specks.put(at, r * .055, way, tint.setHex(color), heat * this.glow, seed);
  }

  ring(color: number, y: number, z: number, r: number, w: number, depth: number, count: number,
       turn = 0, emission = 0, gap = 1) {
    for (let i = 0; i < count; i++) {
      const a = i * Math.PI * 2 / count + turn;
      this.box(color, Math.cos(a) * r, y + Math.sin(a) * r, z, w, r * Math.tan(Math.PI / count) * 2 * gap, depth, a, 0, 0, emission);
    }
  }

  end() {
    const { mesh } = this;
    for (const attr of [mesh.instanceMatrix, mesh.instanceColor!, this.finish]) {
      attr.clearUpdateRanges();
      if (!mesh.count) continue;
      attr.addUpdateRange(0, attr.itemSize * mesh.count);
      attr.needsUpdate = true;
    }
    this.shadows.end();
    this.specks.end();
  }

  dispose = () => {
    this.mesh.dispose();
    this.mesh.geometry.dispose();
    this.shadows.mesh.dispose();
    this.specks.dispose();
  };
}
