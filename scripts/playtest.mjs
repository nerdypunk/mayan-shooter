#!/usr/bin/env node
// Automated playtest for the survival game: serves dist/ and plays it in Google Chrome through window.fps (?debug).
// Usage: npm run build && npm run playtest
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.join(ROOT, "dist");
const SHOTS = path.join(DIST, "playtest-shots");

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
      return { state: "skipped" };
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
      await page.screenshot({ path: path.join(SHOTS, `${String(++shot).padStart(2, "0")}-${name}.png`) });
    } catch {
      /* a failed screenshot never fails a check */
    }
  };
  const waitFor = (fn, timeout, ...args) => page.waitForFunction(fn, { timeout, polling: 150 }, ...args);
  const readyButton = () =>
    waitFor(() => {
      const b = document.querySelector(".fps-menu nav button.go");
      const nav = document.querySelector(".fps-menu nav");
      return b && nav && !nav.inert && !b.disabled ? b : false;
    }, 30000);

  try {
    page = await browser.newPage();
    page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(`console.error: ${m.text()}`);
    });
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });

    await runCheck("page loads and window.fps is available", async () => {
      await waitFor(() => !!window.fps, 120000);
      await page.evaluate(() => {
        // Nobody plays meanwhile, so the creatures would kill the player before the last checks.
        window.__pt = { maxY: -Infinity, keep: true };
        const watch = () => {
          const f = window.fps;
          window.__pt.maxY = Math.max(window.__pt.maxY, f.player.pos.y);
          if (window.__pt.keep && f.phase() === "playing") f.heal(100);
          requestAnimationFrame(watch);
        };
        watch();
      });
      return {};
    });

    await runCheck("Play starts the game", async () => {
      await waitFor(() => !!document.querySelector(".fps-menu nav button.go"), 240000);
      await screenshot("title");
      const button = await readyButton();
      await button.click();
      await waitFor(() => window.fps.phase() === "playing", 30000);
      return {};
    });

    const playing = await page.evaluate(() => window.fps?.phase() === "playing");
    if (playing) {
      await runCheck("player can move", async () => {
        await waitFor(() => window.fps.player.grounded, 30000);
        const start = await page.evaluate(() => ({ x: window.fps.player.pos.x, z: window.fps.player.pos.z }));
        await page.keyboard.down("KeyW");
        try {
          await waitFor((s) => Math.hypot(window.fps.player.pos.x - s.x, window.fps.player.pos.z - s.z) > 1.5, 45000, start);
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
        // In seconds of the game: half a second of it may be a single frame here, and a jump can fall between two.
        const from = await page.evaluate(() => window.fps.time());
        let up = false;
        for (let i = 1; i <= 5 && !up; i++) {
          await page.keyboard.down("Space");
          try {
            await waitFor(([y0, until]) => window.__pt.maxY > y0 + 0.25 || window.fps.time() > until, 120000, [before, from + i * 2]);
          } finally {
            await page.keyboard.up("Space");
          }
          up = await page.evaluate((y0) => window.__pt.maxY > y0 + 0.25, before);
        }
        if (!up) throw new Error("no jump in 10 seconds of game time");
        const rise = await page.evaluate((y0) => window.__pt.maxY - y0, before);
        return { detail: `rose ${rise.toFixed(2)} m` };
      });

      await runCheck("a survival wave starts", async () => {
        await waitFor(() => (window.fps.view().arena?.wave ?? 0) >= 1, 90000);
        const arena = await page.evaluate(() => window.fps.view().arena);
        await screenshot("wave-started");
        return { detail: `wave ${arena.wave} in ${arena.id}` };
      });

      await runCheck("an enemy dies", async () => {
        if (await page.evaluate(() => typeof window.fps.spawnProjectile !== "function")) return { skip: "window.fps lacks spawnProjectile" };
        await waitFor(() => window.fps.enemies.some((e) => e.state !== "dying" && !e.passive), 90000);
        const before = await page.evaluate(() => window.fps.view().kills);
        const target = await page.evaluate(() => {
          const e = window.fps.enemies.find((x) => x.state !== "dying" && !x.passive);
          return { id: e.id, kind: e.def.kind, x: e.pos.x, y: e.pos.y, z: e.pos.z };
        });
        await page.evaluate((t) => {
          const f = window.fps;
          const V = f.player.pos.constructor;
          f.spawnProjectile({
            kind: "eclipse",
            owner: "player",
            pos: new V(t.x, t.y + 0.4, t.z),
            vel: new V(0, -20, 0),
            damage: 1,
            cause: "playtest",
            splash: { radius: 6, damage: 99999 },
            life: 2,
          });
        }, target);
        await waitFor((b) => window.fps.view().kills > b, 30000, before);
        await screenshot("enemy-died");
        const kills = await page.evaluate(() => window.fps.view().kills);
        return { detail: `${target.kind}, kills ${before}→${kills}` };
      });

      await runCheck("the three guns are in hand", async () => {
        const weapons = await page.evaluate(() => window.fps.view().weapons);
        if (!weapons?.length) return { skip: "window.fps.view().weapons is empty or missing" };
        const missing = ["jaguar", "serpiente", "eclipse"].filter((id) => !weapons.includes(id));
        if (missing.length) throw new Error(`missing ${missing.join(", ")} (owned: ${weapons.join(", ")})`);
        return { detail: weapons.join(", ") };
      });

      for (const id of ["jaguar", "serpiente", "eclipse"]) {
        await runCheck(`gun "${id}" fires and uses ammo`, async () => {
          const before = await page.evaluate((id) => {
            const f = window.fps;
            if (!f.view().weapons.includes(id)) return null;
            f.giveAmmo(1, id);
            f.switchWeapon(id);
            return f.view().ammo[id];
          }, id);
          if (before === null) return { skip: `the player does not own ${id}` };
          await waitFor((id) => window.fps.view().weapon === id, 15000, id);
          await page.evaluate(() => {
            window.fps.input.fire = true;
            window.fps.input.pressed.fire = true;
          });
          try {
            await waitFor(([id, before]) => (window.fps.view().ammo[id] ?? 0) < before, 30000, [id, before]);
          } finally {
            await page.evaluate(() => {
              window.fps.input.fire = false;
            });
          }
          const after = await page.evaluate((id) => window.fps.view().ammo[id], id);
          return { detail: `${before}→${after}` };
        });
      }

      await runCheck("dying and restarting works", async () => {
        await page.evaluate(() => {
          window.__pt.keep = false;
          window.fps.hurt(100000);
        });
        await waitFor(() => window.fps.phase() === "dead", 20000);
        await screenshot("dead");
        const button = await readyButton();
        await button.click();
        await waitFor(() => window.fps.phase() === "playing", 20000);
        const v = await page.evaluate(() => window.fps.view());
        if (v.health !== v.maxHealth) throw new Error(`health after restart is ${v.health}/${v.maxHealth}`);
        if (v.kills !== 0) throw new Error(`kills after restart is ${v.kills}`);
        await screenshot("restarted");
        return { detail: `health ${v.health}/${v.maxHealth}, kills 0` };
      });
    } else {
      for (const name of [
        "player can move",
        "player can jump",
        "a survival wave starts",
        "an enemy dies",
        "the three guns are in hand",
        'gun "jaguar" fires and uses ammo',
        'gun "serpiente" fires and uses ammo',
        'gun "eclipse" fires and uses ammo',
        "dying and restarting works",
      ])
        report("SKIP", name, "the game did not start");
    }

    await runCheck("no console errors during the run", async () => {
      if (errors.length) throw new Error(`${errors.length} error(s), first: ${errors[0]}`);
      return {};
    });
  } finally {
    await browser.close().catch(() => {});
    await new Promise((r) => server.close(r));
  }
}

let crashed = false;
main().catch((err) => {
  crashed = true;
  report("FAIL", "playtest crashed", err?.message ?? String(err));
});

process.on("beforeExit", () => {
  console.log(`\n${passed} passed, ${failed} failed, ${skipped} skipped. Screenshots: ${path.relative(ROOT, SHOTS)}/`);
  process.exitCode = failed || crashed ? 1 : 0;
});
