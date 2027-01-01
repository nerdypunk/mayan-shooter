import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// ecctrl 2 runs its whole character update (hover spring, jump timer, move impulses) in a
// useFrame, scaled by world.timestep. Our physics steps at a fixed 1/60 s, so on 120–165 Hz
// displays the update ran 2–3 times per physics step: the hover spring became unstable (the
// kid bobbed and sank up to ~0.3 m into the floor) and the jump window shrank to a third
// (a 0.18 m hop instead of a jump). Phones at 60 Hz were fine.
//
// Fix: run that update in @react-three/rapier's useBeforePhysicsStep, once per physics step,
// which is what its world.timestep scaling assumes. Applied when Vite loads the file (dev
// pre-bundling and the production build), so node_modules stays untouched.
// If ecctrl changes and the patterns are gone, the build fails loudly here.

const LOOP = "useFrame(() => {\n\t\tvar _joystick$x, _joystick$y;";
const IMPORT = 'import { CapsuleCollider, RigidBody, useRapier } from "@react-three/rapier";';

const ecctrlFixedStep = {
  name: "ecctrl-fixed-step",
  transform(code: string, id: string) {
    if (!/[\\/]ecctrl[\\/]dist[\\/][^\\/]+\.js$/.test(id) || !code.includes("var _joystick$x, _joystick$y;")) return null;
    if (!code.includes(LOOP) || !code.includes(IMPORT))
      throw new Error(`[ecctrl-fixed-step] ecctrl changed; update vite/ecctrlFixedStep.ts (${id})`);
    return {
      code: code
        .replace(IMPORT, 'import { CapsuleCollider, RigidBody, useBeforePhysicsStep, useRapier } from "@react-three/rapier";')
        .replace(LOOP, "useBeforePhysicsStep(() => {\n\t\tvar _joystick$x, _joystick$y;"),
      map: null,
    };
  },
};

export default defineConfig({
  plugins: [
    ecctrlFixedStep,
    react(),
  ],
  // Capy preview links come from another host name.
  server: { allowedHosts: true },
  preview: { allowedHosts: true },
  // Dev pre-bundles ecctrl with Rolldown, so the patch must run there too.
  optimizeDeps: { rolldownOptions: { plugins: [ecctrlFixedStep] } },
  build: {
    target: "es2022",
    // Chunks: index (page shell) → engine-3d (three + R3F) + Game (Rapier WASM, voxel world, game).
    chunkSizeWarningLimit: 3500,
    rolldownOptions: {
      output: {
        advancedChunks: {
          groups: [{ name: "engine-3d", test: /node_modules[\\/](three|@react-three[\\/]fiber|react-reconciler|its-fine|suspend-react)[\\/]/ }],
        },
      },
    },
  },
});
