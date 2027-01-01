import { Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import { Physics } from "@react-three/rapier";
import { ArenaVisuals } from "./fps/arenas/ArenaVisuals";
import { GameAudio } from "./fps/audio/GameAudio";
import { GameLoop } from "./fps/core/GameLoop";
import "./fps/core/devtools";
import { useSession } from "./fps/core/session";
import { STEP } from "./fps/core/system";
import { EnemyVisuals } from "./fps/creatures/EnemyVisuals";
import { SurvivalHud } from "./fps/encounters/SurvivalHud";
import { SurvivalVisuals } from "./fps/encounters/SurvivalVisuals";
import { Hud } from "./fps/hud/Hud";
import { LightingRig } from "./fps/lighting/LightingRig";
import { RenderPipeline } from "./fps/lighting/RenderPipeline";
import { PickupVisuals } from "./fps/pickups/PickupVisuals";
import { installInput } from "./fps/player/input";
import { Vfx } from "./fps/vfx/Vfx";
import { ViewmodelRig } from "./fps/viewmodels/ViewmodelRig";
import { CopanColliders, CopanScenery } from "./fps/world/CopanWorld";
import { useGame, useQualityLevel } from "./state/useGame";
import { loadStore } from "./voxel/voxelStream";
import { Background } from "./world/Background";
import { Environment } from "./world/Environment";
import { PerfProbe } from "./world/PerfProbe";

function Input() {
  const gl = useThree((s) => s.gl);
  useEffect(() => installInput(gl.domElement), [gl]);
  return null;
}

/**
 * Calls onVisible once the world is really on screen: everything inside the Suspense boundary
 * has arrived, every shader is compiled, and a few frames have been drawn.
 */
function WorldReady({ ready, onVisible }: { ready: boolean; onVisible: () => void }) {
  const { gl, scene, camera } = useThree();
  const stage = useRef<"wait" | "compiling" | "drawing" | "done">("wait");
  const frames = useRef(0);
  useFrame(() => {
    if (!ready || stage.current === "compiling" || stage.current === "done") return;
    if (++frames.current < 4) return;
    frames.current = 0;
    if (stage.current === "drawing") {
      stage.current = "done";
      onVisible();
      return;
    }
    stage.current = "compiling";
    const drawn = () => void (stage.current = "drawing");
    gl.compileAsync(scene, camera).then(drawn, drawn);
  });
  return null;
}

export default function Game() {
  const progress = useSyncExternalStore(loadStore.subscribe, loadStore.getProgress);
  const ready = useSyncExternalStore(loadStore.subscribe, loadStore.getReady);
  const [visible, setVisible] = useState(false);
  const mountedAt = useMemo(() => performance.now(), []);
  const level = useQualityLevel();
  const physicsDebug = useGame((s) => s.physicsDebug);
  const setAutoLevel = useGame((s) => s.setAutoLevel);
  const playing = useSession((s) => s.phase === "playing");

  return (
    <>
      <Canvas
        className="game-canvas"
        flat
        shadows
        dpr={level === "low" ? [0.75, 1] : [1, 1.5]}
        gl={{ antialias: level !== "low", powerPreference: "high-performance" }}
        camera={{ fov: 72, near: 0.1, far: level === "low" ? 1000 : 1800 }}
      >
        <PerformanceMonitor
          // Ignore the first seconds (shader compile + level load hitch).
          ms={500}
          iterations={6}
          flipflops={4}
          bounds={(refresh) => [Math.min(40, refresh * 0.7), Math.min(57, refresh * 0.95)]}
          onDecline={() => performance.now() - mountedAt > 4000 && setAutoLevel("low")}
          onIncline={() => setAutoLevel("high")}
          onFallback={() => setAutoLevel("low")}
        />
        <Input />
        <LightingRig />
        <Environment />
        <Suspense fallback={null}>
          <Background />
        </Suspense>
        <Suspense fallback={null}>
          <Physics debug={physicsDebug} timeStep={STEP} paused={!playing}>
            <CopanColliders />
            <GameLoop />
          </Physics>
          <CopanScenery />
          <ArenaVisuals />
          <EnemyVisuals />
          <PickupVisuals />
          <SurvivalVisuals />
          <Vfx />
          <ViewmodelRig />
          <WorldReady ready={ready} onVisible={() => setVisible(true)} />
        </Suspense>
        <RenderPipeline />
        <PerfProbe />
      </Canvas>
      <Hud ready={visible} progress={progress} />
      <SurvivalHud />
      <GameAudio />
    </>
  );
}
