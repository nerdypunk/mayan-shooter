import { SFX, originals } from "./index";
import { combat, mix } from "./scene";

const $ = selector => document.querySelector(selector);
const en = () => document.documentElement.lang === "en";
const tr = (es, english) => en() ? english : es;
const words = {
  weapons:"Arsenal|Weapons",fire:"Disparo|Fire",switch:"Cambio|Draw",start:"Arranque|Spin-up",stop:"Freno|Spin-down",
  dry:"Sin munición|Empty",idle:"En reposo|Idle",alert:"Alerta|Alert",windup:"Preparación|Wind-up",attack:"Ataque|Attack",
  hurt:"Herida|Hurt",stagger:"Aturdimiento|Stagger",death:"Muerte|Death",spawn:"Aparición|Spawn",puas:"Púas|Púas",cria:"Cría|Cría",
  combat:"Combate|Combat",body:"Movimiento|Movement",world:"Entorno|World",events:"Eventos|Events",
  player:"Jugador|Player",step:"Paso|Step",stone:"Piedra|Stone",earth:"Tierra|Earth",grass:"Pasto|Grass",wood:"Madera|Wood",
  jump:"Salto|Jump",airjump:"Salto doble|Double jump",land:"Aterrizaje|Landing",mantle:"Trepar|Mantle",heart:"Latido|Heartbeat",
  armor:"Armadura|Armor",hit:"Impacto|Impact",flesh:"Carne|Flesh",enemy:"Enemigo|Enemy",kill:"Baja|Kill",weak:"Punto débil|Weak spot",
  explosion:"Explosión|Explosion",melee:"Cuerpo a cuerpo|Melee",swing:"Golpe|Swing",finisher:"Remate|Finisher",tool:"Extractor|Extractor",
  use:"Activación|Activate",ready:"Listo|Ready",pickup:"Recoger|Pickup",weapon:"Arma|Weapon",health:"Salud|Health",ammo:"Munición|Ammo",
  lock:"Cierre|Lock",wave:"Oleada|Wave",clear:"Apertura|Release",victory:"Victoria|Victory",ui:"Menú|Menu",move:"Selección|Move",
  press:"Confirmar|Confirm",ambient:"Ambiente|Ambient",wind:"Viento|Wind",night:"Selva nocturna|Jungle at night",
  bullet:"Bala|Bullet",whiz:"Roce|Near miss",ricochet:"Rebote|Ricochet",bone:"Hueso|Bone",
  shell:"Casquillo|Shell",brass:"Latón|Brass",hull:"Cartucho|Hull",
  xp:"XP|XP",crush:"Aplastamiento|Crush",chain:"Cadena|Chain",rampage:"Masacre|Rampage",
};
const word = key => words[key]?.split("|")[Number(en())] ?? key[0].toUpperCase() + key.slice(1);
const groups = {weapons:[], combat:[], body:[], world:[], events:[]};
for (const key of originals) {
  const name = /^(jaguar|serpiente|eclipse|dry|shell)/.test(key) ? "weapons"
    : /^(melee|finisher|tool|hit|bullet|explosion)/.test(key) ? "combat"
    : key.startsWith("player.") ? "body"
    : key.startsWith("ambient.") ? "world"
    : /^(arena|pickup|victory|ui)/.test(key) ? "events" : key.split(".")[0];
  (groups[name] ??= []).push(key);
}
const order = ["jaguar.fire","serpiente.fire","eclipse.fire"];
groups.weapons.sort((a,b) => (order.indexOf(a) + 4) % 4 - (order.indexOf(b) + 4) % 4);
const context = new AudioContext({sampleRate:48000});
const gain = context.createGain();
gain.connect(context.destination);
const cache = new Map();
function load(url) {
  if (!cache.has(url)) cache.set(url, fetch(url).then(r => r.arrayBuffer()).then(data => context.decodeAudioData(data)));
  return cache.get(url);
}
let group = "weapons", key = "jaguar.fire", take = 0, source, fade, start, buffer, ticket = 0, scene;
function title(id) {
  if (id === "mix") return tr("Combate","Combat");
  if (id === "ambient.fire") return tr("Brasero","Brazier");
  if (id === "finisher.start") return tr("Remate · Cuchillas","Finisher · Blades");
  if (id === "finisher.hit") return tr("Remate · Golpe","Finisher · Strike");
  return id.replace(/^(player|ambient)\./, "").split(".").map(word).join(" · ");
}
const canvas = $("canvas");
const pad = x => String(x).padStart(2, "0");
let wave, bars, viewWidth, peak, timer;
function paint(progress = 0) {
  const ctx = canvas.getContext("2d");
  const w = canvas.clientWidth * 2;
  const h = canvas.clientHeight * 2;
  if (!buffer || !w) return;
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  if (wave !== buffer || viewWidth !== w) {
    wave = buffer;
    viewWidth = w;
    const samples = buffer.getChannelData(0);
    const stride = Math.ceil(samples.length / w * 6);
    peak = 0;
    bars = [];
    for (let i = 0; i < samples.length; i += stride) {
      let hi = 0;
      for (let j = i; j < Math.min(i + stride, samples.length); j++) hi = Math.max(hi, Math.abs(samples[j]));
      peak = Math.max(peak, hi);
      bars.push(hi);
    }
  }
  ctx.clearRect(0, 0, w, h);
  bars.forEach((v, i) => {
    const height = Math.max(2, (v / peak) ** .66 * h * .91);
    ctx.fillStyle = i / bars.length < progress ? "#89efd7" : "#ff8857";
    ctx.fillRect(i * w / bars.length, (h-height)/2, 4, height);
  });
  $("#duration").textContent = `${buffer.duration.toFixed(2)} s`;
}
function frame() {
  if (!source) return;
  const elapsed = context.currentTime - start;
  $("#time").textContent = `${elapsed.toFixed(2)} s`;
  paint(elapsed / buffer.duration);
  timer = requestAnimationFrame(frame);
}
function stop() {
  ticket++;
  cancelAnimationFrame(timer);
  if (source) {
    source.onended = null;
    const now = context.currentTime;
    fade.gain.setValueAtTime(1, now);
    fade.gain.linearRampToValueAtTime(0, now + .008);
    source.stop(now + .009);
    source = null;
  }
  $("#go").textContent = tr("▶ Tocar","▶ Play");
  $("#time").textContent = "0.00 s";
  paint();
}
async function select(id, i, play = true) {
  stop();
  if (play) void context.resume();
  const active = ticket;
  key = id;
  take = i;
  display();
  $("#time").textContent = "…";
  try {
    const b = await (id === "mix" ? (scene ??= mix(combat(), 14, load).then(m => m.buffer)) : load(SFX[key].files[i]));
    if (active !== ticket) return;
    buffer = b;
    $("#time").textContent = "0.00 s";
    paint();
    if (play) {
      source = new AudioBufferSourceNode(context, {buffer});
      fade = context.createGain();
      source.connect(fade).connect(gain);
      source.onended = () => { source = null; stop(); };
      source.start();
      start = context.currentTime;
      $("#go").textContent = tr("■ Parar","■ Stop");
      frame();
    }
  } catch (e) {
    if (active === ticket) $("#time").textContent = tr("Error de audio","Audio error");
    console.error(e);
    cache.clear();
    scene = null;
  }
}
function button(text, action, cls = "") {
  const b = document.createElement("button");
  b.textContent = text;
  b.className = cls;
  b.onclick = action;
  return b;
}
function display() {
  const n = Object.values(groups).flat().reduce((n, id) => n + SFX[id].files.length,0);
  $("#sub").textContent = tr(`Banco de sonido / ${n} tomas`,`Sound bank / ${n} takes`);
  $("#lang").textContent = tr("EN","ES");
  $("#level").textContent = tr("Volumen","Volume");
  $("#scene").textContent = tr("▶ Escuchá el combate","▶ Play combat scene");
  $("#takes").textContent = tr("Tomas","Takes");
  $("#category").textContent = word(group);
  $("#code").textContent = key === "mix" ? tr("Mezcla / Estéreo","Mix / Stereo") : `SFX / ${tr("Toma","Take")} ${pad(take+1)}`;
  $("h1").textContent = title(key);
  $("nav").replaceChildren(...Object.keys(groups).map(g => button(word(g), () => {
    group = g;
    display();
    $("nav .active").scrollIntoView({block:"nearest", inline:"nearest"});
    if ($("#library").getBoundingClientRect().top < 0) $("#library").scrollIntoView();
  }, g === group ? "active" : "")));
  $("#list").replaceChildren(...groups[group].map(id => {
    const row = document.createElement("div");
    row.className = `clip ${id === key ? "chosen" : ""}`;
    row.append(button(title(id), () => select(id, id === key ? (take + 1) % SFX[id].files.length : 0), "name"));
    SFX[id].files.forEach((_, i) => {
      const b = button(pad(i+1), () => select(id,i), `take ${id === key && take === i ? "active" : ""}`);
      b.setAttribute("aria-label", `${title(id)} ${pad(i+1)}`);
      row.append(b);
    });
    return row;
  }));
}
$("#gain").oninput = e => {
  gain.gain.value = e.target.value / 100;
  $("output").textContent = `${e.target.value}%`;
};
$("#gain").dispatchEvent(new Event("input"));
$("#lang").onclick = () => {
  document.documentElement.lang = tr("en","es");
  stop();
  display();
};
$("#go").onclick = () => source ? stop() : select(key,take);
$("#scene").onclick = () => select("mix",0);
window.onresize = () => paint();
window.onkeydown = e => { if (e.key === "Escape") stop(); };
select(key,take,false);
