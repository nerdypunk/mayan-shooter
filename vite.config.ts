import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { defineConfig, transformWithOxc, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

/** What the crash screen's details call this build: version, commit, and when it was built. */
function buildName() {
  let commit = "no git";
  try {
    commit = execSync("git describe --always --dirty", { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    /* a copy without git */
  }
  return `${process.env.npm_package_version ?? "dev"} ${commit}, built ${new Date().toISOString().slice(0, 16)}Z`;
}

/** Writes the crash screen, its styles and its font into index.html, so it needs no other file. */
function crashScreen(): Plugin {
  const read = (file: string) => new URL(file, import.meta.url);
  return {
    name: "crash-screen",
    transformIndexHtml: async (html) => {
      const font = readFileSync(read("src/fps/hud/fonts/barlow-condensed-700.woff2")).toString("base64");
      const css = readFileSync(read("src/crash-screen/screen.css"), "utf8").replace("__FONT__", `data:font/woff2;base64,${font}`);
      const { code } = await transformWithOxc(readFileSync(read("src/crash-screen/screen.ts"), "utf8"), "screen.ts", { target: "es2020" });
      const tags = `<style>${css}</style>\n<script>${code.replace("__BUILD__", buildName())}</script>`;
      return html.replace(/<!-- crash-screen.*?-->/, () => tags);
    },
  };
}

export default defineConfig({
  // Relative, so the same build works at a domain's root and under /mayan-shooter/ on GitHub Pages.
  base: "./",
  plugins: [react(), crashScreen()],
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
