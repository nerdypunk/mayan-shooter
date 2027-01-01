// A fixed number of instances handed out in a ring: when it runs out, the oldest piece on the ground goes.
import { DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, type BufferGeometry, type Material } from "three";

const GONE = new Matrix4().makeScale(0, 0, 0);

/** Whoever holds slots. `evict` must give back everything it holds, in every pool. */
export interface Holder {
  evict(): void;
}

export class Pool {
  readonly mesh: InstancedMesh;
  private holders: (Holder | null)[];
  private head = 0;
  private dirty: InstancedBufferAttribute[] = [];

  constructor(geometry: BufferGeometry, material: Material, readonly size: number, extra: Record<string, number> = {}) {
    for (const [name, width] of Object.entries(extra))
      geometry.setAttribute(name, new InstancedBufferAttribute(new Float32Array(size * width), width));
    this.mesh = new InstancedMesh(geometry, material, size);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.holders = new Array(size).fill(null);
    for (const a of [this.mesh.instanceMatrix, ...Object.values(geometry.attributes)])
      if (a instanceof InstancedBufferAttribute) a.setUsage(DynamicDrawUsage);
  }

  /** First of `n` slots in a row. */
  take(holder: Holder, n = 1) {
    if (this.head + n > this.size) this.head = 0;
    const from = this.head;
    for (let i = from; i < from + n; i++) this.holders[i]?.evict();
    this.holders.fill(holder, from, from + n);
    this.head = from + n;
    this.mesh.count = Math.max(this.mesh.count, this.head);
    return from;
  }

  free(from: number, n = 1) {
    this.holders.fill(null, from, from + n);
    for (let i = from; i < from + n; i++) this.mesh.setMatrixAt(i, GONE);
    this.touch(this.mesh.instanceMatrix, from, n);
  }

  /** Uploads only what changed. */
  touch(a: InstancedBufferAttribute, from: number, n = 1) {
    if (!this.dirty.includes(a)) {
      this.dirty.push(a);
      a.needsUpdate = true;
    }
    const last = a.updateRanges[a.updateRanges.length - 1];
    if (last && last.start + last.count === from * a.itemSize) last.count += n * a.itemSize;
    else a.addUpdateRange(from * a.itemSize, n * a.itemSize);
  }
  /** Once per frame, before anything is written. */
  begin() {
    this.dirty.length = 0;
  }

  clear() {
    for (const h of this.holders) h?.evict();
    this.mesh.count = this.head = 0;
  }
}
