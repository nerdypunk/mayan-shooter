import { useEffect, useMemo } from "react";
import { ConvexHullCollider, CuboidCollider, RigidBody, TrimeshCollider } from "@react-three/rapier";
import { useFrame } from "@react-three/fiber";
import { Boundary } from "../../../world/Boundary";
import { registerLighting } from "../../lighting/probe";
import * as T from "three";
import { useQualityLevel } from "../../../state/useGame";
import { buildGreybox } from "../../../world/buildGreybox";
import { RAMP_GROUPS } from "../../../world/groups";
import { forest } from "./forest";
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
  group.add(
    instances([[36.8, -0.1, 166.4, 540, 0.2, 540]], mats.soil),
    new T.Mesh(trees.bark, mats.bark),
    new T.Mesh(trees.blades, mats.grass),
    new T.Mesh(trees.foliage, mats.crown),
  );
  return {
    group,
    update: mats.update,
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
