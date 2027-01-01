#!/usr/bin/env node
// What a crowd costs: draw calls, triangles and main-thread milliseconds with 0, 12, 24 and 40 enemies,
// the worst frame of a wave arriving and of everybody dying at once. Same seed and same clock every time,
// so two builds can be compared, pictures included.
// Usage: npm run build && node scripts/profile-enemies.mjs [dist] [--shots dir] [--cpu file.cpuprofile [--part steady|arriving|dying]] [--counts 12,24,40] [--rounds 5] [--boss coloso] [--size 960x540]
// The graphics card is left out: while measuring, draws are counted but not made.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import puppeteer from "puppeteer-core";

const args = process.argv.slice(2);
const option = (name) => {
  const i = args.indexOf(name);
  return i < 0 ? null : args.splice(i, 2)[1];
};
const shots = option("--shots");
const cpu = option("--cpu");
/** Which part the --cpu profile covers, with the last count of them: "steady", "arriving" or "dying". */
const part = option("--part") ?? "steady";
const counts = (option("--counts") ?? "0,12,24,40").split(",").map(Number);
/** The whole thing this many times; the table has the middle one of each number. */
const ROUNDS = Number(option("--rounds") ?? 5);
/** One of these on top of the crowd. */
const BOSS = option("--boss");
const KINDS = (option("--kinds") ?? "ascua,astilla,puas,guerrero,escudo,acechador,bombardero,caldera,cria,invocador").split(",");
const DIST = path.resolve(args[0] ?? "dist");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".wasm": "application/wasm", ".json": "application/json", ".woff2": "font/woff2" };

const server = http.createServer((req, res) => {
  const name = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const file = path.join(DIST, name.endsWith("/") ? `${name}index.html` : name);
  if (!file.startsWith(DIST) || !fs.existsSync(file)) return res.writeHead(404).end();
  res.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH,
  channel: process.env.CHROME_PATH ? undefined : "chrome",
  headless: true,
  args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--mute-audio", "--disable-dev-shm-usage", "--js-flags=--expose-gc"],
  defaultViewport: (([width, height]) => ({ width, height }))((option("--size") ?? "960x540").split("x").map(Number)),
  protocolTimeout: 600000,
});

/** Runs before the game: its clock, its dice, its frames and its draws are ours. */
function harness() {
  let seed = 7;
  const gpu = { draw: true, calls: 0, triangles: 0, uploaded: 0 };
  const H = (window.harness = {
    gpu,
    virtual: false,
    now: 0,
    reseed: (s) => (seed = s),
    queue: [],
  });
  // The autopilot restarts the run by itself every so often: it has to be told not to.
  const interval = window.setInterval.bind(window);
  H.timers = [];
  window.setInterval = (fn, every, ...rest) => {
    const id = interval(fn, every, ...rest);
    H.timers.push({ id, every });
    return id;
  };
  Math.random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const real = performance.now.bind(performance);
  H.real = real;
  performance.now = () => (H.virtual ? H.now : real());
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (fn) => (H.virtual ? H.queue.push(fn) : raf((t) => (H.virtual ? H.queue.push(fn) : fn(t))));
  /** One frame, a sixtieth of a second later. Returns its milliseconds of main thread and what it drew. */
  H.frame = () => {
    H.now += 1000 / 60;
    const run = H.queue.splice(0);
    gpu.calls = gpu.triangles = gpu.uploaded = 0;
    const from = real();
    for (const fn of run) fn(H.now);
    return { ms: real() - from, calls: gpu.calls, triangles: gpu.triangles, uploaded: gpu.uploaded };
  };
  const P = WebGL2RenderingContext.prototype;
  const wrap = (name, tris) => {
    const original = P[name];
    P[name] = function (...a) {
      gpu.calls++;
      if (a[0] === this.TRIANGLES) gpu.triangles += tris(a);
      if (gpu.draw) original.apply(this, a);
    };
  };
  wrap("drawElements", (a) => a[1] / 3);
  wrap("drawArrays", (a) => a[2] / 3);
  wrap("drawElementsInstanced", (a) => (a[1] / 3) * a[4]);
  wrap("drawArraysInstanced", (a) => (a[2] / 3) * a[3]);
  for (const name of ["bufferSubData", "bufferData"]) {
    const original = P[name];
    P[name] = function (...a) {
      const data = name === "bufferData" ? a[1] : a[2];
      const length = name === "bufferSubData" ? a[4] : 0;
      gpu.uploaded += typeof data === "number" ? 0 : length ? length * (data.BYTES_PER_ELEMENT ?? 1) : (data?.byteLength ?? 0);
      return original.apply(this, a);
    };
  }
}

/** The crowd of a count: same places every time, the big ones and the small ones mixed. */
function crowd(count, kinds, passive, boss) {
  const f = window.fps, from = window.harness.real();
  for (let i = 0; i < count; i++) {
    const a = i * 2.39996, r = 7 + 24 * Math.sqrt((i + 0.5) / count);
    // The still ones pose in front for the picture; the others come from all sides, like in a run.
    const x = f.player.pos.x + Math.cos(a) * r, z = f.player.pos.z + (passive ? -4 - Math.abs(Math.sin(a)) * r : Math.sin(a) * r);
    const kind = kinds[i % kinds.length];
    f.spawnEnemy(kind, x, kind === "puas" ? 4.5 : 8, z, { passive, yaw: Math.atan2(x - f.player.pos.x, z - f.player.pos.z) });
  }
  if (boss) f.spawnEnemy(boss, f.player.pos.x + 3, 8, f.player.pos.z - 16, { passive, yaw: Math.PI });
  return window.harness.real() - from;
}

const median = (list, q = 0.5) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * q))] ?? 0;
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
await page.evaluateOnNewDocument(harness);
await page.goto(`http://127.0.0.1:${server.address().port}/?debug&demo`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => window.sim && window.fps?.phase() === "playing", { timeout: 300000 });
await new Promise((r) => setTimeout(r, 15000));
await page.addStyleTag({ content: ".fps-hud, .fps-menu, [class*=hud], [class*=frame-time] { opacity: 0 !important }" });

// Only the crowd under test: no autopilot, no waves.
await page.evaluate(() => {
  const h = window.harness;
  h.now = performance.now();
  h.virtual = true;
  h.gpu.draw = false;
  const { SYSTEMS } = window.sim;
  clearInterval(h.timers.find((t) => t.every === 400)?.id);
  SYSTEMS.splice(0, 1);
  SYSTEMS.splice(SYSTEMS.length - 2, 1);
  h.home = { x: -6, z: 42 };
  h.clear = () => {
    for (const s of SYSTEMS) s.reset?.();
    window.fps.input.fire = false;
    window.fps.teleport(h.home.x, 3, h.home.z, 0);
    h.reseed(7);
  };
  // The autopilot still has its fingers on the keys.
  for (const code of ["KeyW", "KeyA", "KeyS", "KeyD"]) window.dispatchEvent(new KeyboardEvent("keyup", { code }));
  h.keepAlive = () => (window.fps.view().health = 100);
});
await new Promise((r) => setTimeout(r, 500));

const step = (n) =>
  page.evaluate(async (n) => {
    const out = [];
    for (let i = 0; i < n; i++) {
      window.harness.keepAlive();
      out.push(window.harness.frame());
      // React commits new creatures between frames.
      await new Promise((r) => setTimeout(r, 0));
    }
    return out;
  }, n);

const shot = async (name) => {
  if (!shots) return;
  fs.mkdirSync(shots, { recursive: true });
  await page.evaluate(() => (window.harness.gpu.draw = true));
  const data = await page.evaluate(() => {
    // Twice: the first one drawn can find a canvas that has just changed size.
    for (let i = 0; i < 2; i++) {
      window.harness.now -= 1000 / 60;
      window.harness.frame();
    }
    return document.querySelector("canvas").toDataURL("image/png");
  });
  await page.evaluate(() => (window.harness.gpu.draw = false));
  fs.writeFileSync(path.join(shots, `${name}.png`), Buffer.from(data.split(",")[1], "base64"));
};

// The game's own loop takes a moment to end up in our hands.
for (let ran = 0; ran < 40; ) ran += (await step(5)).filter((f) => f.calls > 0).length;

const client = await page.createCDPSession();
await client.send("HeapProfiler.enable");
await client.send("Profiler.enable");
await client.send("Profiler.setSamplingInterval", { interval: 200 });
const runs = [];
for (let round = 0; round < ROUNDS; round++) for (const passive of [true, false])
  for (const count of counts) {
    const mine = (name) => cpu && part === name && !round && !passive && count === counts.at(-1);
    const record = async (name) => mine(name) && client.send("Profiler.start");
    const save = async (name) => mine(name) && fs.writeFileSync(cpu, JSON.stringify((await client.send("Profiler.stop")).profile));
    await page.evaluate(() => window.harness.clear());
    await step(20);
    await record("arriving");
    const arrival = await page.evaluate(crowd, count, KINDS, passive, count ? BOSS : null);
    const wave = await step(12);
    await save("arriving");
    await step(passive ? 90 : 60);
    if (passive && !round) await shot(`crowd-${count}`);
    await client.send("HeapProfiler.collectGarbage");
    await record("steady");
    const before = await client.send("Runtime.getHeapUsage");
    const frames = await step(40);
    const after = await client.send("Runtime.getHeapUsage");
    const steady = [...frames, ...(await step(160))];
    await save("steady");
    // Everybody at once.
    await record("dying");
    await page.evaluate(() => {
      const f = window.fps, V = f.player.pos.constructor;
      for (const e of f.enemies)
        f.spawnProjectile({ kind: "jaguar", owner: "player", pos: new V(e.pos.x, e.pos.y + e.def.height + 0.3, e.pos.z), vel: new V(0, -60, 0), damage: 1e7, cause: "profile", life: 0.5 });
    });
    const death = await step(14);
    if (passive && !round) await shot(`dying-${count}`);
    death.push(...(await step(40)));
    await save("dying");
    const left = await page.evaluate(() => window.fps.enemies.filter((e) => e.state !== "dying").length);
    if (left) console.log(`${left} of ${count} are still there`);
    runs.push({
      crowd: passive ? "still" : "hunting",
      enemies: count,
      calls: median(steady.map((f) => f.calls)),
      triangles: Math.round(median(steady.map((f) => f.triangles))),
      "ms median": +median(steady.map((f) => f.ms)).toFixed(2),
      "ms p95": +median(steady.map((f) => f.ms), 0.95).toFixed(2),
      "ms arriving": +(arrival + Math.max(...wave.map((f) => f.ms))).toFixed(1),
      "ms all dying": +Math.max(...death.map((f) => f.ms)).toFixed(1),
      "upload kB": Math.round(median(steady.map((f) => f.uploaded)) / 1024),
      "garbage kB": Math.max(0, Math.round((after.usedSize - before.usedSize) / 40 / 1024)),
    });
    await step(60);
  }
const table = new Map(runs.map((r) => [`${r.crowd} ${r.enemies}`, r]));
for (const [key, row] of table)
  for (const field of Object.keys(row).slice(2))
    row[field] = median(runs.filter((r) => `${r.crowd} ${r.enemies}` === key).map((r) => r[field]));
console.table([...table.values()]);
if (errors.length) console.log("errors:", [...new Set(errors)].slice(0, 5));
await browser.close();
server.close();
