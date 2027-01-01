// What RenderPipeline draws, in order: background, world, viewmodel.
import * as THREE from "three";

/** Set by world/Background.tsx: draws sky, mountains and clouds behind the world. */
export const backgroundPass: { draw: ((gl: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera) => void) | null } = { draw: null };

/** The weapon in hand: its own scene and camera, drawn over the world with a fresh depth buffer. */
const fov = 55;
export const viewmodelPass = {
  scene: new THREE.Scene(),
  camera: new THREE.PerspectiveCamera(fov, 1, 0.01, 10),
  fov,
};
