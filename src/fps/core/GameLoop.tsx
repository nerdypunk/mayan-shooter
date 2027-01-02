// Drives every system: fixed steps with the physics, then once per drawn frame.
import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useBeforePhysicsStep, useRapier } from "@react-three/rapier";
import type { PerspectiveCamera } from "three";
import { clock, FRAME, phys, STEP } from "./system";
import { resetGame, SYSTEMS } from "./systems";
import { getPhase } from "./session";

/** Must be inside <Physics timeStep={STEP}>. */
export function GameLoop() {
  const { world, rapier } = useRapier();
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const steps = useRef(0);
  const acc = useRef(0);
  const warmup = useRef(2);

  useEffect(() => {
    phys.world = world;
    phys.rapier = rapier;
    warmup.current = 2;
    for (const s of SYSTEMS) s.attach?.();
    resetGame();
    return () => [...SYSTEMS].reverse().forEach((s) => s.detach?.());
  }, [world, rapier]);

  useBeforePhysicsStep(() => {
    steps.current++;
    if (getPhase() !== "playing") return;
    // Rays only see colliders after a physics step: let the world settle before anything asks for the ground.
    if (warmup.current-- > 0) return;
    clock.time += STEP;
    for (const s of SYSTEMS) {
      s.step?.(STEP);
      if (getPhase() !== "playing") return;
    }
  });

  useFrame((_, dt) => {
    // Same bookkeeping as react-three-rapier's own accumulator.
    const running = getPhase() === "playing";
    if (running) acc.current += Math.min(dt, 0.5);
    acc.current = Math.min(STEP, Math.max(0, acc.current - steps.current * STEP));
    steps.current = 0;
    const alpha = acc.current / STEP;
    clock.drawn = clock.time - STEP + acc.current;
    for (const s of SYSTEMS) s.frame?.(Math.min(dt, 0.1), alpha, camera);
  }, FRAME.systems);

  return null;
}
