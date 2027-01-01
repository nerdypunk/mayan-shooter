// Owns the frame: R3F never draws by itself. Post-processing goes here.
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect } from "react";
import type { PerspectiveCamera } from "three";
import { FRAME } from "../core/system";
import { backgroundPass, viewmodelPass } from "./passes";

export function RenderPipeline() {
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    gl.autoClear = false;
    gl.info.autoReset = false; // draw calls of the whole frame, not of the last pass
  }, [gl]);
  useFrame(({ scene, camera }) => {
    const cam = camera as PerspectiveCamera;
    gl.info.reset();
    gl.clear();
    backgroundPass.draw?.(gl, cam);
    gl.clearDepth();
    gl.render(scene, cam);
    const vm = viewmodelPass.camera;
    if (vm.aspect !== cam.aspect) {
      vm.aspect = cam.aspect;
      vm.updateProjectionMatrix();
    }
    gl.clearDepth();
    gl.render(viewmodelPass.scene, vm);
  }, FRAME.render);
  return null;
}
