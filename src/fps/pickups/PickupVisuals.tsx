// Placeholder look: a spinning coloured cube per pickup (one draw call). Drops are small and blink before they go.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { clock, FRAME } from "../core/system";
import { pickups, type PickupKind } from "./pickups";

const COLORS: Record<PickupKind, THREE.Color> = {
  health: new THREE.Color("#3ddc84"),
  armor: new THREE.Color("#4aa8ff"),
  ammo: new THREE.Color("#ffb02e"),
  jaguar: new THREE.Color("#ff8a1f"),
  jade: new THREE.Color("#2ff0a0"),
  eclipse: new THREE.Color("#8a6bff"),
  blacksun: new THREE.Color("#ff3b2e"),
};
const MAX = 160;

export function PickupVisuals() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const tmp = useMemo(() => new THREE.Object3D(), []);
  useFrame(() => {
    const mesh = ref.current;
    if (!mesh) return;
    mesh.count = Math.min(MAX, pickups.length);
    for (let i = 0; i < mesh.count; i++) {
      const p = pickups[i];
      tmp.position.copy(p.pos).y += 0.55 + Math.sin(clock.time * 3 + p.id) * 0.08;
      tmp.rotation.y = clock.time * 2 + p.id;
      const left = p.life === undefined ? Infinity : p.life - (clock.time - p.bornAt);
      tmp.scale.setScalar(left < 3 && Math.sin(left * 16) < 0 ? 0.001 : p.life === undefined ? 1 : 0.55);
      tmp.updateMatrix();
      mesh.setMatrixAt(i, tmp.matrix);
      mesh.setColorAt(i, COLORS[p.kind]);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, FRAME.visuals);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, MAX]} frustumCulled={false}>
      <boxGeometry args={[0.4, 0.4, 0.4]} />
      <meshBasicMaterial />
    </instancedMesh>
  );
}
