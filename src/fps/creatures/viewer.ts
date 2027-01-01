import {
  AmbientLight, CapsuleGeometry, CylinderGeometry, DirectionalLight, Group, Mesh, MeshLambertMaterial,
  MeshBasicMaterial, PerspectiveCamera, Scene, WebGLRenderer, SphereGeometry,
} from "three";
import { createCreature, profiles, type Kind } from "./index";
import { patina, type Pose } from "./rig";

const specimens = [
  { name: "Ascua", role: "Asalto", color: "#ff805a", radius: 1.32, yaw: .45 },
  { name: "Astilla", role: "Distancia", color: "#58efbf", radius: 1.32, yaw: .2 },
  { name: "Púas", role: "Aéreo", color: "#ff71ac", radius: 2.15, yaw: -.26 },
  { name: "Caldera", role: "Pesado", color: "#ffc36c", radius: 2.4, yaw: -.46 },
];
const animations: [Pose, string, number][] = [
  ["idle", "Reposo", 4], ["move", "Avance", 2.5], ["attack", "Ataque", 1.6],
  ["hit", "Impacto", .76], ["stagger", "Remate", 2.6], ["death", "Muerte", 1.3],
];
const canvas = document.querySelector("canvas")!;
const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false });
renderer.info.autoReset = false;
const scene = new Scene();
scene.add(new AmbientLight(0xe3e3ff, 1.55));
for (const [color, intensity, x, y, z] of [
  [0xffd8b0, 2.05, -4, 7, 5], [0x68deff, 3.25, 4, 3, -4], [0xff8258, 1.1, -2, 1, -5],
]) {
  const key = new DirectionalLight(color, intensity);
  key.position.set(x, y, z);
  scene.add(key);
}
const camera = new PerspectiveCamera(38, 1, .02, 100);
const plinth = new Group();
for (const [r, y, h, color] of [[1, -.17, .23, 0x14232b], [.96, -.04, .04, 0x638585], [.93, -.01, .06, 0x263b42]]) {
  const slab = new Mesh(new CylinderGeometry(r, r, h, 12), new MeshLambertMaterial({ color }));
  slab.position.y = y;
  plinth.add(slab);
}
const shadow = new Mesh(new CylinderGeometry(.58, .58, .01, 12), new MeshBasicMaterial({ color: 0x111822 }));
shadow.position.y = .025;
plinth.add(shadow);
scene.add(plinth);
const roster = Object.keys(profiles) as Kind[];
const skin = new MeshLambertMaterial({ map: patina(), emissive: 0x100913 });
const cage = new MeshBasicMaterial({ color: 0xcdeeed, transparent: true, opacity: .25, wireframe: true });
const models = Array.from({ length: 20 }, (_, i) => {
  const kind = roster[i % 4];
  const model = createCreature(kind, skin);
  const { radius, height, weakRadius } = profiles[kind];
  const volume = new Mesh(new CapsuleGeometry(radius, height - 2 * radius, 3, 10), cage);
  volume.position.y = height / 2;
  const weak = new Mesh(new SphereGeometry(weakRadius, 10, 8), new MeshBasicMaterial({
    wireframe: true, transparent: true, opacity: .66, depthTest: false, color: 0xffff8a,
  }));
  model.group.add(volume, weak);
  scene.add(model.group);
  return { ...model, volume, weak };
});
const pause = document.querySelector("#pause")!;
const timeline = document.querySelector("input")!;
const stats = document.querySelector("#stats")!;
let elapsed = 0, paused = false, pose = 0, mode = 0, focus = -1, yaw = 0;

function buttons(selector: string, titles: string[], select: (index: number) => void) {
  const parent = document.querySelector(selector)!;
  return titles.map((title, i) => {
    const button = document.createElement("button");
    button.textContent = title;
    button.onclick = () => select(i);
    parent.append(button);
    return button;
  });
}
const names = buttons("#specimens", specimens.map(s => s.name), i => {
  mode = 0;
  focus = focus === i ? -1 : i;
  yaw = 0;
  refresh();
});
names.forEach((button, i) => {
  const role = document.createElement("small");
  role.textContent = `0${i + 1} / ${specimens[i].role}`;
  button.style.setProperty("--type", specimens[i].color);
  button.prepend(role);
});
const tabs = buttons("nav", ["Colección", "40 m", "Horda ×20"], i => {
  mode = i;
  focus = -1;
  yaw = 0;
  refresh();
});
const [volumes] = buttons("nav", ["Volúmenes"], () => {
  volumes.setAttribute("aria-pressed", String(volumes.getAttribute("aria-pressed") !== "true"));
});
volumes.setAttribute("aria-pressed", "false");
const states = buttons("section", animations.map(a => a[1]), i => {
  pose = i;
  elapsed = 0;
  paused = false;
  refresh();
});
function refresh() {
  tabs.forEach((b, i) => b.setAttribute("aria-pressed", String(mode === i && focus < 0)));
  states.forEach((b, i) => b.setAttribute("aria-pressed", String(pose === i)));
  names.forEach((b, i) => { b.style.display = mode === 0 && (focus < 0 || i === focus) ? "" : "none"; });
  pause.textContent = paused ? "▶" : "Ⅱ";
  pause.setAttribute("aria-label", paused ? "Reproducir" : "Pausa");
}
pause.addEventListener("click", () => { paused = !paused; refresh(); });
timeline.oninput = () => {
  paused = true;
  elapsed = Number(timeline.value) * animations[pose][2];
  refresh();
};
canvas.onpointerdown = e => canvas.setPointerCapture(e.pointerId);
canvas.onpointermove = e => {
  if (canvas.hasPointerCapture(e.pointerId)) yaw += e.movementX * .012;
};
refresh();

function aim(fov: number, width: number, height: number, y: number, z: number, look: number) {
  camera.aspect = width / height;
  camera.fov = fov;
  camera.position.set(0, y, z);
  camera.lookAt(0, look, 0);
  camera.updateProjectionMatrix();
}
let lastTime = performance.now();
renderer.setAnimationLoop(now => {
  const { clientWidth: w, clientHeight: h } = canvas;
  if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false);
  const [state, , duration] = animations[pose];
  if (!paused) elapsed = (elapsed + Math.min(.08, (now - lastTime) / 1000)) % duration;
  lastTime = now;
  timeline.value = String(elapsed / duration);
  for (const m of models) m.group.visible = false;
  renderer.info.reset();
  const count = mode === 2 ? 20 : 4;
  plinth.visible = mode === 0;
  renderer.setScissorTest(mode === 0);
  let blocks = 0, calls = 0;
  for (let i = 0; i < count; i++) {
    if (focus >= 0 && i !== focus) continue;
    const model = models[i];
    const kind = i % 4;
    const { radius, yaw: turn } = specimens[kind];
    const time = mode === 2 && !paused ? (elapsed + i * .19) % duration : elapsed;
    model.update({ state, time, facing: yaw + (mode === 1 ? 0 : turn), velocity: 5 });
    model.weak.position.copy(model.weakPoint);
    model.volume.visible = model.weak.visible = volumes.getAttribute("aria-pressed") === "true" && state !== "death";
    const hover = kind === 2 ? 1.05 : 0;
    if (mode === 0) {
      const width = focus < 0 ? w * .24 : w;
      const x = focus < 0 ? w * .02 + width * i : 0;
      const space = state === "death" ? 1.65 * Math.min(1, time * 2) : 0;
      const d = (radius + space) * Math.max(3.45 / (width / h), 4.05);
      const look = radius * .49;
      model.group.position.set(0, hover, 0);
      plinth.scale.setScalar(radius * .85);
      renderer.setViewport(x, 0, width, h);
      renderer.setScissor(x, 0, width, h);
      aim(38, width, h, look + d * .165, d, look);
      renderer.render(scene, camera);
      if (model.group.visible) {
        calls += 2;
        blocks += model.blockCount;
      }
      model.group.visible = false;
    } else {
      model.group.position.set((kind - 1.5) * (mode === 1 ? 5 : 4.1), hover, -Math.floor(i / 4) * 4.7);
    }
  }
  if (mode !== 0) {
    renderer.setViewport(0, 0, w, h);
    if (mode === 1) aim(70, w, h, 1.65, 40, 1.65);
    else aim(47, w, h, 14, Math.max(13, 14 * h / w), .9);
    if (mode === 2) camera.lookAt(0, .8, -7);
    renderer.render(scene, camera);
  }
  const actual = renderer.info.render;
  const text = mode === 0 ? `${calls} llamadas / ${(blocks * 12).toLocaleString()} tris`
    : `${actual.calls} llamadas / ${actual.triangles.toLocaleString()} tris`;
  if (stats.textContent !== text) stats.textContent = text;
});
