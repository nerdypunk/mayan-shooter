import { PerspectiveCamera, Scene, WebGLRenderer } from "three";
import { viewmodelPass } from "../../lighting/passes";
import { finisherDuration, makeWeapon, switchDuration, weapons, type ModelId } from "../rig";
import { paint } from "./backdrop";

if (!import.meta.env.DEV) throw new Error("Development only");
const canvas = document.querySelector<HTMLCanvasElement>("#weapon")!;
const backdrop = document.querySelector<HTMLCanvasElement>("#range")!;
const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
const scene = new Scene();
const camera = new PerspectiveCamera(viewmodelPass.fov, 1, 0.01, 10);
const models = weapons.map((id) => makeWeapon(id));
for (const model of models) scene.add(model.root);
const output = document.querySelector("output")!;
const buttons = document.querySelectorAll<HTMLButtonElement>("[data-id]");
const button = (id: string) => document.querySelector<HTMLButtonElement>("#" + id)!;
const press = (el: HTMLButtonElement, on: boolean) => {
  if (el.ariaPressed !== String(on)) el.ariaPressed = String(on);
};
let time = 0,
  shot = -5,
  swap = -5,
  hit = -5,
  previous = performance.now();
let running = false,
  burst = false,
  freeze = false,
  shots = 0,
  slow = false,
  day = false,
  current = 0,
  next = 0;
const resize = () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight, false);
};
resize();
window.onresize = resize;
paint(backdrop, day);

function switchTo(index: number) {
  shots = 0;
  burst = freeze = false;
  swap = time;
  next = index;
  shot = hit = -5;
}
buttons.forEach((el) => (el.onclick = () => switchTo(weapons.indexOf(el.dataset.id as ModelId))));
button("idle").onclick = () => {
  running = burst = freeze = false;
  shot = hit = swap = -5;
};
button("run").onclick = () => {
  running = !running;
};
function fire() {
  shots++;
  shot = time;
  hit = swap = -5;
}
button("shot").onclick = canvas.onclick = () => {
  burst = freeze = false;
  fire();
};
button("burst").onclick = () => {
  freeze = false;
  burst = !burst;
  if (burst) fire();
};
button("freeze").onclick = () => {
  freeze = !freeze;
};
button("melee").onclick = () => {
  burst = freeze = false;
  hit = time;
  shot = swap = -5;
};
button("swap").onclick = () => switchTo((current + 1) % 3);
button("slow").onclick = () => press(button("slow"), (slow = !slow));
button("light").onclick = () => {
  paint(backdrop, (day = !day));
  button("light").textContent = day ? "Interior" : "Luz de día";
};
window.onkeydown = (e) => {
  const index = "123".indexOf(e.key);
  if (index >= 0) switchTo(index);
};
renderer.setAnimationLoop((now) => {
  if (!freeze) time += Math.min(0.05, (now - previous) * 0.001) * (slow ? 0.25 : 1);
  previous = now;
  const cycle = Math.min(1, (time - swap) / switchDuration);
  if (cycle >= 0.5 && cycle < 1) current = next;
  if (burst && time - shot >= [0.58, 0.074, 1.03][current]) fire();
  const finisher = Math.min(1, (time - hit) / finisherDuration);
  const shotAge = time - shot;
  models.forEach(({ root }, i) => (root.visible = i === current));
  models[current].animate({
    time,
    speed: running ? 8 : 0,
    shotAge,
    shots,
    lowered: Math.sin(cycle * Math.PI),
    finisher,
    aspect: camera.aspect,
  });
  renderer.render(scene, camera);
  const { calls, triangles } = renderer.info.render;
  const stats = `${triangles} TRI  /  ${calls} DRAW  /  ${camera.fov}°`;
  if (output.value !== stats) output.value = stats;
  buttons.forEach((el, i) => press(el, i === current));
  press(button("swap"), cycle < 1);
  press(button("shot"), shotAge < 0.3);
  press(button("burst"), burst);
  press(button("freeze"), freeze);
  press(button("melee"), finisher < 1);
  press(button("run"), running);
  press(button("idle"), !running && cycle === 1 && shotAge > 0.3 && finisher === 1);
});
