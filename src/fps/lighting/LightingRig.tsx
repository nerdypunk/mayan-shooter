// Applies the mood to the uniforms every world material shares.
import { useFrame } from "@react-three/fiber";
import { dayClock, tickDay } from "../../game/time";
import { shared } from "../../voxel/material";
import { mood } from "./mood";
import { useQualityLevel } from "../../state/useGame";
import { Fires, type FireSite } from "./Fires";
import { Color } from "three";

const palette = {
  sunColor: new Color("#ff8151"),
  skyColor: new Color("#8698bb"),
  groundColor: new Color("#45436a"),
  fogColor: new Color("#874657"),
  sunHaze: new Color("#ff7447"),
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
      shared.sunDirection.value.set(0.84, 0.44, 0.37).normalize();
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
