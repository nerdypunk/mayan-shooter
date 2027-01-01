// Draws every live enemy with the look registered for its kind.
import { useRef, useSyncExternalStore } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { CharacterLayer } from "../../game/layers";
import { FRAME } from "../core/system";
import { enemies, enemyList } from "../enemies/enemies";
import type { Enemy } from "../enemies/types";
import { CREATURES } from "./registry";
import { Swarm } from "./Creature";

function One({ enemy }: { enemy: Enemy }) {
  const ref = useRef<Group>(null);
  const look = CREATURES.find((c) => c.kind === enemy.def.kind) ?? CREATURES[0];
  useFrame(() => {
    ref.current?.position.copy(enemy.renderPos);
    if (ref.current) ref.current.rotation.y = enemy.yaw;
  }, FRAME.visuals);
  return (
    <group ref={ref} position={enemy.pos}>
      <CharacterLayer>
        <look.Component enemy={enemy} />
      </CharacterLayer>
    </group>
  );
}

export function EnemyVisuals() {
  useSyncExternalStore(enemyList.subscribe, enemyList.getVersion);
  const pack = enemies.filter(e => e.def.kind === "cria");
  return <>
    {pack.length > 0 && <CharacterLayer><Swarm pack={pack} /></CharacterLayer>}
    {enemies.map(e => e.def.kind !== "cria" && <One key={e.id} enemy={e} />)}
  </>;
}
