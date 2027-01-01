import { Suspense, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { Canvas, useFrame } from "@react-three/fiber";
import { Vector3 } from "three";
import { shared } from "../../../voxel/material";
import { useGame } from "../../../state/useGame";
import { FRAME } from "../../core/system";
import { LightingRig } from "../../lighting/LightingRig";
import { RenderPipeline } from "../../lighting/RenderPipeline";
import { Sky } from "../../lighting/Sky";
import { Court } from "../../world/court/Court";
import { axis, fires, masonry } from "../../world/court/layout";
import { looks, PickupDisplay } from "./display";

const names = ["Corazón", "Coraza", "Cartuchos", "Cinta", "Núcleo", "Furia", "Piel de jade", "Hora del eclipse", "Sol negro", "Gota", "Esquirla"];
const kinds = [...Object.keys(looks), "health", "armor"];
const display = new PickupDisplay();
const controls = { index: -1, birth: -1, taken: -10, time: 0, burst: false };
const steps = masonry().blocks.filter(([, , z, w, , depth]) => w < 1 && depth > 25 && Math.abs(z - 166.4) < 1);
function courtHeight(x: number) {
  let top = 0;
  for (const [cx, y, , w, h] of steps) {
    if (Math.abs(cx - x) <= w / 2 + .16) top = Math.max(top, y + h / 2);
  }
  return top;
}
useGame.getState().setQuality("high");

function Gallery() {
  const items = useMemo(() => Array.from({ length: 30 }, (_, id) => ({
    id, kind: "health", pos: new Vector3(), bornAt: -1, life: undefined as number | undefined,
  })), []);
  const goal = useMemo(() => ({ pos: new Vector3(axis, 0, 150), color: 0xffc54b, bornAt: -1 }), []);
  useFrame(({ camera, size }, dt) => {
    controls.time += Math.min(.12, dt);
    const { time, index } = controls;
    const solo = index >= 0;
    const relic = index === -5 || index === -6 || index === -7;
    const count = relic ? 0 : solo ? 1 : index === -3 ? 30 : index === -2 ? 9 : index === -4 ? 4 : 5;
    const cols = count === 30 ? 6 : count;
    const powers = index === -4 || (index >= 5 && index <= 8);
    const scale = Math.max(1, 1.65 * size.height / size.width);
    const distance = index === -7 ? 40 : index === -2 ? 30 : scale * (
      relic ? (index === -6 ? 4.2 : 5.48) : solo ? (powers ? 2.26 : 1.79) : count === 30 ? 7.5 : 5.9);
    const targetY = index === -6 ? 7.8 : relic ? 1.97 : count === 30 ? 0 : powers ? .75 : .56;
    const z = index === -7 ? 180 : index === -2 ? 175 : count === 30 ? 158 : 150;
    shared.time.value = time;
    camera.position.set(axis, solo ? .93 : count === 30 ? 5.4 : 1.45, z - distance);
    camera.lookAt(axis, targetY, count === 30 ? z + 5 : z);
    goal.pos.set(axis, index === -6 ? 5.8 : 0, z);
    goal.bornAt = controls.birth;
    for (let i = 0; i < count; i++) {
      const item = items[i];
      const k = solo ? index : index === -4 ? 5 + i : i % kinds.length;
      item.kind = kinds[k];
      item.life = k >= 5 ? Infinity : undefined;
      item.bornAt = controls.birth;
      const x = axis - ((i % cols) - (cols - 1) * .5) * (powers ? 1.98 : index === -2 ? 1.83 : 1.59);
      item.pos.set(x, z >= 158 ? courtHeight(x) : 0, z + Math.floor(i / cols) * 2.37);
    }
    const gone = controls.taken > controls.birth;
    display.draw(gone ? [] : items.slice(0, count), time, camera, relic && !gone ? goal : undefined);
    if (gone && time - controls.taken > (relic ? 1 : .68)) controls.birth = time;
    if (controls.burst) {
      controls.burst = false;
      if (relic) display.burst(goal.pos, goal.color, time, 3);
      for (let j = 0; j < count; j++) display.take(items[j], time);
    }
  }, FRAME.visuals);
  return <primitive object={display.batch.group} />;
}

function Viewer() {
  const [index, setIndex] = useState(-1);
  function choose(n: number) {
    setIndex(n);
    controls.index = n;
    controls.birth = controls.time;
    controls.burst = false;
    display.reset();
  }
  const button = (title: string, n: number) =>
    <button key={n} className={index === n ? "on" : ""} onClick={() => choose(n)}>{title}</button>;
  return <>
    <Canvas flat dpr={1} camera={{ fov: 54, near: .04, far: 820 }} gl={{ antialias: false }}>
      <LightingRig locations={fires} />
      <hemisphereLight args={["#e7c9bc", "#75637a", 1.25]} />
      <directionalLight position={[1, .538, .19]} intensity={1.5} color="#ffa673" />
      <Sky />
      <Suspense fallback={null}><Court /><Gallery /></Suspense>
      <RenderPipeline />
    </Canvas>
    <header><h1>COPÁN / OFRENDAS</h1><span>
      {button("Suministros", -1)}{button("Poderes", -4)}{button("Objetivo", -5)}
      {button("Desde abajo", -6)}{button("40 m", -7)}{button("30 m", -2)}{button("Grupo ×30", -3)}
      <button onClick={() => { controls.taken = controls.time; controls.burst = true; }}>Recoger</button>
    </span></header>
    <footer>{names.map(button)}</footer>
  </>;
}
createRoot(document.querySelector("#root")!).render(<Viewer />);
