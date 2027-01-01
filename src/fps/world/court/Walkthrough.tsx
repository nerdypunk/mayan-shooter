import { Suspense, useEffect, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Physics } from "@react-three/rapier";
import { useGame, useQualityLevel } from "../../../state/useGame";
import { LAYER_CHARACTERS } from "../../../game/layers";
import { shared } from "../../../voxel/material";
import { GameLoop } from "../../core/GameLoop";
import "../../core/devtools";
import { setPhase, useSession } from "../../core/session";
import { useSettings } from "../../core/settings";
import { STEP, FRAME } from "../../core/system";
import { LightingRig } from "../../lighting/LightingRig";
import { RenderPipeline } from "../../lighting/RenderPipeline";
import { Sky } from "../../lighting/Sky";
import { installInput, play } from "../../player/input";
import { player, teleportPlayer } from "../../player/player";
import { Vfx } from "../../vfx/Vfx";
import { ViewmodelRig } from "../../viewmodels/ViewmodelRig";
import { EnemyVisuals } from "../../creatures/EnemyVisuals";
import { WEAPONS, STARTING_WEAPONS } from "../../weapons/registry";
import { Court, CourtColliders } from "./Court";
import { axis, fires } from "./layout";
import { SYSTEMS } from "../../core/systems";
import { arenaSystem } from "../../arenas/arenaSystem";
import { encounterSystem } from "../../encounters/encounters";

const params = new URLSearchParams(location.search);
for (const system of [arenaSystem, encounterSystem]) {
  const i = SYSTEMS.indexOf(system);
  if (i >= 0) SYSTEMS.splice(i, 1);
}
useGame.getState().setQuality(params.has("low") ? "low" : "high");
useSettings.setState({ fov: 54 });
if (STARTING_WEAPONS[0] === "carbine") {
  WEAPONS.push({ ...WEAPONS[0], id: "jaguar" });
  STARTING_WEAPONS[0] = "jaguar";
}

function Controls() {
  const canvas = useThree((s) => s.gl.domElement);
  const camera = useThree((s) => s.camera);
  const stats = useRef({ frames: 0, elapsed: 0 });
  useEffect(() => {
    camera.layers.enable(LAYER_CHARACTERS);
    const home = () => {
      if (params.has("court")) {
        teleportPlayer(axis, 0.93, 145.4, Math.PI);
        player.pitch = 0.044;
      } else {
        teleportPlayer(19.8, 0.93, 204, -Math.PI / 2);
        player.pitch = 0.173;
      }
    };
    home();
    setPhase("playing");
    const remove = installInput(canvas);
    const capture = (event: MouseEvent) => {
      if (!document.pointerLockElement) {
        event.stopPropagation();
        play();
      }
    };
    const guard = (e: MouseEvent) => {
      if (!document.pointerLockElement && !e.buttons) e.stopImmediatePropagation();
    };
    const keys = (e: KeyboardEvent) => {
      if (e.code === "Home") home();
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

export default function Walkthrough() {
  const low = useQualityLevel() === "low";
  const playing = useSession((s) => s.phase === "playing");
  return (
    <>
      <Canvas
        className="game-canvas"
        flat
        dpr={low ? 0.72 : [1, 1.5]}
        gl={{ antialias: false, powerPreference: "high-performance" }}
        camera={{ fov: 54, near: 0.07, far: 410 }}
      >
        <Suspense fallback={null}>
          <Physics timeStep={STEP} paused={!playing}>
            <CourtColliders />
            <GameLoop />
          </Physics>
          <Controls />
          <LightingRig locations={fires} />
          <hemisphereLight args={["#e7c9bc", "#75637a", 1.25]} />
          <directionalLight position={[0.84, 0.44, 0.37]} intensity={1.5} color="#ffa673" />
          <Sky />
          <Court />
          <EnemyVisuals />
          <Vfx />
          <ViewmodelRig />
          <RenderPipeline />
        </Suspense>
      </Canvas>
      <output
        id="frametime"
        style={{
          position: "fixed",
          right: 12,
          top: 10,
          pointerEvents: "none",
          color: "#fbecd7",
          opacity: 0.8,
          font: "12px monospace",
          textShadow: "0 1px 3px black",
        }}
      />
    </>
  );
}
