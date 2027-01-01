// What you read while fighting. Reads useView and the event bus; never changes the game.
// React draws a piece only when its number changes. Everything that moves every frame (sway, shake, the sight,
// damage arcs, the boss bar, the arena pointer) is written straight to the element from one shared tick.
import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties } from "react";
import type { Vector3 } from "three";
import { useL10n, type L10n } from "../../i18n";
import { useGame } from "../../state/useGame";
import { DebugOverlay } from "../../ui/DebugOverlay";
import { ARENAS } from "../arenas/data";
import { on } from "../core/events";
import { useView } from "../core/session";
import { useSettings } from "../core/settings";
import { clock } from "../core/system";
import { player } from "../player/player";
import { WEAPONS } from "../weapons/registry";
import { BOSSES } from "./bosses";
import { GAME_TITLE } from "./brand";
import { Crosshair, pop } from "./Crosshair";
import { Fret, Icon, Numeral, Struck, WeaponMark, type IconName } from "./glyphs";
import { Menus } from "./Menus";
import "./mouse";
import { bossNow, fighting, lab, LOW_HEALTH, survived, timeParts, unit, useHud, useScreen, useTick } from "./state";
import { ARENA_NAMES, PICKUP_TEXT, TEXT } from "./text";
import { hudWeapon } from "./weapons";
import "./fonts/fonts.css";
import "./hud.css";
import "./menus.css";

const LAB = new URLSearchParams(location.search).has("hud");
const Lab = LAB ? lazy(() => import("./lab/Lab")) : null;

const cells = (v: number, max: number) => ({ "--v": Math.max(0, Math.min(1, v / max)).toFixed(3) }) as CSSProperties;
const arenaName = (id: string): L10n => ARENAS.find((a) => a.id === id)?.name ?? ARENA_NAMES[id] ?? { es: id, en: id };

/** A row of slanted cells. The pale layer behind lags, so a hit shows what it took. */
function Cells({ v, max, className = "" }: { v: number; max: number; className?: string }) {
  return (
    <div className={`fps-cells ${className}`} style={cells(v, max)}>
      <i className="ghost" />
      <i className="fill" />
    </div>
  );
}

function Vitals() {
  const l = useL10n();
  const health = Math.ceil(useView((s) => s.health));
  const maxHealth = useView((s) => s.maxHealth);
  const armor = Math.ceil(useView((s) => s.armor));
  const maxArmor = useView((s) => s.maxArmor);
  const low = health > 0 && health <= LOW_HEALTH;
  const num = useRef<HTMLElement>(null);
  const was = useRef(health);
  useEffect(() => {
    // Healing swells green. A hit splits the number like a struck screen.
    if (health > was.current) pop(num.current, [{ scale: 1.12, color: "#8dffd6" }, { scale: 1 }], 420);
    if (health < was.current) pop(num.current, [{ scale: 1.3, color: "#ff2038", textShadow: "-0.09em 0 #ff2038, 0.09em 0 #2fe0ff", translate: "-0.04em 0.03em" }, { scale: 0.96, color: "#fff", textShadow: "0.05em 0 #ff2038, -0.05em 0 #2fe0ff", translate: "0.03em 0", offset: 0.35 }, { scale: 1 }], 340);
    was.current = health;
  }, [health]);
  return (
    <div className={`fps-vitals ${low ? "low" : ""}`}>
      <Icon name="health" className="heart" />
      <b ref={num} className="fps-big" aria-label={l(TEXT.health)}>{health}</b>
      <div className="col">
        <div className={`armor ${armor ? "" : "none"}`} aria-label={l(TEXT.armor)}>
          <Icon name="armor" />
          <Cells v={armor} max={maxArmor} />
          <b>{armor}</b>
        </div>
        <Cells v={health} max={maxHealth} className="health" />
        <p className="fps-warn">{l(TEXT.lowHealth)}</p>
      </div>
    </div>
  );
}

function Tool() {
  const l = useL10n();
  const tool = useHud((s) => s.tool);
  const box = useRef<HTMLDivElement>(null);
  const charges = tool?.charges ?? 0;
  const was = useRef(charges);
  useEffect(() => {
    if (charges > was.current) pop(box.current, [{ scale: 1.25, filter: "brightness(2.2)" }, { scale: 1, filter: "brightness(1)" }], 520);
    was.current = charges;
  }, [charges]);
  if (!tool) return null;
  const ready = charges > 0;
  return (
    <div ref={box} className={`fps-tool ${ready ? "ready" : ""}`} style={{ "--fill": `${Math.round((ready ? 1 : tool.progress) * 100)}%` } as CSSProperties} aria-label={l(TEXT.tool)}>
      <div className="gem"><Icon name="tool" /></div>
      <div className="tag">
        <kbd>G</kbd>
        {tool.max > 1 && <span className="pips">{Array.from({ length: tool.max }, (_, i) => <i key={i} className={i < charges ? "on" : ""} />)}</span>}
        <em>{ready ? l(TEXT.ready) : `${Math.round(tool.progress * 100)}%`}</em>
      </div>
    </div>
  );
}

function Ammo() {
  const l = useL10n();
  const weapon = useView((s) => s.weapon);
  const left = useView((s) => s.ammo[s.weapon] ?? 0);
  const def = hudWeapon(weapon);
  const num = useRef<HTMLElement>(null);
  const was = useRef(left);
  useEffect(() => {
    if (left > was.current) pop(num.current, [{ scale: 1.16, color: "#ffc46b" }, { scale: 1 }], 380);
    was.current = left;
  }, [left]);
  if (!def) return null;
  const state = left < def.perShot ? "out" : left <= def.max * 0.2 ? "low" : "";
  return (
    <div className={`fps-ammo ${state}`}>
      <div className="col">
        <div className="name">
          <WeaponMark sight={def.sight} />
          <span>{l(def.name)}</span>
        </div>
        <Cells v={left} max={def.max} />
      </div>
      <b ref={num} className="fps-big" aria-label={l(TEXT.ammo)}>{left}</b>
    </div>
  );
}

/** The three weapons down the right edge, for a moment after switching or finding one. */
function Switcher() {
  const l = useL10n();
  const weapon = useView((s) => s.weapon);
  const owned = useView((s) => s.weapons);
  const ammo = useView((s) => s.ammo);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    let timer = 0;
    const show = () => {
      setShown(true);
      clearTimeout(timer);
      if (!lab.hold) timer = window.setTimeout(() => setShown(false), 1700);
    };
    const off = [on("weapon:switched", show), on("session:reset", () => setShown(false))];
    return () => {
      clearTimeout(timer);
      off.forEach((f) => f());
    };
  }, []);
  const list = [...new Set([...WEAPONS.map((w) => w.id), ...owned])].map(hudWeapon).filter((w) => !!w).sort((a, b) => a.slot - b.slot);
  if (list.length < 2) return null;
  return (
    <ol className={`fps-switch ${shown ? "on" : ""}`}>
      {list.map((w) => {
        const has = owned.includes(w.id);
        const n = ammo[w.id] ?? 0;
        return (
          <li key={w.id} className={`${w.id === weapon ? "on" : ""} ${has ? "" : "missing"} ${has && n < w.perShot ? "out" : ""}`}>
            <i className="slot">{w.slot}</i>
            <WeaponMark sight={w.sight} />
            <span className="nm">{l(w.name)}</span>
            <b>{has ? n : "—"}</b>
          </li>
        );
      })}
    </ol>
  );
}

/** During a fight: the wave and who is left. Between fights: where the next one is. */
function Tracker() {
  const l = useL10n();
  const arena = useView((s) => s.arena);
  const cleared = useHud((s) => s.cleared);
  const arrow = useRef<HTMLElement>(null);
  const metres = useRef<HTMLElement>(null);
  const survival = useHud((s) => !!s.survival);
  const next = ARENAS.find((a) => !cleared.includes(a.id));
  const shown = useRef("");
  useTick(() => {
    if (arena || !next || !arrow.current || !metres.current) return;
    const [x0, , z0, x1, , z1] = next.trigger;
    // The nearest point of the arena, or its middle from inside.
    const x = Math.max(x0, Math.min(x1, player.pos.x)) - player.pos.x || (x0 + x1) / 2 - player.pos.x;
    const z = Math.max(z0, Math.min(z1, player.pos.z)) - player.pos.z || (z0 + z1) / 2 - player.pos.z;
    arrow.current.style.rotate = `${(player.yaw - Math.atan2(-x, -z)).toFixed(3)}rad`;
    const text = `${Math.round(Math.hypot(x, z))} m`;
    if (text !== shown.current) metres.current.textContent = shown.current = text;
  });
  if (survival) return <Survival />;
  if (arena) {
    return (
      <div className="fps-tracker fight">
        <span className="wave">
          <Numeral n={arena.wave} />
          <em>{l(TEXT.wave)}</em>
          <b>{arena.wave}</b><small>/{arena.waves}</small>
        </span>
        <span className="name">{l(arenaName(arena.id))}</span>
        <span className="left"><em>{l(TEXT.left)}</em><b>{arena.remaining}</b></span>
        <i className="prog" style={{ "--v": (arena.waves ? (arena.wave - 1) / arena.waves : 0).toFixed(3) } as CSSProperties} />
      </div>
    );
  }
  if (!next) return null;
  return (
    <div className="fps-tracker">
      <i ref={arrow} className="arrow"><Icon name="arrow" /></i>
      <span className="wave"><em>{l(TEXT.next)}</em></span>
      <span className="name">{l(next.name)}</span>
      <span className="left"><b ref={metres} /></span>
    </div>
  );
}

/** Survival: the time you have lasted is the number that matters. Wave on one side, kills on the other. */
function Survival() {
  const l = useL10n();
  const wave = useHud((s) => s.survival?.wave ?? 0);
  const best = useHud((s) => s.best);
  const kills = useView((s) => s.kills);
  const main = useRef<HTMLElement>(null);
  const tenth = useRef<HTMLElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const shown = useRef({ main: "", tenth: "", ahead: false });
  const killNum = useRef<HTMLElement>(null);
  const was = useRef(kills);
  useEffect(() => {
    if (kills > was.current) pop(killNum.current, [{ scale: 1.5, color: "#ff2a3c" }, { scale: 1 }], 260);
    was.current = kills;
  }, [kills]);
  useTick(() => {
    const t = survived();
    const [m, d] = timeParts(t);
    const s = shown.current;
    if (m !== s.main && main.current) main.current.textContent = s.main = m;
    if (d !== s.tenth && tenth.current) tenth.current.textContent = s.tenth = d;
    const ahead = best > 0 && t > best;
    if (ahead !== s.ahead) box.current?.classList.toggle("ahead", (s.ahead = ahead));
  });
  const [bm, bd] = timeParts(best);
  return (
    <div ref={box} className="fps-survival">
      <span className="side wave"><em>{l(TEXT.wave)}</em><Numeral n={wave} /><b>{wave}</b></span>
      <span className="clock">
        <b><span ref={main} /><small>.<span ref={tenth} /></small></b>
        <i>{best > 0 ? <>{l(TEXT.best)} {bm}.{bd}</> : l(TEXT.time)}<u>{l(TEXT.newBest)}</u></i>
      </span>
      <span className="side kills"><b ref={killNum}>{kills}</b><em>{l(TEXT.kills)}</em></span>
    </div>
  );
}

/**
 * Leads to the objective: a marker pinned to the place in the world while it is in view, and sliding along the edge
 * of the screen, pointing, when it is not. Distance always; height when the climb is worth knowing about.
 */
function Goal() {
  const l = useL10n();
  const goal = useHud((s) => s.survival?.objective ?? null);
  const box = useRef<HTMLDivElement>(null);
  const dist = useRef<HTMLElement>(null);
  const rise = useRef<HTMLElement>(null);
  const shown = useRef({ dist: "", rise: "", off: false, up: 0 });
  const say = useRef(l);
  say.current = l;
  useTick(() => {
    const el = box.current;
    if (!goal || !el) return;
    const dx = goal.pos.x - player.eye.x;
    const dy = goal.pos.y - player.eye.y;
    const dz = goal.pos.z - player.eye.z;
    const sy = Math.sin(player.yaw);
    const cy = Math.cos(player.yaw);
    const sp = Math.sin(player.pitch);
    const cp = Math.cos(player.pitch);
    const side = dx * cy - dz * sy;
    const ahead = -dx * sy - dz * cy;
    const depth = ahead * cp + dy * sp;
    const up = dy * cp - ahead * sp;
    const w = innerWidth;
    const ht = innerHeight;
    const u = Math.min(w / 1280, ht / 720);
    const f = 1 / Math.tan((useSettings.getState().fov * Math.PI) / 360);
    let x = 0;
    let y = 0;
    const mx = w / 2 - 70 * u;
    const my = ht / 2 - 96 * u;
    let off = depth < 0.5;
    if (!off) {
      x = ((side / depth) * f * ht) / 2;
      y = ((-up / depth) * f * ht) / 2;
      off = Math.abs(x) > mx || Math.abs(y) > my;
    }
    let turn = 0;
    if (off) {
      // Behind or out of view: slide along the edge, on the side to turn to.
      let vx = side;
      let vy = -up;
      if (depth < 0.5 && Math.abs(vx) < 1e-3 && Math.abs(vy) < 1e-3) vx = 1;
      const k = Math.min(mx / Math.max(1e-3, Math.abs(vx)), my / Math.max(1e-3, Math.abs(vy)));
      x = vx * k;
      y = vy * k;
      turn = Math.atan2(vx, -vy);
    }
    el.style.transform = `translate3d(${(w / 2 + x).toFixed(1)}px,${(ht / 2 + y).toFixed(1)}px,0)`;
    const s = shown.current;
    if (off !== s.off) el.classList.toggle("off", (s.off = off));
    if (off) el.style.setProperty("--turn", `${turn.toFixed(2)}rad`);
    // Near the sight it steps back, so it never hides what you are shooting at.
    el.style.opacity = !off && Math.hypot(x, y) < 90 * u ? "0.45" : "1";
    const metres = `${Math.round(Math.hypot(dx, dy, dz))} m`;
    if (metres !== s.dist && dist.current) dist.current.textContent = s.dist = metres;
    const climb = Math.abs(dy) > 2.5 ? Math.round(dy) : 0;
    if (climb !== s.up && rise.current) {
      s.up = climb;
      rise.current.textContent = climb ? `${Math.abs(climb)} m ${say.current(climb > 0 ? TEXT.above : TEXT.below)}` : "";
      rise.current.className = climb > 0 ? "up" : climb < 0 ? "down" : "";
    }
  });
  if (!goal) return null;
  return (
    <div ref={box} className="fps-goal">
      <i className="pin" />
      <i className="way" />
      <p>
        <span>{l(goal.label)}</span>
        <b ref={dist} />
        <em ref={rise} />
      </p>
    </div>
  );
}

/** Power-ups in effect, each draining its own blade. */
function Powers() {
  const l = useL10n();
  const list = useHud((s) => s.survival?.powerups);
  const rows = useRef<(HTMLLIElement | null)[]>([]);
  useTick(() => {
    list?.forEach((p, i) => {
      const el = rows.current[i];
      if (!el) return;
      const left = Math.max(0, p.until - (lab.time ?? clock.time));
      el.style.setProperty("--v", Math.min(1, left / p.duration).toFixed(3));
      const text = left.toFixed(left < 10 ? 1 : 0);
      const num = el.lastElementChild!;
      if (num.textContent !== text) num.textContent = text;
      el.classList.toggle("ending", left < 3);
    });
  });
  if (!list?.length) return null;
  return (
    <ul className="fps-powers">
      {list.map((p, i) => (
        <li key={p.id} ref={(el) => void (rows.current[i] = el)} className={p.id}>
          <Icon name="tool" />
          <span>{l(p.name)}</span>
          <b />
        </li>
      ))}
    </ul>
  );
}

function Boss() {
  const l = useL10n();
  const [kind, setKind] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const live = useRef({ kind: "", v: -1 });
  useTick(() => {
    const b = bossNow();
    const s = live.current;
    const k = b?.kind ?? "";
    if (k !== s.kind) {
      s.kind = k;
      s.v = -1;
      setKind(k);
    }
    if (!b || !box.current) return;
    const v = Math.round((b.health / b.max) * 500) / 500;
    if (v === s.v) return;
    // The bar jolts when it loses health.
    if (s.v >= 0 && v < s.v && !useSettings.getState().reducedMotion) pop(box.current.firstElementChild, [{ translate: "0 2px", filter: "brightness(1.8)" }, { translate: "0 0", filter: "brightness(1)" }], 160);
    s.v = v;
    box.current.style.setProperty("--v", String(v));
  });
  if (!kind) return null;
  return (
    <div ref={box} className="fps-boss">
      <div className="bar">
        <i className="ghost" />
        <i className="fill" />
        <i className="marks" />
      </div>
      <p>
        <Fret />
        <span>{l(BOSSES[kind] ?? { es: kind, en: kind })}</span>
        <Fret className="flip" />
      </p>
    </div>
  );
}

type Tone = "lock" | "wave" | "last" | "clear" | "weapon";
function Banner() {
  const l = useL10n();
  // `l` is a new function every render: a ref keeps the effect (and its timers) from restarting.
  const say = useRef(l);
  say.current = l;
  const [text, setText] = useState<{ big: string; small: string; tone: Tone; key: number; out: boolean } | null>(null);
  useEffect(() => {
    let timers: number[] = [];
    let key = 0;
    const clear = () => timers.forEach(clearTimeout);
    const show = (tone: Tone, big: string, small = "") => {
      setText({ big, small, tone, key: key++, out: false });
      clear();
      if (lab.hold) return;
      timers = [window.setTimeout(() => setText((t) => t && { ...t, out: true }), 2300), window.setTimeout(() => setText(null), 2700)];
    };
    const name = (id: string) => say.current(arenaName(id));
    const off = [
      on("arena:locked", ({ arena }) => show("lock", name(arena), say.current(TEXT.sealed))),
      on("arena:wave", ({ wave, waves }) => {
        if (wave > 1) show(wave === waves ? "last" : "wave", say.current(wave === waves ? TEXT.lastWave : TEXT.wave) + (wave === waves ? "" : ` ${wave}`), wave === waves ? `${wave} / ${waves}` : say.current(TEXT.incoming));
      }),
      on("arena:cleared", ({ arena }) => show("clear", say.current(TEXT.cleared), name(arena))),
      useView.subscribe((v, old) => {
        if (!fighting() || !old.weapons.length || v.weapons.length <= old.weapons.length) return;
        const def = hudWeapon(v.weapons.find((w) => !old.weapons.includes(w))!);
        if (def) show("weapon", say.current(def.name), say.current(TEXT.newWeapon));
      }),
      on("session:reset", () => setText(null)),
    ];
    return () => {
      clear();
      off.forEach((f) => f());
    };
  }, []);
  return text ? (
    <div key={text.key} className={`fps-banner ${text.tone} ${text.out ? "out" : ""}`} role="status">
      <i className="rule" />
      <Struck text={text.big} />
      {text.small && <span className="sub"><Fret />{text.small}<Fret className="flip" /></span>}
    </div>
  ) : null;
}

/** "+25 Vida" above the health, three at most, and a glow of the same colour along the bottom. */
function Pickups() {
  const l = useL10n();
  const [list, setList] = useState<{ key: number; kind: string; amount: number }[]>([]);
  const glow = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let key = 0;
    const timers = new Set<number>();
    const off = on("pickup:taken", ({ kind, amount }) => {
      if (!PICKUP_TEXT[kind]) return;
      const id = key++;
      setList((s) => [...s, { key: id, kind, amount: Math.ceil(amount) }].slice(-3));
      if (glow.current) {
        glow.current.dataset.kind = kind;
        pop(glow.current, [{ opacity: 0.9 }, { opacity: 0 }], 520, "ease-out");
      }
      if (lab.hold) return;
      const t = window.setTimeout(() => {
        timers.delete(t);
        setList((s) => s.filter((p) => p.key !== id));
      }, 1900);
      timers.add(t);
    });
    const reset = on("session:reset", () => setList([]));
    return () => {
      off();
      reset();
      timers.forEach(clearTimeout);
    };
  }, []);
  return (
    <>
      <div ref={glow} className="fps-glow" />
      <ul className="fps-taken">
        {list.map((p) => (
          <li key={p.key} className={p.kind}>
            <Icon name={(p.kind in { health: 1, armor: 1, ammo: 1 } ? p.kind : "ammo") as IconName} />
            {/* Ammo arrives as a share of every pool: it has no single number worth showing. */}
            <b>{p.kind === "ammo" && p.amount <= 1 ? "+" : `+${p.amount}`}</b>
            <span>{l(PICKUP_TEXT[p.kind])}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

interface Hurt {
  from: Vector3;
  el: HTMLDivElement | null;
  age: number;
}
const WEDGES = [0, 1, 2, 3];
const WEDGE_LIFE = 1.25;
const bearing = (v: Vector3) => Math.atan2(-(v.x - player.pos.x), -(v.z - player.pos.z));

/** A red flash at the edges, and up to four arcs that keep pointing at who did it while you turn. */
function Damage() {
  const edge = useRef<HTMLDivElement>(null);
  const wedges = useRef<(HTMLDivElement | null)[]>([]);
  const hurts = useRef<(Hurt | null)[]>(WEDGES.map(() => null));
  const low = useView((s) => s.health > 0 && s.health <= LOW_HEALTH);

  const sides = useRef<(HTMLDivElement | null)[]>([]);
  useEffect(
    () =>
      on("player:hurt", ({ from, amount }) => {
        pop(edge.current, [{ opacity: Math.min(1, 0.5 + amount * 0.02) }, { opacity: 0 }], 520, "ease-out");
        if (!from) return;
        // The side of the glass the blow came through tears open for a moment.
        const a = Math.atan2(Math.sin(player.yaw - bearing(from)), Math.cos(player.yaw - bearing(from)));
        const side = Math.abs(a) < 0.79 ? 0 : Math.abs(a) > 2.36 ? 2 : a > 0 ? 1 : 3;
        pop(sides.current[side], [{ opacity: Math.min(1, 0.55 + amount * 0.025), scale: 1.08 }, { opacity: 0, scale: 1 }], 480, "ease-out");
        const list = hurts.current;
        // The same attacker keeps its arc; otherwise take a free one, or the oldest.
        const near = (h: Hurt | null) => !!h && Math.abs(Math.sin((bearing(h.from) - bearing(from)) / 2)) < 0.15;
        let i = list.findIndex(near);
        if (i < 0) i = list.indexOf(null);
        if (i < 0) i = list.reduce((a, h, j) => (h!.age > list[a]!.age ? j : a), 0);
        list[i] = { from: from.clone(), el: wedges.current[i], age: 0 };
      }),
    [],
  );
  useTick((dt) => {
    const run = fighting() && !lab.hold ? dt : 0;
    hurts.current.forEach((h, i) => {
      if (!h?.el) return;
      h.age += run;
      const left = 1 - h.age / WEDGE_LIFE;
      h.el.style.rotate = `${(player.yaw - bearing(h.from)).toFixed(3)}rad`;
      h.el.style.opacity = Math.max(0, Math.min(1, left * 2.2)).toFixed(2);
      if (left <= 0) hurts.current[i] = null;
    });
  });
  return (
    <>
      <div ref={edge} className="fps-edge" />
      {low && <div className="fps-edge low" />}
      {low && <div className="fps-cracks" />}
      {["t", "r", "b", "l"].map((s, i) => <div key={s} ref={(el) => void (sides.current[i] = el)} className={`fps-torn ${s}`} />)}
      {WEDGES.map((i) => (
        <div key={i} ref={(el) => void (wedges.current[i] = el)} className="fps-from">
          <svg viewBox="-110 -200 220 80">
            <path className="haze" d="M-92 -152A178 178 0 0 1 92 -152L74 -122A144 144 0 0 0 -74 -122z" />
            <path className="core" d="M-66 -158A172 172 0 0 1 66 -158L60 -148A160 160 0 0 0 -60 -148z" />
            <path className="tip" d="M0 -186 12 -170H-12z" />
          </svg>
        </div>
      ))}
    </>
  );
}

/**
 * The corners of the HUD drift against the way you turn and move, dip when you land and rattle when you are hit:
 * a visor on a head, not a sticker on the glass. The sight never moves.
 */
function useSway() {
  const left = useRef<HTMLDivElement>(null);
  const right = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const s = useRef({ x: 0, y: 0, roll: 0, shake: 0, dip: 0, yaw: player.yaw, pitch: player.pitch, u: unit(), still: true });
  useEffect(() => {
    const size = () => void (s.current.u = unit());
    addEventListener("resize", size);
    const off = [
      on("player:hurt", ({ amount }) => void (s.current.shake = Math.min(1, s.current.shake + 0.35 + amount / 40))),
      on("player:land", ({ speed }) => void (s.current.dip = Math.min(1, speed / 18))),
      on("weapon:fired", ({ weapon }) => void (s.current.dip = Math.max(s.current.dip, (hudWeapon(weapon)?.kick ?? 0.3) * 0.28))),
    ];
    return () => {
      removeEventListener("resize", size);
      off.forEach((f) => f());
    };
  }, []);
  useTick((dt) => {
    const v = s.current;
    if (useSettings.getState().reducedMotion || !fighting()) {
      if (!v.still) for (const el of [left, right, top]) if (el.current) el.current.style.transform = "";
      v.still = true;
      v.yaw = player.yaw;
      v.pitch = player.pitch;
      return;
    }
    const turn = Math.atan2(Math.sin(player.yaw - v.yaw), Math.cos(player.yaw - v.yaw)) / Math.max(dt, 1e-3);
    const nod = (player.pitch - v.pitch) / Math.max(dt, 1e-3);
    v.yaw = player.yaw;
    v.pitch = player.pitch;
    // Sideways speed, in the player's own frame.
    const side = player.vel.x * Math.cos(player.yaw) - player.vel.z * Math.sin(player.yaw);
    const clamp = (n: number, m: number) => Math.max(-m, Math.min(m, n));
    const tx = clamp(turn * 2.6, 13) - clamp(side * 0.5, 6);
    const ty = clamp(nod * 2.6, 9) + clamp(-player.vel.y * 0.45, 8) + v.dip * 9;
    const k = 1 - Math.exp(-11 * dt);
    v.x += (tx - v.x) * k;
    v.y += (ty - v.y) * k;
    v.roll += (clamp(side * 0.06, 0.7) - v.roll) * k;
    v.dip *= Math.exp(-9 * dt);
    v.shake *= Math.exp(-7 * dt);
    const jx = (Math.random() - 0.5) * v.shake * 12;
    const jy = (Math.random() - 0.5) * v.shake * 12;
    const moving = Math.abs(v.x) + Math.abs(v.y) + Math.abs(v.roll) + v.shake > 0.02;
    if (!moving && v.still) return;
    v.still = !moving;
    const u = v.u;
    const at = (gx: number, gy: number, roll: number) => (moving ? `translate3d(${((v.x * gx + jx) * u).toFixed(2)}px,${((v.y * gy + jy) * u).toFixed(2)}px,0) rotate(${roll.toFixed(3)}deg)` : "");
    if (left.current) left.current.style.transform = at(1, 1, v.roll);
    if (right.current) right.current.style.transform = at(1, 1, v.roll);
    if (top.current) top.current.style.transform = at(0.5, 0.4, 0);
  });
  return { left, right, top };
}

function Fight({ live }: { live: boolean }) {
  const sway = useSway();
  return (
    <div className={`fps-fight ${live ? "" : "away"}`}>
      <Pickups />
      <Goal />
      <Powers />
      <div ref={sway.top} className="fps-top">
        <Tracker />
        <Boss />
        <Banner />
      </div>
      <div ref={sway.left} className="fps-corner left">
        <div className="tilt">
          <Vitals />
          <Tool />
        </div>
      </div>
      <div ref={sway.right} className="fps-corner right">
        <div className="tilt">
          <Ammo />
        </div>
        <Switcher />
      </div>
      {live && <Crosshair />}
    </div>
  );
}

export function Hud({ ready, progress }: { ready: boolean; progress: number }) {
  const screen = useScreen();
  const showFps = useSettings((s) => s.showFps);
  const calm = useSettings((s) => s.reducedMotion);
  const debug = useGame((s) => s.showDebug);
  const live = screen === "playing" || screen === "hud";
  const flash = useRef<HTMLDivElement>(null);
  const was = useRef(screen);
  useEffect(() => {
    // Stepping into the fight burns the menu away.
    if (screen === "playing" && was.current !== "playing" && !calm) pop(flash.current, [{ opacity: was.current === "paused" ? 0.3 : 1 }, { opacity: 0 }], 420, "ease-out");
    was.current = screen;
  }, [screen, calm]);
  useEffect(() => void (document.title = GAME_TITLE.replace(/\S+/g, (w) => w[0] + w.slice(1).toLowerCase())), []);
  return (
    <div className={`fps-hud ${calm ? "calm" : ""}`}>
      {screen !== "title" && (
        <>
          <Damage />
          <Fight live={live} />
        </>
      )}
      {!live && <Menus screen={screen} ready={ready} progress={progress} />}
      {screen !== "title" && (
        <div className={`fps-debug ${showFps || debug ? "" : "off"}`}>
          <DebugOverlay />
        </div>
      )}
      <div ref={flash} className="fps-flash" />
      {Lab && (
        <Suspense fallback={null}>
          <Lab />
        </Suspense>
      )}
    </div>
  );
}
