// The Copán scenery from CopánQuest, without its people, animals, quests and vehicles.
import { Suspense } from "react";
import { VoxelTerrain } from "../../voxel/VoxelTerrain";
import { Ambient } from "../../world/Ambient";
import { Boundary } from "../../world/Boundary";
import { Fence } from "../../world/Fence";
import { SiteColliders } from "../../world/Greybox";
import { JaguarStairMask } from "../../world/JaguarStairMask";
import { JaguarStatues } from "../../world/JaguarStatues";
import { Monuments } from "../../world/Monuments";
import { Rosalila } from "../../world/Rosalila";
import { Smoke } from "../../world/Smoke";
import { TerrainCollider } from "../../world/Terrain";
import { Torches } from "../../world/Torches";

/** Inside <Physics>. */
export function CopanColliders() {
  return (
    <>
      <TerrainCollider />
      <SiteColliders />
      <Boundary />
      <Suspense fallback={null}>
        <JaguarStatues />
        <JaguarStairMask />
      </Suspense>
    </>
  );
}

export function CopanScenery() {
  return (
    <>
      <VoxelTerrain />
      <Monuments />
      <Rosalila />
      <Fence />
      <Torches />
      <Smoke />
      <Ambient />
    </>
  );
}
