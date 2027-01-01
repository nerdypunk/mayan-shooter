import { useEffect, useLayoutEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { Color, type ColorRepresentation, type Vector3 } from "three";
import { on } from "../core/events";
import { clock, FRAME } from "../core/system";
import { pickups } from "./pickups";
import { type Goal, PickupDisplay } from "./models/display";

let objective: Goal | undefined;

export function ObjectiveModel({ pos, color }: { pos: Vector3; color: ColorRepresentation }) {
  useLayoutEffect(() => {
    const item = { pos, color: new Color(color).getHex(), bornAt: clock.time };
    objective = item;
    return () => {
      if (objective === item) objective = undefined;
    };
  }, [pos, color]);
  return null;
}

export function PickupVisuals() {
  const display = useMemo(() => new PickupDisplay(), []);
  useEffect(() => {
    const take = on("pickup:taken", e => display.take(e, clock.time));
    const takeGoal = on("survival:taken" as keyof import("../core/events").GameEvents, () => {
      if (objective) display.burst(objective.pos, objective.color, clock.time, 3);
    });
    const reset = on("session:reset", () => display.reset());
    return () => {
      reset();
      take();
      takeGoal();
      display.batch.dispose();
    };
  }, [display]);
  useFrame(({ camera }) => display.draw(pickups, clock.time, camera, objective), FRAME.visuals);
  return <primitive object={display.batch.group} />;
}
