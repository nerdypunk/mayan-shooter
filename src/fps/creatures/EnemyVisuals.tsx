// Draws every live enemy: the creatures all together, the rest with the look registered for their kind.
import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { CharacterLayer } from "../../game/layers";
import { FRAME } from "../core/system";
import { enemies, enemyList } from "../enemies/enemies";
import type { Enemy } from "../enemies/types";
import { CREATURES } from "./registry";
import { inHerd, Swarm } from "./Creature";
import { contactShadows } from "./contact";

const MOST_SHADOWS = 128;
function Contacts() {
  const shadows = useMemo(() => contactShadows(MOST_SHADOWS), []);
  useEffect(() => () => shadows.mesh.dispose(), [shadows]);
  useFrame(() => {
    shadows.begin();
    for (const e of enemies) {
      if (e.def.flying || (!e.grounded && !e.passive) || shadows.mesh.count >= MOST_SHADOWS) continue;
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

/** Changes only when one with a component of its own comes or goes: a wave arriving doesn't wake React. */
const loners = () => enemies.reduce((ids, e) => (inHerd(e.def.kind) ? ids : `${ids},${e.id}`), "");

export function EnemyVisuals() {
  useSyncExternalStore(enemyList.subscribe, loners);
  return <>
    <Contacts />
    <Swarm />
    {enemies.map(e => !inHerd(e.def.kind) && <One key={e.id} enemy={e} />)}
  </>;
}
