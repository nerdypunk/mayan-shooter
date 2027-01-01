// Placeholder viewmodel: plain boxes and two gloves.
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import type { ViewmodelDef, ViewmodelState } from "./types";

type V3 = [number, number, number];
function Box({ at, size, color, rot }: { at: V3; size: V3; color: string; rot?: V3 }) {
  return (
    <mesh position={at} rotation={rot}>
      <boxGeometry args={size} />
      <meshLambertMaterial color={color} />
    </mesh>
  );
}

function Model({ state }: { state: ViewmodelState }) {
  const bolt = useRef<Group>(null);
  const flash = useRef<Group>(null);
  useFrame(() => {
    if (bolt.current) bolt.current.position.z = Math.max(0, 1 - state.sinceFired / 0.08) * 0.05;
    if (flash.current) {
      flash.current.visible = state.sinceFired < 0.045;
      flash.current.rotation.z = state.shots * 1.9;
    }
  });
  return (
    <>
      <Box at={[0.2, -0.17, -0.42]} size={[0.075, 0.1, 0.42]} color="#4a4f55" />
      <Box at={[0.2, -0.15, -0.72]} size={[0.035, 0.035, 0.26]} color="#2b2e33" />
      <Box at={[0.2, -0.165, -0.64]} size={[0.06, 0.07, 0.1]} color="#6b5138" />
      <Box at={[0.2, -0.105, -0.46]} size={[0.025, 0.03, 0.2]} color="#2b2e33" />
      <Box at={[0.2, -0.085, -0.38]} size={[0.045, 0.03, 0.03]} color="#d9822b" />
      <Box at={[0.2, -0.27, -0.44]} size={[0.045, 0.14, 0.075]} color="#33373c" rot={[0.15, 0, 0]} />
      <group ref={bolt}>
        <Box at={[0.245, -0.14, -0.38]} size={[0.03, 0.025, 0.06]} color="#b8bcc2" />
      </group>
      <Box at={[0.2, -0.26, -0.26]} size={[0.09, 0.1, 0.1]} color="#7a5a3c" rot={[0.2, 0, 0]} />
      <Box at={[0.24, -0.33, -0.12]} size={[0.1, 0.1, 0.24]} color="#59636b" rot={[0.4, 0.15, 0]} />
      <Box at={[0.18, -0.23, -0.62]} size={[0.1, 0.08, 0.1]} color="#7a5a3c" />
      <Box at={[0.07, -0.32, -0.47]} size={[0.1, 0.1, 0.34]} color="#59636b" rot={[0.45, -0.55, 0]} />
      <group ref={flash} position={[0.2, -0.15, -0.9]} visible={false}>
        <mesh>
          <boxGeometry args={[0.16, 0.05, 0.05]} />
          <meshBasicMaterial color="#ffd479" />
        </mesh>
        <mesh>
          <boxGeometry args={[0.05, 0.16, 0.08]} />
          <meshBasicMaterial color="#fff3c8" />
        </mesh>
      </group>
    </>
  );
}

export const carbineView: ViewmodelDef = {
  weapon: "carbine",
  Component: Model,
  muzzle: [0.2, -0.15, -0.88],
  recoil: { back: 0.035, up: 0.022 },
};
