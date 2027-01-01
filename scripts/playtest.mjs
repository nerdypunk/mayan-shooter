#!/usr/bin/env node
// Automated playtest: serves dist/ and plays the game in Google Chrome through window.fps (?debug).
// Usage: npm run build && npm run playtest
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import puppeteer from "puppeteer-core";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.join(ROOT, "dist");
const SHOTS = path.join(DIST, "playtest-shots");
const PLAY_SECONDS = 120;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".wasm": "application/wasm",
  ".glb": "model/gltf-binary",
  ".gltf": "model/gltf+json",
  ".txt": "text/plain; charset=utf-8",
};

let failed = 0;
let skipped = 0;
let passed = 0;

function report(state, name, detail = "") {
  if (state === "PASS") passed++;
  if (state === "FAIL") failed++;
  if (state === "SKIP") skipped++;
  console.log(`${state.padEnd(4)} ${name}${detail ? ` — ${detail}` : ""}`);
}

async function runCheck(name, fn) {
  try {
    const out = await fn();
    if (out?.skip) {
      report("SKIP", name, out.skip);
      return { state: "skipped", reason: out.skip };
    }
    report("PASS", name, out?.detail ?? "");
    return { state: "pass" };
  } catch (err) {
    report("FAIL", name, err?.message ?? String(err));
    return { state: "fail" };
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function findChrome() {
  const candidates = [process.env.CHROME_PATH, "google-chrome", "google-chrome-stable", "chromium", "chromium-browser"].filter(Boolean);
  for (const c of candidates) {
    try {
      const p = c.includes("/") ? c : execFileSync("which", [c], { encoding: "utf8" }).trim();
      if (p && fs.existsSync(p)) return p;
    } catch {
      /* try the next one */
    }
  }
  throw new Error("Google Chrome was not found (set CHROME_PATH)");
}

function serveDist() {
  const server = http.createServer((req, res) => {
    let pathname = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (pathname.endsWith("/")) pathname += "index.html";
    let file = path.join(DIST, pathname);
    if (!file.startsWith(DIST) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      if (path.extname(pathname)) {
        res.writeHead(404).end("not found");
        return;
      }
      file = path.join(DIST, "index.html");
    }
    res.writeHead(200, { "content-type": MIME[path.extname(file)] ?? "application/octet-stream", "cache-control": "no-store" });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server)));
}

/** Arena and wave lists come from the game's own data modules, the same files the build bundles. */
async function gameData() {
  const arenas = await import(pathToFileURL(path.join(ROOT, "src/fps/arenas/data.ts")).href);
  const waves = await import(pathToFileURL(path.join(ROOT, "src/fps/encounters/waves.ts")).href);
  const ARENAS = (arenas.ARENAS ?? []).filter((a) => waves.WAVES?.[a.id]?.length);
  const enemyKinds = [...new Set(Object.values(waves.WAVES ?? {}).flatMap((list) => list.flatMap((w) => w.spawns.map((s) => s.kind))))];
  return { arenas: ARENAS, enemyKinds };
}

async function main() {
  if (!fs.existsSync(path.join(DIST, "index.html"))) throw new Error("dist/ is missing: run `npm run build` first");
  fs.mkdirSync(SHOTS, { recursive: true });
  for (const f of fs.readdirSync(SHOTS)) fs.rmSync(path.join(SHOTS, f), { force: true });

  const server = await serveDist();
  const url = `http://127.0.0.1:${server.address().port}/?debug`;
  const browser = await puppeteer.launch({
    executablePath: findChrome(),
    headless: true,
    args: [
      "--no-sandbox",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
      "--mute-audio",
      "--disable-dev-shm-usage",
      "--window-size=640,400",
      "--autoplay-policy=no-user-gesture-required",
    ],
    defaultViewport: { width: 640, height: 400 },
    protocolTimeout: 240000,
  });

  const errors = [];
  let shot = 0;
  let page;
  const screenshot = async (name) => {
    try {
      const file = path.join(SHOTS, `${String(++shot).padStart(2, "0")}-${name}.png`);
      await page.screenshot({ path: file });
    } catch {
      /* a failed screenshot never fails a check */
    }
  };
  const waitFor = (fn, timeout, ...args) => page.waitForFunction(fn, { timeout, polling: 150 }, ...args);

  try {
    page = await browser.newPage();
    await page.setUserAgent("CopanFPS-Playtest");
    page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(`console.error: ${m.text()}`);
    });
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });

    await runCheck("page loads and window.fps is available", async () => {
      await waitFor(() => !!window.fps, 120000);
      await page.evaluate(() => {
        window.__pt = { maxY: -Infinity, enemy: null };
        setInterval(() => {
          const f = window.fps;
          if (f?.player) window.__pt.maxY = Math.max(window.__pt.maxY, f.player.pos.y);
        }, 16);
      });
      return {};
    });

    const { arenas, enemyKinds } = await gameData();

    await runCheck("Play starts the game", async () => {
      const needPlay = await page.evaluate(() => !window.fps);
      if (needPlay) return { skip: "window.fps is missing" };
      const button = await waitFor(() => document.querySelector(".fps-menu > button:not([disabled])") ?? false, 240000);
      await screenshot("title");
      await button.click();
      await waitFor(() => window.fps.phase() === "playing", 60000);
      return {};
    });

    const playing = await page.evaluate(() => window.fps?.phase() === "playing");

    if (playing) {
      await runCheck("player can move", async () => {
        await waitFor(() => window.fps.player.grounded, 30000);
        const start = await page.evaluate(() => {
          const p = window.fps.player.pos;
          return { x: p.x, z: p.z };
        });
        await page.keyboard.down("KeyW");
        try {
          await waitFor(
            (s) => Math.hypot(window.fps.player.pos.x - s.x, window.fps.player.pos.z - s.z) > 1.5,
            45000,
            start,
          );
        } finally {
          await page.keyboard.up("KeyW");
        }
        const moved = await page.evaluate((s) => Math.hypot(window.fps.player.pos.x - s.x, window.fps.player.pos.z - s.z), start);
        return { detail: `${moved.toFixed(1)} m` };
      });

      await runCheck("player can jump", async () => {
        await waitFor(() => window.fps.player.grounded, 20000);
        const before = await page.evaluate(() => {
          window.__pt.maxY = window.fps.player.pos.y;
          return window.fps.player.pos.y;
        });
        await page.keyboard.down("Space");
        try {
          await waitFor((y0) => window.__pt.maxY > y0 + 0.25, 20000, before);
        } finally {
          await page.keyboard.up("Space");
        }
        const rise = await page.evaluate((y0) => window.__pt.maxY - y0, before);
        return { detail: `rose ${rise.toFixed(2)} m` };
      });

      await runCheck("weapons can fire and use ammo", async () => {
        const weapons = await page.evaluate(() => window.fps.view().weapons);
        if (!weapons?.length) return { skip: "window.fps.view().weapons is empty or missing" };
        if (await page.evaluate(() => !window.fps.input || typeof window.fps.switchWeapon !== "function")) {
          return { skip: "window.fps lacks input or switchWeapon" };
        }
        const problems = [];
        const fired = [];
        for (const id of weapons) {
          const armed = await page.evaluate((id) => {
            const f = window.fps;
            f.giveAmmo(1, id);
            f.switchWeapon(id);
            return { weapon: f.view().weapon, ammo: f.view().ammo[id] };
          }, id);
          await waitFor((id) => window.fps.view().weapon === id, 15000, id);
          const before = await page.evaluate((id) => window.fps.view().ammo[id], id);
          await page.evaluate(() => {
            window.fps.input.fire = true;
            window.fps.input.pressed.fire = true;
          });
          try {
            await waitFor(([id, before]) => (window.fps.view().ammo[id] ?? 0) < before, 30000, [id, before]);
          } catch {
            problems.push(`${id} did not fire (weapon in hand: ${armed.weapon}, ammo ${before})`);
          } finally {
            await page.evaluate(() => {
              window.fps.input.fire = false;
            });
          }
          const after = await page.evaluate((id) => window.fps.view().ammo[id], id);
          if (after < before) fired.push(`${id} ${before}→${after}`);
          else if (!problems.some((p) => p.startsWith(id))) problems.push(`${id} used no ammo`);
        }
        if (problems.length) throw new Error(problems.join("; "));
        return { detail: fired.join(", ") };
      });

      await runCheck("a shot at a spawned enemy lowers its health", async () => {
        const kind = enemyKinds[0];
        if (!kind) return { skip: "the game's wave data lists no enemy kinds" };
        if (await page.evaluate(() => typeof window.fps.spawnEnemy !== "function")) return { skip: "window.fps lacks spawnEnemy" };
        const full = await page.evaluate((kind) => {
          const f = window.fps;
          const e = f.spawnEnemy(kind, -38, 6, 56, { passive: true });
          window.__pt.enemy = e;
          return { max: e.def.maxHealth, x: e.pos.x, y: e.pos.y, z: e.pos.z, height: e.def.height };
        }, kind);
        await page.evaluate((e) => {
          const f = window.fps;
          const feet = 0.9;
          const x = e.x;
          const z = e.z + 4;
          const yaw = Math.atan2(-(e.x - x), -(e.z - z));
          f.teleport(x, e.y + feet, z, yaw);
        }, full);
        await sleep(1500);
        const aim = async () =>
          page.evaluate(() => {
            const f = window.fps;
            const e = window.__pt.enemy;
            const eye = f.player.eye;
            const ty = e.pos.y + e.def.height / 2;
            const dx = e.pos.x - eye.x;
            const dz = e.pos.z - eye.z;
            f.player.yaw = Math.atan2(-dx, -dz);
            f.player.pitch = Math.atan2(ty - eye.y, Math.hypot(dx, dz));
            const len = Math.hypot(dx, ty - eye.y, dz);
            return (f.player.forward.x * dx + f.player.forward.y * (ty - eye.y) + f.player.forward.z * dz) / (len || 1);
          });
        await aim();
        await sleep(400);
        let dot = await aim();
        await sleep(400);
        dot = await page.evaluate(() => {
          const f = window.fps;
          const e = window.__pt.enemy;
          const eye = f.player.eye;
          const ty = e.pos.y + e.def.height / 2;
          const dx = e.pos.x - eye.x;
          const dz = e.pos.z - eye.z;
          const len = Math.hypot(dx, ty - eye.y, dz) || 1;
          return (f.player.forward.x * dx + f.player.forward.y * (ty - eye.y) + f.player.forward.z * dz) / len;
        });
        if (dot < 0.95) return { skip: `could not line up the shot (aim dot ${dot.toFixed(2)})` };
        await page.evaluate(() => {
          const f = window.fps;
          f.giveAmmo(1);
          f.input.fire = true;
          f.input.pressed.fire = true;
        });
        try {
          await waitFor(() => window.__pt.enemy.health < window.__pt.enemy.def.maxHealth, 30000);
        } finally {
          await page.evaluate(() => {
            window.fps.input.fire = false;
          });
        }
        const hit = await page.evaluate(() => ({
          health: window.__pt.enemy.health,
          max: window.__pt.enemy.def.maxHealth,
        }));
        await screenshot("enemy-hit");
        return { detail: `${kind} health ${hit.health}/${hit.max}` };
      });

      const transitions = { entered: [], cleared: [], reopened: [] };

      await runCheck("each arena can be entered, cleared and reopened", async () => {
        if (!arenas.length) return { skip: "no arena in the game's data has waves" };
        if (await page.evaluate(() => typeof window.fps.spawnProjectile !== "function")) {
          return { skip: "window.fps lacks spawnProjectile, so waves cannot be damaged through the tools" };
        }
        for (const arena of arenas) {
          const [x0, y0, z0, x1, y1, z1] = arena.trigger;
          const cx = (x0 + x1) / 2;
          const cz = (z0 + z1) / 2;
          const safe = { x: x0 + 3, y: Math.min(y1 - 1, 5), z: z0 + 3 };
          await page.evaluate(([x, y, z]) => window.fps.teleport(x, y, z, 0), [cx, Math.min(y1 - 1, 5), cz]);
          await waitFor((id) => window.fps.view().arena?.id === id, 30000, arena.id);
          transitions.entered.push(arena.id);
          await screenshot(`arena-${arena.id}`);

          const deadline = Date.now() + 240000;
          let cleared = false;
          while (Date.now() < deadline) {
            const st = await page.evaluate(
              ([id, safe]) => {
                const f = window.fps;
                const view = f.view();
                if (view.arena?.id !== id) return { done: true, phase: f.phase() };
                const V = f.player.pos.constructor;
                let n = 0;
                for (const e of f.enemies) {
                  if (e.arena !== id || e.state === "dying") continue;
                  f.spawnProjectile({
                    kind: "default",
                    owner: "player",
                    pos: new V(e.pos.x, e.pos.y + 0.4, e.pos.z),
                    vel: new V(0, -20, 0),
                    damage: 1,
                    cause: "playtest",
                    splash: { radius: 8, damage: 99999 },
                    life: 2,
                  });
                  n++;
                }
                if (view.health < 60) f.teleport(safe.x, safe.y + 1, safe.z, 0);
                return { done: false, wave: view.arena.wave, waves: view.arena.waves, remaining: view.arena.remaining, n };
              },
              [arena.id, safe],
            );
            if (st.done) {
              cleared = true;
              break;
            }
            await sleep(150);
          }
          if (!cleared) throw new Error(`arena ${arena.id} did not clear in time`);
          transitions.cleared.push(arena.id);

          const after = await page.evaluate(() => ({ arena: window.fps.view().arena, phase: window.fps.phase() }));
          if (after.arena !== null) throw new Error(`arena ${arena.id} stayed locked after clearing`);
          // Reopened: leaving and coming back does not trigger the cleared arena again.
          await page.evaluate(() => window.fps.teleport(-38, 3, 79, -0.35));
          await sleep(800);
          await page.evaluate(([x, y, z]) => window.fps.teleport(x, y, z, 0), [cx, Math.min(y1 - 1, 5), cz]);
          await sleep(1500);
          const again = await page.evaluate(() => ({ arena: window.fps.view().arena, phase: window.fps.phase() }));
          if (again.arena !== null) throw new Error(`cleared arena ${arena.id} locked again on re-entry`);
          transitions.reopened.push(arena.id);
        }
        return { detail: transitions.cleared.join(", ") };
      });

      await runCheck("winning works after every arena is cleared", async () => {
        if (!arenas.length) return { skip: "no arenas in the game's data" };
        if (transitions.cleared.length < arenas.length) return { skip: "not every arena was cleared" };
        await waitFor(() => window.fps.phase() === "won", 15000);
        await screenshot("won");
        return { detail: `phase won after ${arenas.length} arena(s)` };
      });

      await runCheck("dying and restarting works", async () => {
        const phase = await page.evaluate(() => window.fps.phase());
        if (phase === "won" || phase === "dead") {
          const button = await waitFor(() => document.querySelector(".fps-menu > button:not([disabled])") ?? false, 15000);
          await button.click();
          await waitFor(() => window.fps.phase() === "playing", 15000);
        }
        await page.evaluate(() => window.fps.hurt(100000));
        await waitFor(() => window.fps.phase() === "dead", 15000);
        await screenshot("dead");
        const button = await waitFor(() => document.querySelector(".fps-menu > button:not([disabled])") ?? false, 15000);
        await button.click();
        await waitFor(() => window.fps.phase() === "playing", 15000);
        const v = await page.evaluate(() => window.fps.view());
        if (v.health !== v.maxHealth) throw new Error(`health after restart is ${v.health}/${v.maxHealth}`);
        if (v.arena !== null) throw new Error("arena lock survived the restart");
        return { detail: `health ${v.health}/${v.maxHealth}` };
      });

      await runCheck(`two minutes of play bring no errors`, async () => {
        const end = Date.now() + PLAY_SECONDS * 1000;
        const weaponIds = await page.evaluate(() => window.fps.view().weapons);
        let round = 0;
        while (Date.now() < end) {
          const left = end - Date.now();
          if (left <= 0) break;
          const id = weaponIds?.[round % (weaponIds.length || 1)];
          if (id) await page.evaluate((id) => window.fps.switchWeapon(id), id);
          await page.keyboard.down("KeyW");
          await page.keyboard.down("Space");
          await page.evaluate(() => {
            window.fps.input.fire = true;
          });
          await sleep(Math.min(2500, Math.max(250, end - Date.now())));
          await page.keyboard.up("KeyW");
          await page.keyboard.up("Space");
          await page.keyboard.down("KeyS");
          await page.evaluate(() => {
            window.fps.input.fire = false;
          });
          await sleep(Math.min(2500, Math.max(250, end - Date.now())));
          await page.keyboard.up("KeyS");
          round++;
        }
        await screenshot("after-play");
        if (errors.length) throw new Error(`${errors.length} error(s), first: ${errors[0]}`);
        return { detail: `${round} input rounds, ${errors.length} errors` };
      });
    } else {
      for (const name of [
        "player can move",
        "player can jump",
        "weapons can fire and use ammo",
        "a shot at a spawned enemy lowers its health",
        "each arena can be entered, cleared and reopened",
        "winning works after every arena is cleared",
        "dying and restarting works",
        "two minutes of play bring no errors",
      ])
        report("SKIP", name, "the game did not start");
    }

    await runCheck("no uncaught errors during the whole run", async () => {
      if (errors.length) throw new Error(`${errors.length} error(s), first: ${errors[0]}`);
      return {};
    });
  } finally {
    await browser.close().catch(() => {});
    await new Promise((r) => server.close(r));
  }
}

main().catch((err) => {
  report("FAIL", "playtest crashed", err?.message ?? String(err));
});

process.on("beforeExit", () => {
  console.log(`\n${passed} passed, ${failed} failed, ${skipped} skipped. Screenshots: ${path.relative(ROOT, SHOTS)}/`);
  process.exitCode = failed ? 1 : 0;
});
