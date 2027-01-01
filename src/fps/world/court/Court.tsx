import { useEffect, useMemo } from "react";
import { ConvexHullCollider, CuboidCollider, CylinderCollider, RigidBody, TrimeshCollider } from "@react-three/rapier";
import * as T from "three";
import { useQualityLevel } from "../../../state/useGame";
import { buildGreybox } from "../../../world/buildGreybox";
import { RAMP_GROUPS } from "../../../world/groups";
import { forest, trees } from "./forest";
import { fires, instances, masonry, visibility, slopes } from "./layout";
import { materials } from "./materials";
import { leaves, terrainTextures } from "./textures";

function makeCourt(low: boolean) {
  const { blocks, coping } = masonry();
  const trees = forest(low);
  const textures = { ...terrainTextures(), leaves: leaves(), field: visibility(blocks, trees.crowns) };
  const mats = materials(textures, low);
  const group = new T.Group();
  group.name = "Court";
  group.add(
    instances(blocks.concat(coping), mats.stone),
    instances([[36.8, -0.1, 166.4, 540, 0.2, 540]], mats.soil),
    new T.Mesh(trees.bark, mats.bark),
    new T.Mesh(trees.blades, mats.grass),
    new T.Mesh(trees.foliage, mats.crown),
  );
  return {
    group,
    dispose() {
      group.traverse((obj) => {
        if (obj instanceof T.Mesh) obj.geometry.dispose();
        if (obj instanceof T.InstancedMesh) obj.dispose();
      });
      for (const mat of Object.values(mats)) mat.dispose();
      for (const tex of Object.values(textures)) tex.dispose();
    },
  };
}

export function Court() {
  const low = useQualityLevel() === "low";
  const world = useMemo(() => makeCourt(low), [low]);
  useEffect(() => world.dispose, [world]);
  return <primitive object={world.group} />;
}

export function CourtColliders() {
  const g = useMemo(buildGreybox, []);
  return (
    <RigidBody type="fixed" colliders={false}>
      <CuboidCollider position={[36.8, -0.5, 166.4]} args={[140, 0.5, 140]} />
      {g.cuboids.map((c, i) => (
        <CuboidCollider key={`c${i}`} args={c.halfExtents} position={c.position} rotation={c.rotation} />
      ))}
      {g.ruins.map((r, i) => (
        <TrimeshCollider key={`t${i}`} args={[r.vertices, r.indices]} />
      ))}
      {g.ramps.map((pts, i) => (
        <ConvexHullCollider key={`r${i}`} args={[pts]} collisionGroups={RAMP_GROUPS} />
      ))}
      {trees.map(([x, z, h], i) => (
        <CylinderCollider key={`tree${i}`} position={[x, h * 0.28, z]} args={[h * 0.28, h * 0.038]} />
      ))}
      {slopes.map(({ id, position: [x, , z], size: [w, , d], rotation }) => {
        const reach = (w * Math.cos(rotation![2])) / 2;
        const sign = Math.sign(x - 36.8);
        const points = [];
        for (const end of [z - d / 2, z + d / 2]) {
          points.push(x - sign * reach, 0, end, x + sign * reach, 0, end, x + sign * reach, 3, end);
        }
        return <ConvexHullCollider key={id} args={[new Float32Array(points)]} />;
      })}
      {fires.slice(0, 4).map(([x, y, z], i) => (
        <CuboidCollider key={`f${i}`} position={[x, y + 0.56, z]} args={[0.4, 0.56, 0.4]} />
      ))}
      {[133, 201].map((z) => (
        <CuboidCollider key={z} position={[36.8, 8, z]} args={[36, 10, 0.5]} />
      ))}
      {[5, 66].map((x) => (
        <CuboidCollider key={x} position={[x, 8, 167]} args={[0.5, 10, 36]} />
      ))}
    </RigidBody>
  );
}
