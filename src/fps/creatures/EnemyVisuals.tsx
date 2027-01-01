// Draws every live enemy with the look registered for its kind.
import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { CharacterLayer } from "../../game/layers";
import { FRAME } from "../core/system";
import { enemies, enemyList } from "../enemies/enemies";
import type { Enemy } from "../enemies/types";
import { CREATURES } from "./registry";
import { Swarm } from "./Creature";
import { contactShadows } from "./contact";

function Contacts({ capacity }: { capacity: number }) {
  const shadows = useMemo(() => contactShadows(capacity), [capacity]);
  useEffect(() => () => shadows.mesh.dispose(), [shadows]);
  useFrame(() => {
    shadows.begin();
    for (const e of enemies) {
      if (e.def.flying || (!e.grounded && !e.passive) || shadows.mesh.count >= capacity) continue;
      const { x, y, z } = e.renderPos;
      const scale = e.state === "dying" ? Math.max(0, 1 - e.stateTime / Math.max(.01, e.def.dyingTime)) : 1;
      shadows.add(x, y, z, e.def.radius * scale);
    }
    shadows.end();
  }, FRAME.visuals);
  return <primitive object={shadows.mesh} />;
}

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
    {enemies.length > 0 && <Contacts capacity={Math.max(48, enemies.length)} />}
    {pack.length > 0 && <CharacterLayer><Swarm pack={pack} /></CharacterLayer>}
    {enemies.map(e => e.def.kind !== "cria" && <One key={e.id} enemy={e} />)}
  </>;
}
