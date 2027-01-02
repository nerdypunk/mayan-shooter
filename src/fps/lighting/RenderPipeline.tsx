// Owns the frame: R3F never draws by itself. Post-processing goes here.
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { useQualityLevel } from "../../state/useGame";
import { pipeline } from "./Post";
import { drawHurt, stepHurt } from "./hurt";
import { uploadLights } from "./lights";
import type { PerspectiveCamera } from "three";
import { FRAME } from "../core/system";
import { backgroundPass, viewmodelPass } from "./passes";

export function RenderPipeline() {
  const gl = useThree((s) => s.gl);
  const low = useQualityLevel() === "low";
  const fx = useMemo(() => (!low && gl.extensions.has("EXT_color_buffer_float") ? pipeline() : null), [gl, low]);
  useEffect(() => () => fx?.dispose(), [fx]);
  useEffect(() => {
    gl.autoClear = false;
    gl.info.autoReset = false; // draw calls of the whole frame, not of the last pass
  }, [gl]);
  useFrame(({ scene, camera }, dt) => {
    const cam = camera as PerspectiveCamera;
    uploadLights(cam, low);
    stepHurt(dt);
    const target = gl.getRenderTarget();
    gl.info.reset();
    fx?.begin(gl);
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
    fx?.finish(gl, target);
    drawHurt(gl, cam.aspect);
  }, FRAME.render);
  return null;
}
