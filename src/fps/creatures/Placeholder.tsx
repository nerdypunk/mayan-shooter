// Neutral practice target: a grey post with a round target board. Swap it in registry.ts.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { createMonumentMaterial } from "../../voxel/material";
import { buildPixelModel, hex, solid, type FaceName } from "../../voxel/pixelModel";
import type { Tile } from "../../voxel/textures";
import { clock, FRAME } from "../core/system";
import type { Enemy } from "../enemies/types";
import type { CreatureDef } from "./types";

const GREY = hex("#6d747c");
const RINGS = [hex("#f4f1e8"), hex("#e2762a"), hex("#f4f1e8"), hex("#e2762a")];

let model: ReturnType<typeof buildPixelModel> | null = null;
const getModel = () =>
  (model ??= buildPixelModel([
    {
      size: [0.95, 0.95, 0.16],
      paint: (t: Tile, f: FaceName) => {
        solid(t, GREY, 0.06, 3);
        if (f !== "front" && f !== "back") return;
        const c = (t.w - 1) / 2;
        for (let y = 0; y < t.h; y++)
          for (let x = 0; x < t.w; x++) {
            const r = Math.hypot(x - c, y - c) / (t.w / 2);
            if (r < 0.95) t.set(x, y, RINGS[Math.min(3, Math.floor((1 - r) * 4.2))]);
          }
      },
    },
    { size: [0.16, 0.9, 0.12], paint: (t: Tile) => solid(t, GREY, 0.08, 5) },
    { size: [0.7, 0.1, 0.5], paint: (t: Tile) => solid(t, hex("#4a4f55"), 0.08, 7) },
  ]));

function Placeholder({ enemy }: { enemy: Enemy }) {
  const ref = useRef<Group>(null);
  const { geometries } = getModel();
  const material = useMemo(() => createMonumentMaterial(getModel().material.uniforms.map.value), []);
  useFrame(() => {
    const g = ref.current;
    if (!g) return;
    const { state, stateTime: t, action, actionTime, def } = enemy;
    material.uniforms.flash.value = Math.max(0, 1 - (clock.time - enemy.hurtAt) / 0.12, state === "staggered" ? 0.4 + 0.4 * Math.sin(t * 18) : 0);
    g.rotation.set(0, 0, 0);
    g.scale.setScalar(1);
    if (state === "spawning") g.scale.y = Math.min(1, t / def.spawnTime);
    if (state === "dying") {
      const k = Math.min(1, t / def.dyingTime);
      g.rotation.x = Math.min(1, k * 2.5) * 1.5;
      g.scale.setScalar(1 - k * k);
    } else if (action === "windup") g.rotation.x = Math.min(1, actionTime / 0.4) * 0.5;
    else if (action === "attack") g.rotation.x = -0.6 * Math.max(0, 1 - actionTime / 0.25);
    else if (action === "move") g.rotation.z = Math.sin(actionTime * 11) * 0.07;
  }, FRAME.visuals);
  return (
    <group ref={ref}>
      <mesh geometry={geometries[0]} material={material} position-y={1.4} />
      <mesh geometry={geometries[1]} material={material} position-y={0.5} />
      <mesh geometry={geometries[2]} material={material} position-y={0.05} />
    </group>
  );
}

export const placeholderLook: CreatureDef = { kind: "placeholder", Component: Placeholder };
