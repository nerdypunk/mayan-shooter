// Applies the mood to the uniforms every world material shares.
import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { dayClock, tickDay } from "../../game/time";
import { shared } from "../../voxel/material";
import { mood } from "./mood";
import { useQualityLevel } from "../../state/useGame";
import { Fires, type FireSite } from "./Fires";
import { Color, Vector4, type PerspectiveCamera } from "three";
import { airPass, lowTint } from "./Post";
import { look, stepMood } from "./waveMood";
import { createWeather } from "./weather";

const palette = {
  sunColor: new Color("#ed744a"),
  skyColor: new Color("#7a8caf"),
  groundColor: new Color("#403d62"),
};

export function LightingRig({ locations }: { locations?: FireSite[] }) {
  const low = useQualityLevel() === "low";
  const scene = useThree((s) => s.scene);
  const weather = useMemo(() => createWeather(low), [low]);
  useEffect(() => {
    if (!low) airPass.weather.add(weather.group);
    return () => {
      airPass.weather.clear();
      weather.dispose();
    };
  }, [weather, low]);
  useEffect(() => {
    // Strength as the world's materials have it (court/layout.ts).
    airPass.fires = (locations ?? []).map(([x, y, z, type]) => new Vector4(x, y + (type === "torch" ? 1.97 : 1.52), z, type === "torch" ? 14 : type === "jade" ? -36 : 21));
    // The air goes over the finished world, before the gun is drawn on top.
    scene.onAfterRender = (gl, _, camera) => airPass.draw?.(gl, camera as PerspectiveCamera);
    return () => void (scene.onAfterRender = () => {});
  }, [scene, locations]);
  useFrame(({ camera }, dt) => {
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
      stepMood(dt, camera);
      weather.update(camera.position);
      lowTint.visible = look.active;
    }
  });
  return (
    <>
      <fog attach="fog" args={["#874657", 36, 178]} />
      {low && <primitive object={weather.group} />}
      {low && <primitive object={lowTint} />}
      <Fires low={low} locations={locations} />
    </>
  );
}
