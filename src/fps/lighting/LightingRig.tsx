// Applies the mood to the uniforms every world material shares.
import { useFrame } from "@react-three/fiber";
import { dayClock, tickDay } from "../../game/time";
import { shared } from "../../voxel/material";
import { mood } from "./mood";
import { useQualityLevel } from "../../state/useGame";
import { Fires, type FireSite } from "./Fires";
import { Color } from "three";

const palette = {
  sunColor: new Color("#ed744a"),
  skyColor: new Color("#7a8caf"),
  groundColor: new Color("#403d62"),
  fogColor: new Color("#814252"),
  sunHaze: new Color("#f76b41"),
};

export function LightingRig({ locations }: { locations?: FireSite[] }) {
  const low = useQualityLevel() === "low";
  useFrame((_, dt) => {
    dayClock.t = mood.time;
    tickDay(dt);
    shared.fogDist.value = mood.fogDist;
    shared.eclipse.value = !!mood.eclipse;
    shared.lowCost.value = low;
    if (mood.eclipse) {
      shared.sunDirection.value.set(1, 0.538, 0.19).normalize();
      shared.sunColor.value.copy(palette.sunColor);
      shared.skyColor.value.copy(palette.skyColor);
      shared.groundColor.value.copy(palette.groundColor);
      shared.fogColor.value.copy(palette.fogColor);
      shared.sunHaze.value.copy(palette.sunHaze);
    }
  });
  return (
    <>
      <fog attach="fog" args={["#874657", 36, 178]} />
      <Fires low={low} locations={locations} />
    </>
  );
}
