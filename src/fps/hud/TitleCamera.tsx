// While the title is up the camera drifts, so the world behind the logo is alive. Goes inside the <Canvas>.
// It only turns the camera after the player system has placed it: nothing in the game is written, and the
// first frame of play is back on the player's own view.
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Euler } from "three";
import { useSettings } from "../core/settings";
import { FRAME } from "../core/system";
import { player } from "../player/player";
import { getScreen } from "./state";

const euler = new Euler(0, 0, 0, "YXZ");

export function TitleCamera() {
  const t = useRef(0);
  useFrame(({ camera }, dt) => {
    if (getScreen() !== "title" || useSettings.getState().reducedMotion) return;
    t.current += Math.min(dt, 0.1);
    const s = t.current;
    camera.quaternion.setFromEuler(euler.set(player.pitch + 0.07 + Math.sin(s * 0.13) * 0.025, player.yaw + Math.sin(s * 0.08) * 0.2, Math.sin(s * 0.05) * 0.012));
    camera.position.y += 0.5 + Math.sin(s * 0.11) * 0.25;
    camera.updateMatrixWorld();
  }, (FRAME.systems + FRAME.visuals) / 2);
  return null;
}
