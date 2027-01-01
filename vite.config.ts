import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  // Relative, so the same build works at a domain's root and under /mayan-shooter/ on GitHub Pages.
  base: "./",
  plugins: [react()],
  // Capy preview links come from another host name.
  server: { allowedHosts: true },
  preview: { allowedHosts: true },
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
