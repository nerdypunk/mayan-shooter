// Draws every live enemy with the look registered for its kind.
import { useRef, useSyncExternalStore } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { CharacterLayer } from "../../game/layers";
import { FRAME } from "../core/system";
import { enemies, enemyList } from "../enemies/enemies";
import type { Enemy } from "../enemies/types";
import { CREATURES } from "./registry";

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
  return enemies.map((e) => <One key={e.id} enemy={e} />);
}
