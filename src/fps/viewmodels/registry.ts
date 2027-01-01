import { createElement, useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { FRAME } from "../core/system";
import { makeWeapon, muzzleAtRest, specs, weapons, type ModelId } from "./rig";
import type { ViewmodelDef } from "./types";

function register(weapon: ModelId): ViewmodelDef {
  const { back, up } = specs[weapon];
  const recoil = { back, up };
  return {
    weapon,
    muzzle: muzzleAtRest(weapon),
    recoil,
    Component({ state }) {
      const model = useMemo(() => makeWeapon(weapon, recoil), []);
      useEffect(() => model.dispose, [model]);
      useFrame(({ size }) => {
        if (state.weapon !== weapon) return;
        model.animate({
          time: state.sinceDrawn,
          speed: state.run * 8,
          shotAge: state.sinceFired,
          shots: state.shots,
          spin: state.spin,
          heat: state.heat,
          lowered: state.lowered,
          finisher: state.finisher,
          aspect: size.width / size.height,
        });
      }, FRAME.visuals + 0.01);
      return createElement("primitive", { object: model.root });
    },
  };
}

export const VIEWMODELS = weapons.map(register);
