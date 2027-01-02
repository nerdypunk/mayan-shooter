import { Autopilot } from "./fps/core/Autopilot";
import { Suspense, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import { Physics } from "@react-three/rapier";
import { ArenaVisuals } from "./fps/arenas/ArenaVisuals";
import { GameAudio } from "./fps/audio/GameAudio";
import { GameLoop } from "./fps/core/GameLoop";
import { noteGraphics } from "./fps/core/crashFacts";
import "./fps/core/devtools";
import { useSession } from "./fps/core/session";
import { STEP } from "./fps/core/system";
import { EnemyVisuals } from "./fps/creatures/EnemyVisuals";
import { CursedGround } from "./fps/vfx/CursedGround";
import { SurvivalVisuals } from "./fps/encounters/SurvivalVisuals";
import { Hud } from "./fps/hud/Hud";
import { TitleCamera } from "./fps/hud/TitleCamera";
import { LightingRig } from "./fps/lighting/LightingRig";
import { RenderPipeline } from "./fps/lighting/RenderPipeline";
import { PickupVisuals } from "./fps/pickups/PickupVisuals";
import { Vfx } from "./fps/vfx/Vfx";
import { ViewmodelRig } from "./fps/viewmodels/ViewmodelRig";
import { Court, CourtColliders } from "./fps/world/court/Court";
import { fires } from "./fps/world/court/layout";
import { Controls, FrameTime, tour } from "./fps/world/court/Walkthrough";
import { Sky } from "./fps/lighting/Sky";
import { useGame, useQualityLevel } from "./state/useGame";
import { PerfProbe } from "./world/PerfProbe";

function WorldReady({ onVisible }: { onVisible: () => void }) {
  const frames = useRef(0);
  useFrame(() => {
    if (++frames.current === 3) onVisible();
  });
  return null;
}

export default function Game() {
  const [visible, setVisible] = useState(false);
  const mountedAt = useMemo(() => performance.now(), []);
  const level = useQualityLevel();
  const physicsDebug = useGame((s) => s.physicsDebug);
  const [sharpness, setSharpness] = useState(1.25);
  const playing = useSession((s) => s.phase === "playing");

  return (
    <>
      <Canvas
        className="game-canvas"
        flat
        dpr={level === "low" ? 0.72 : Math.min(sharpness, Math.max(1, devicePixelRatio))}
        gl={{ antialias: false, powerPreference: "high-performance" }}
        onCreated={(s) => noteGraphics(s.gl.getContext())}
        camera={{ fov: tour ? 54 : 72, near: 0.07, far: 820 }}
      >
        <PerformanceMonitor
          // Ignore the first seconds (shader compile + level load hitch).
          ms={500}
          iterations={6}
          flipflops={4}
          bounds={(refresh) => [Math.min(40, refresh * 0.7), Math.min(57, refresh * 0.95)]}
          // Slow: draw fewer pixels, never fewer things. Rebuilding the world in the middle of a fight looks like a reload.
          onDecline={() => performance.now() - mountedAt > 6000 && setSharpness((s) => Math.max(0.7, s - 0.18))}
        />
        <LightingRig locations={fires} />
        <hemisphereLight args={["#e7c9bc", "#75637a", 1.25]} />
        <directionalLight position={[1, 0.538, 0.19]} intensity={1.5} color="#ffa673" />
        <Sky />
        <Suspense fallback={null}>
          <Physics debug={physicsDebug} timeStep={STEP} paused={!playing}>
            <CourtColliders />
            <GameLoop />
          </Physics>
          <TitleCamera />
          <Controls />
          <Court />
          {!tour && <ArenaVisuals />}
          <EnemyVisuals />
          <PickupVisuals />
          <SurvivalVisuals />
          <CursedGround />
          <Vfx />
          <ViewmodelRig />
          <WorldReady onVisible={() => setVisible(true)} />
        </Suspense>
        <RenderPipeline />
        <PerfProbe />
      </Canvas>
      {!tour && <Hud ready={visible} progress={visible ? 1 : 0} />}
      {(tour || new URLSearchParams(location.search).has("debug")) && <FrameTime />}
      <Autopilot ready={visible} />
      {/* Mounted once the world is on screen: its effect downloads every sound file. */}
      {visible && <GameAudio />}
    </>
  );
}
