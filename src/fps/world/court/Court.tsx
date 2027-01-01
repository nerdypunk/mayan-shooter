import { useEffect, useMemo } from "react";
import { ConvexHullCollider, CuboidCollider, RigidBody, TrimeshCollider } from "@react-three/rapier";
import { useFrame } from "@react-three/fiber";
import { Boundary } from "../../../world/Boundary";
import { registerLighting } from "../../lighting/probe";
import * as T from "three";
import { useQualityLevel } from "../../../state/useGame";
import { buildGreybox } from "../../../world/buildGreybox";
import { RAMP_GROUPS } from "../../../world/groups";
import { forest, groundCover } from "./forest";
import { instances, masonry, visibility, sources, rubble } from "./layout";
import { materials } from "./materials";
import { leaves, terrainTextures } from "./textures";

function makeCourt(low: boolean) {
  const { blocks, coping } = masonry();
  const trees = forest(low);
  const textures = { ...terrainTextures(), leaves: leaves(), field: visibility(blocks, trees.crowns) };
  const mats = materials(textures, low);
  const group = new T.Group();
  group.name = "Court";
  const zones = new Map<number, typeof blocks>();
  for (const slab of blocks.concat(coping, rubble(low))) {
    const id = Math.floor(slab[0] / 40) + 32 * Math.floor(slab[2] / 40);
    if (!zones.has(id)) zones.set(id, []);
    zones.get(id)!.push(slab);
  }
  for (const batch of zones.values()) group.add(instances(batch, mats.stone));
  group.add(instances([[25, -0.1, 160, 660, 0.2, 760]], mats.soil));
  const vegetation: { mesh: T.Mesh; reach: number; center: T.Vector3; full: number }[] = [];
  function plant(tiles: T.BufferGeometry[], material: T.Material, range: number) {
    for (const geometry of tiles) {
      const mesh = new T.Mesh(geometry, material);
      if (!geometry.boundingSphere) geometry.computeBoundingSphere();
      const { center, radius } = geometry.boundingSphere!;
      const full = geometry instanceof T.InstancedBufferGeometry ? geometry.instanceCount : 0;
      vegetation.push({ mesh, center, reach: (range + radius) ** 2, full });
      group.add(mesh);
    }
  }
  plant(trees.bark, mats.bark, low ? 125 : 185);
  plant(trees.blades, mats.grass, low ? 32 : 58);
  plant(trees.foliage, mats.crown, low ? 310 : 485);
  const [chips, grass, ferns, heaps] = groundCover(textures.field, trees.grass, trees.fern, low, blocks);
  for (const stones of [chips, heaps]) plant(stones, mats.chips, low ? 15 : 31);
  for (const plants of [grass, ferns]) plant(plants, mats.cover, low ? 15 : 31);
  return {
    group,
    update(p: T.Vector3) {
      mats.update(p);
      for (const v of vegetation) {
        const d = p.distanceToSquared(v.center);
        v.mesh.visible = d < v.reach;
        // Far tiles draw a part of their plants: they were scattered at random, so any part covers the tile.
        const g = v.mesh.geometry as T.InstancedBufferGeometry;
        if (v.full) g.instanceCount = Math.ceil(v.full * (d < 16 ** 2 ? 1 : d < 25 ** 2 ? 0.42 : 0.19));
      }
    },
    register: () => registerLighting(textures.field.image.data as Uint8Array, sources),
    dispose() {
      group.traverse((obj) => {
        if (obj instanceof T.Mesh) obj.geometry.dispose();
        if (obj instanceof T.InstancedMesh) obj.dispose();
      });
      for (const mat of Object.values(mats)) if (mat instanceof T.Material) mat.dispose();
      for (const tex of Object.values(textures)) tex.dispose();
    },
  };
}

export function Court() {
  const low = useQualityLevel() === "low";
  const world = useMemo(() => makeCourt(low), [low]);
  useEffect(() => world.dispose, [world]);
  useEffect(world.register, [world]);
  useFrame(({ camera }) => world.update(camera.position));
  return <primitive object={world.group} />;
}

export function CourtColliders() {
  const g = useMemo(buildGreybox, []);
  return (
    <>
      <Boundary />
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider position={[36.8, -0.5, 166.4]} args={[260, 0.5, 260]} />
        {g.cuboids.map((c, i) => (
          <CuboidCollider key={`c${i}`} args={c.halfExtents} position={c.position} rotation={c.rotation} />
        ))}
        {g.ruins.map((r, i) => (
          <TrimeshCollider key={`t${i}`} args={[r.vertices, r.indices]} />
        ))}
        {g.ramps.map((pts, i) => (
          <ConvexHullCollider key={`r${i}`} args={[pts]} collisionGroups={RAMP_GROUPS} />
        ))}
      </RigidBody>
    </>
  );
}
