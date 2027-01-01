// Applies the mood to the uniforms every world material shares.
import { useFrame } from "@react-three/fiber";
import { dayClock, tickDay } from "../../game/time";
import { shared } from "../../voxel/material";
import { mood } from "./mood";

export function LightingRig() {
  useFrame((_, dt) => {
    dayClock.t = mood.time;
    tickDay(dt);
    shared.fogDist.value = mood.fogDist;
  });
  return null;
}
