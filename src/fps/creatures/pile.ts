import {
  Color, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, type Material,
} from "three";
import { bough, limb, skin, twig } from "./skin";

/** From the roundest to the plainest. */
const SHAPES = [limb, bough, twig];

/** The pieces of one shape, on their way to the graphics card. */
function layer(shape: typeof limb, material: Material, capacity: number) {
  const mesh = new InstancedMesh(shape.clone(), material, capacity);
  const finish = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
  // No size at all: what is drawn before the first creature comes only gets the shaders ready.
  mesh.instanceMatrix.array.fill(0);
  mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
  mesh.geometry.setAttribute("finish", finish);
  const streams = [mesh.instanceMatrix, mesh.instanceColor, finish];
  for (const s of streams) s.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  return { mesh, streams, capacity };
}

/**
 * Every piece of every creature that shares it, in one draw call per shape however many there are: the
 * full round shape for what is large on screen, plainer ones for the rest. It grows by itself and throws nothing away.
 */
export class Pile {
  readonly group = new Group();
  private layers;
  private warming = 3;

  constructor(private material: Material = skin, capacity = 1024) {
    this.layers = SHAPES.map(shape => layer(shape, material, capacity));
    for (const { mesh } of this.layers) this.group.add(mesh);
  }

  get meshes() { return this.layers.map(l => l.mesh); }

  begin() { for (const { mesh } of this.layers) mesh.count = 0; }

  /** `shape` is the place in SHAPES; `a` to `d` are the piece's `finish` (see skin.ts). */
  put(shape: number, place: Matrix4, color: Color, a: number, b: number, c: number, d: number) {
    let l = this.layers[shape];
    if (l.mesh.count === l.capacity) l = this.grow(shape);
    const i = l.mesh.count++;
    const [matrix, tint, finish] = l.streams;
    matrix.array.set(place.elements, i * 16);
    tint.setXYZ(i, color.r, color.g, color.b);
    finish.setXYZW(i, a, b, c, d);
  }

  private grow(k: number) {
    const old = this.layers[k], next = layer(SHAPES[k], this.material, old.capacity * 2);
    old.streams.forEach((s, i) => next.streams[i].array.set(s.array));
    next.mesh.count = old.mesh.count;
    next.mesh.castShadow = old.mesh.castShadow;
    next.mesh.receiveShadow = old.mesh.receiveShadow;
    this.drop(old.mesh);
    this.group.add(next.mesh);
    return this.layers[k] = next;
  }

  end() {
    const warm = this.warming-- > 0;
    for (const { mesh, streams } of this.layers) {
      if (warm) mesh.count ||= 1;
      mesh.visible = mesh.count > 0;
      // Only what is in use goes to the graphics card.
      if (mesh.visible) for (const s of streams) {
        s.clearUpdateRanges();
        s.addUpdateRange(0, mesh.count * s.itemSize);
        s.needsUpdate = true;
      }
    }
  }

  private drop(mesh: InstancedMesh) {
    this.group.remove(mesh);
    mesh.geometry.dispose();
    mesh.dispose();
  }
  dispose = () => { for (const { mesh } of this.layers) this.drop(mesh); };
}
