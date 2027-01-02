// What the crash screen's details say about the game (src/crash-screen/screen.ts reads these when it appears).
import { useGame } from "../../state/useGame";
import { perfStats } from "../../world/PerfProbe";
import { player } from "../player/player";
import { clock } from "./system";
import { getPhase, useView } from "./session";

const facts = window.crashScreen.facts;

facts.Game = () => {
  const { weapon, arena, kills, health } = useView.getState();
  const at = player.pos.toArray().map((n) => n.toFixed(1)).join(" ");
  return `${getPhase()}, ${Math.round(clock.time)} s played, wave ${arena?.wave ?? 0}, ${kills} kills, health ${Math.round(health)}, ${weapon}, at ${at}`;
};
facts.Drawing = () => {
  const { quality, autoLevel } = useGame.getState();
  return `${perfStats.fps} fps, ${perfStats.calls} draw calls, ${perfStats.triangles} triangles, sharpness ${perfStats.dpr.toFixed(2)}, quality ${quality === "auto" ? `auto (${autoLevel})` : quality}`;
};

/** Asked while the context is alive: a lost one doesn't answer. */
export function noteGraphics(gl: WebGLRenderingContext | WebGL2RenderingContext) {
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const card = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  facts.Graphics = () => card;
}
