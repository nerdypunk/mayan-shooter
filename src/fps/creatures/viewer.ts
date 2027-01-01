import {
  AmbientLight, CapsuleGeometry, CylinderGeometry, DirectionalLight, Group, Mesh, MeshLambertMaterial,
  Matrix4, MeshBasicMaterial, PerspectiveCamera, Scene, WebGLRenderer, SphereGeometry,
  ACESFilmicToneMapping, PCFShadowMap, CanvasTexture, PlaneGeometry,
} from "three";
import { backdrop } from "./backdrop";
import { contactShadows } from "./contact";
import { createCreature, profiles, type Kind } from "./index";
import type { Motion, Pose } from "./rig";

const specimens = [
  { name: "Ascua", role: "Asalto", color: "#ff805a", radius: 1.32, yaw: .45 },
  { name: "Astilla", role: "Distancia", color: "#58efbf", radius: 1.32, yaw: .2 },
  { name: "Púas", role: "Aéreo", color: "#ff71ac", radius: 2.15, yaw: -.26 },
  { name: "Caldera", role: "Pesado", color: "#ffc36c", radius: 2.4, yaw: -.46 },
  { name: "Cría", role: "Enjambre", color: "#ffb846", radius: .67, yaw: .37 },
  { name: "Acechador", role: "Sombra", color: "#79daff", radius: 1.48, yaw: -.46 },
  { name: "Escudo", role: "Muralla", color: "#5affa4", radius: 1.84, yaw: .43 },
  { name: "Bombardero", role: "Artillería", color: "#ff7433", radius: 1.87, yaw: -.37 },
  { name: "Invocador", role: "Ritual", color: "#ed7dff", radius: 1.97, yaw: .24 },
  { name: "Coloso", role: "Acrópolis", color: "#ffcd73", radius: 4.86, yaw: -.31 },
  { name: "Guerrero", role: "Flanco", color: "#c7a07b", radius: 1.5, yaw: .4 },
  { name: "Sacerdote", role: "Ritual", color: "#d8a24a", radius: 2.15, yaw: -.3 },
  { name: "Descarnado", role: "Muertos", color: "#c9a98a", radius: 1.2, yaw: .4 },
];
const animations: [Pose, string, number][] = [
  ["idle", "Reposo", 4], ["move", "Avance", 2.5], ["windup", "Carga", 1.5], ["attack", "Ataque", .62],
  ["hit", "Impacto", .76], ["stagger", "Remate", 2.6], ["death", "Muerte", 1.3],
];
const canvas = document.querySelector("canvas")!;
const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
renderer.info.autoReset = false;
renderer.toneMapping = ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;
const scene = new Scene();
scene.add(new AmbientLight(0xccc3f9, .82));
for (const [color, intensity, x, y, z] of [
  [0xffd2a3, 3.25, -5, 8, 5], [0x43fbe0, 4.7, 4, 3, -4], [0xff6a38, 4.3, -2, 1, -5],
]) {
  const key = new DirectionalLight(color, intensity);
  key.position.set(x, y, z);
  if (z > 0) {
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.normalBias = .019;
    key.shadow.bias = -.00035;
    Object.assign(key.shadow.camera, { left: -6, right: 6, top: 8, bottom: -6, near: .1, far: 25 });
    key.shadow.camera.updateProjectionMatrix();
  }
  scene.add(key);
}
const camera = new PerspectiveCamera(38, 1, .02, 100);
const plinth = new Group();
for (const [r, y, h, color] of [[1, -.17, .23, 0x14232b], [.96, -.04, .04, 0x9c7641], [.93, -.01, .06, 0x31343c]]) {
  const slab = new Mesh(new CylinderGeometry(r, r, h, 12), new MeshLambertMaterial({ color }));
  slab.position.y = y;
  slab.receiveShadow = true;
  plinth.add(slab);
}
const penumbra = document.createElement("canvas");
penumbra.width = penumbra.height = 128;
const ctx = penumbra.getContext("2d")!;
const falloff = ctx.createRadialGradient(64, 64, 8, 64, 64, 63);
falloff.addColorStop(0, "#05040bdc");
falloff.addColorStop(1, "#05040b00");
ctx.fillStyle = falloff;
ctx.fillRect(0, 0, 128, 128);
const shadow = new Mesh(new PlaneGeometry(1.85, 1.85), new MeshBasicMaterial({
  map: new CanvasTexture(penumbra), transparent: true, depthWrite: false,
}));
shadow.rotation.x = -Math.PI / 2;
shadow.position.y = .025;
plinth.add(shadow);
scene.add(plinth);
const roster = Object.keys(profiles) as Kind[];
const regulars = roster.filter(k => k !== "cria" && k !== "coloso");
const horde = Array.from({ length: 40 }, (_, i) => i < 16 ? "cria" : i === 36 ? "coloso" : regulars[i % regulars.length]);
const swarm = createCreature("cria");
const contacts = contactShadows(40);
scene.add(swarm.pile.group, contacts.mesh);
const transform = new Matrix4();
const cage = new MeshBasicMaterial({ color: 0xcdeeed, transparent: true, opacity: .25, wireframe: true });
const models = [...roster, ...horde].map(kind => {
  const model = createCreature(kind);
  const { group } = model.pile;
  for (const mesh of model.pile.meshes) mesh.castShadow = mesh.receiveShadow = true;
  const { radius, height, weakRadius } = profiles[kind];
  const volume = new Mesh(new CapsuleGeometry(radius, height - 2 * radius, 3, 10), cage);
  volume.position.y = height / 2;
  const weak = new Mesh(new SphereGeometry(weakRadius, 10, 8), new MeshBasicMaterial({
    wireframe: true, transparent: true, opacity: .66, depthTest: false, color: 0xffff8a,
  }));
  const heart = weak.clone();
  heart.scale.setScalar(.88 / .82);
  group.add(volume, weak, heart);
  scene.add(group);
  return { ...model, group, volume, weak, heart, kind };
});
const pause = document.querySelector("#pause")!;
const timeline = document.querySelector("input")!;
const stats = document.querySelector("#stats")!;
canvas.style.setProperty("--jungle", backdrop());
let elapsed = 0, paused = false, pose = 0, mode = 0, focus = 9, yaw = 0, phase = 1, move = 0;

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
  focus = i;
  yaw = 0;
  refresh();
});
names.forEach((button, i) => {
  const role = document.createElement("small");
  role.textContent = `${String(i + 1).padStart(2, "0")} / ${specimens[i].role}`;
  button.style.setProperty("--type", specimens[i].color);
  button.prepend(role);
});
const tabs = buttons("nav", ["Originales", "40 m", "Horda ×40", "Nuevos"], i => {
  mode = i;
  focus = -1;
  yaw = 0;
  refresh();
});
const [volumes] = buttons("nav", ["Volúmenes"], () => {
  volumes.setAttribute("aria-pressed", String(volumes.getAttribute("aria-pressed") !== "true"));
});
volumes.setAttribute("aria-pressed", "false");
const [boss] = buttons("nav", ["Fase 1"], () => {
  phase = phase % 3 + 1;
  boss.textContent = `Fase ${phase}`;
  focus = 9;
  mode = 0;
  refresh();
});
const moves = ["Golpe", "Onda", "Lluvia", "Invocación"];
const [bossMove] = buttons("nav", [moves[0]], () => {
  move = (move + 1) % moves.length;
  bossMove.textContent = moves[move];
  focus = 9;
  mode = 0;
  pose = 2;
  elapsed = 0;
  paused = false;
  refresh();
});
const states = buttons("section", animations.map(a => a[1]), i => {
  pose = i;
  elapsed = 0;
  paused = false;
  refresh();
});
function refresh() {
  tabs.forEach((b, i) => b.setAttribute("aria-pressed", String(mode === i && focus < 0)));
  states.forEach((b, i) => b.setAttribute("aria-pressed", String(pose === i)));
  names.forEach((b, i) => b.setAttribute("aria-pressed", String(focus === i)));
  document.body.classList.toggle("distance", mode === 1);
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
  const gallery = mode === 0 || mode === 3;
  const first = focus >= 0 ? focus : mode === 3 ? 4 : 0;
  const count = focus >= 0 ? 1 : mode === 2 ? 40 : mode === 1 ? roster.length : mode === 3 ? roster.length - 4 : 4;
  plinth.visible = gallery;
  renderer.shadowMap.enabled = gallery;
  renderer.setScissorTest(gallery);
  if (mode === 1) aim(70, w, h, 1.65, 40, 1.65);
  if (mode === 2) {
    aim(47, w, h, 13, Math.max(14, 30 * h / w), .9);
    camera.lookAt(0, .8, -8);
  }
  swarm.pile.group.visible = false;
  swarm.pile.begin();
  contacts.mesh.visible = !gallery;
  contacts.begin();
  let triangles = 0, calls = 0;
  const showVolumes = volumes.getAttribute("aria-pressed") === "true" && state !== "death";
  for (let i = 0; i < count; i++) {
    const model = models[i + (mode === 2 ? roster.length : first)];
    const { group } = model;
    const kind = roster.indexOf(model.kind);
    const { radius, yaw: turn } = specimens[kind];
    const time = mode === 2 && !paused ? (elapsed + i * .19) % duration : elapsed;
    const col = (i % 8) - 3.5, row = Math.floor(i / 8);
    const x = mode === 1 ? (i - (count - 1) * .5) * 4.55 : col * 3.5;
    const z = mode === 1 ? 0 : -row * 4.7;
    const hover = kind === 2 ? 1.05 : 0;
    if (!gallery && !hover) contacts.add(x, 0, z, profiles[model.kind].radius * (state === "death" ? 1 - time : 1));
    const input: Motion = { state, time: state === "windup" ? time / duration * profiles[model.kind].windup : time,
      facing: yaw + (mode === 1 ? 0 : turn), velocity: 5,
      distance: gallery ? 0 : Math.hypot(x, hover - camera.position.y, z - camera.position.z),
      fade: state === "move" && model.kind === "acechador" ? .81 : 0,
      health: state === "hit" ? .4 : 1, phase, move, id: i, clock: now / 1000 };
    if (mode === 2 && model.kind === "cria" && !showVolumes) {
      swarm.append(input, transform.makeTranslation(x, 0, z));
      continue;
    }
    model.update(input);
    group.visible = true;
    model.weak.position.copy(model.weakPoint);
    model.heart.position.copy(model.secondPoint);
    model.volume.visible = showVolumes;
    model.weak.visible = model.volume.visible && model.kind !== "cria";
    model.heart.visible = model.volume.visible && model.kind === "coloso";
    if (gallery) {
      const width = w / count;
      const x = width * i;
      const space = state === "death" ? 1.65 * Math.min(1, time * 2) : 0;
      const d = (radius + space) * Math.max(3.45 / (width / h), state === "windup" ? 3.9 : 3.19);
      const look = profiles[model.kind].height * .51 + hover;
      group.position.set(0, hover, 0);
      plinth.scale.set(radius * .96, radius * .46, radius * .96);
      renderer.setViewport(x, 0, width, h);
      renderer.setScissor(x, 0, width, h);
      aim(38, width, h, look + d * .135, d, look);
      renderer.render(scene, camera);
      if (group.visible) {
        for (const mesh of model.pile.meshes) if (mesh.count) {
          calls++;
          triangles += mesh.count * mesh.geometry.index!.count / 3;
        }
      }
      group.visible = false;
    } else {
      group.position.set(x, hover, z);
    }
  }
  if (!gallery) {
    swarm.pile.end();
    swarm.pile.group.visible = true;
    swarm.prune();
    contacts.end();
    renderer.setViewport(0, 0, w, h);
    renderer.render(scene, camera);
  }
  const actual = renderer.info.render;
  const text = gallery ? `${calls} ${calls === 1 ? "llamada" : "llamadas"} / ${triangles.toLocaleString()} tris`
    : `${actual.calls} llamadas / ${actual.triangles.toLocaleString()} tris`;
  if (stats.textContent !== text) stats.textContent = text;
});
