import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useGame } from "../../../state/useGame";
import { LAYER_CHARACTERS } from "../../../game/layers";
import { shared } from "../../../voxel/material";
import { setPhase } from "../../core/session";
import { useSettings } from "../../core/settings";
import { FRAME } from "../../core/system";
import { installInput, play } from "../../player/input";
import { player, teleportPlayer } from "../../player/player";
import { WEAPONS, STARTING_WEAPONS } from "../../weapons/registry";
import { axis, sources } from "./layout";
import { addEmitter } from "../../audio/live";
import { PLAYER_SPAWN, SPAWN_YAW } from "../../../world/siteData";
import { SYSTEMS } from "../../core/systems";
import { arenaSystem } from "../../arenas/arenaSystem";
import { encounterSystem } from "../../encounters/encounters";

const params = new URLSearchParams(location.search);
export const tour = ["start", "plaza", "acropolis", "court", "pyramid", "tour", "rosalila"].some((key) =>
  params.has(key),
);
if (tour)
  for (const system of [arenaSystem, encounterSystem]) {
    const i = SYSTEMS.indexOf(system);
    if (i >= 0) SYSTEMS.splice(i, 1);
  }
if (params.has("low")) useGame.getState().setQuality("low");
else if (tour) useGame.getState().setQuality("high");
if (tour) useSettings.setState({ fov: 54 });
if (STARTING_WEAPONS[0] === "carbine") {
  WEAPONS.push({ ...WEAPONS[0], id: "jaguar" });
  STARTING_WEAPONS[0] = "jaguar";
}

export function Controls() {
  const canvas = useThree((s) => s.gl.domElement);
  const camera = useThree((s) => s.camera);
  const stats = useRef({ frames: 0, elapsed: 0 });
  useEffect(() => {
    camera.layers.enable(LAYER_CHARACTERS);
    const home = () => {
      if (params.has("start")) teleportPlayer(...PLAYER_SPAWN, SPAWN_YAW);
      else if (params.has("rosalila")) {
        teleportPlayer(63, 12.93, 316, -2.53);
        player.pitch = 0.26;
      } else if (params.has("plaza")) teleportPlayer(-43, 0.93, 68, -0.94);
      else if (params.has("acropolis")) teleportPlayer(75, 12.93, 249, Math.PI);
      else if (params.has("court")) {
        teleportPlayer(axis, 0.93, 145.4, Math.PI);
        player.pitch = 0.044;
      } else {
        teleportPlayer(19.8, 0.93, 204, -Math.PI / 2);
        player.pitch = 0.173;
      }
    };
    if (tour) {
      home();
      setPhase("playing");
    }
    const detach = sources.map((pos) => addEmitter({ sound: "ambient.fire", pos }));
    const remove = installInput(canvas);
    const capture = (event: MouseEvent) => {
      if (tour && !document.pointerLockElement) {
        event.stopPropagation();
        play();
      }
    };
    const guard = (e: MouseEvent) => {
      if (!document.pointerLockElement && !e.buttons) e.stopImmediatePropagation();
    };
    const keys = (e: KeyboardEvent) => {
      if (tour && e.code === "Home") home();
      if (e.code === "F2") {
        e.preventDefault();
        const state = useGame.getState();
        state.setQuality(state.quality === "low" ? "high" : "low");
      }
    };
    canvas.addEventListener("mousedown", capture);
    window.addEventListener("mousemove", guard, true);
    window.addEventListener("keydown", keys);
    return () => {
      remove();
      detach.forEach((fn) => fn());
      canvas.removeEventListener("mousedown", capture);
      window.removeEventListener("mousemove", guard, true);
      window.removeEventListener("keydown", keys);
    };
  }, [canvas, camera]);
  useFrame((_, dt) => {
    shared.time.value += dt;
  });
  useFrame(({ gl }, dt) => {
    const c = stats.current;
    c.frames++;
    c.elapsed += dt;
    if (c.elapsed < 0.55) return;
    const out = document.getElementById("frametime");
    if (out) {
      const low = useGame.getState().quality === "low";
      const q = useGame.getState().lang === "es" ? (low ? "Baja" : "Alta") : low ? "Low" : "High";
      out.textContent = `${((1000 * c.elapsed) / c.frames).toFixed(1)} ms  ·  F2 ${q}`;
      out.dataset.triangles = String(gl.info.render.triangles);
      out.dataset.draws = String(gl.info.render.calls);
    }
    c.frames = c.elapsed = 0;
  }, FRAME.render + 0.1);
  return null;
}

export function FrameTime() {
  return (
    <output
      id="frametime"
      style={{
        position: "fixed",
        zIndex: 25,
        right: 12,
        top: 10,
        pointerEvents: "none",
        color: "#fbecd7",
        opacity: 0.8,
        font: "12px monospace",
        textShadow: "0 1px 3px black",
      }}
    />
  );
}
