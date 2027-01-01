// What you read while fighting. Reads useView and the event bus; never changes the game.
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { Vector3 } from "three";
import { useL10n } from "../../i18n";
import { useGame } from "../../state/useGame";
import { DebugOverlay } from "../../ui/DebugOverlay";
import { ARENAS } from "../arenas/data";
import { on } from "../core/events";
import { getPhase, useSession, useView } from "../core/session";
import { useSettings } from "../core/settings";
import { player } from "../player/player";
import { WEAPONS, weaponById } from "../weapons/registry";
import { edgeImage, Icon, isIcon, Num } from "./art";
import { Menus } from "./Menus";
import { canFinish, LOW_HEALTH, useHud, useTick } from "./state";
import { PICKUP_TEXT, TEXT } from "./text";
import "./hud.css";

/** Blocks [x, y, w, h] around the centre, one shape per weapon. */
const ring = [[-3, -9, 6, 2], [-3, 7, 6, 2], [-9, -3, 2, 6], [7, -3, 2, 6], [-7, -7, 3, 2], [4, -7, 3, 2], [-7, 5, 3, 2], [4, 5, 3, 2]];
const SIGHTS: Record<string, number[][]> = {
  jaguar: [[-13, -9, 2, 6], [-13, -9, 5, 2], [11, -9, 2, 6], [8, -9, 5, 2], [-13, 3, 2, 6], [-13, 7, 5, 2], [11, 3, 2, 6], [8, 7, 5, 2], [-1, -1, 2, 2]],
  serpiente: [[-1, -10, 2, 5], [-1, 5, 2, 5], [-10, -1, 5, 2], [5, -1, 5, 2], [-1, -1, 2, 2]],
  eclipse: [...ring, [-1, -1, 2, 2]],
};

function Crosshair() {
  const l = useL10n();
  const weapon = useView((s) => s.weapon);
  const empty = useView((s) => s.ammo[s.weapon] < (weaponById(s.weapon)?.ammo.perShot ?? 1));
  const sight = useRef<SVGSVGElement>(null);
  const hit = useRef<HTMLDivElement>(null);
  const kill = useRef<HTMLDivElement>(null);
  const prompt = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const play = (el: Element | null, frames: Keyframe[], duration: number) => {
      el?.getAnimations().forEach((a) => a.cancel());
      el?.animate(frames, { duration, easing: "steps(6)" });
    };
    const off = [
      on("weapon:fired", () => play(sight.current, [{ scale: 1.35 }, { scale: 1 }], 130)),
      on("hit:enemy", ({ killed }) => !killed && play(hit.current, [{ opacity: 1, scale: 1 }, { opacity: 1, scale: 0.9, offset: 0.5 }, { opacity: 0, scale: 0.8 }], 170)),
      on("enemy:died", ({ cause }) => {
        kill.current?.classList.toggle("finisher", cause === "finisher");
        play(kill.current, [{ opacity: 1, scale: 1.6 }, { opacity: 1, scale: 1, offset: 0.35 }, { opacity: 0, scale: 0.9 }], cause === "finisher" ? 620 : 420);
      }),
    ];
    return () => off.forEach((f) => f());
  }, []);
  useTick(() => void prompt.current?.classList.toggle("on", canFinish()));
  const blocks = SIGHTS[weapon] ?? SIGHTS.serpiente;
  return (
    <div className="fps-crosshair">
      <svg ref={sight} viewBox="-16 -16 32 32">
        {blocks.map(([x, y, w, h], i) => <rect key={i} x={x - 1} y={y - 1} width={w + 2} height={h + 2} fill="#100d14b0" />)}
        {blocks.map(([x, y, w, h], i) => <rect key={i} x={x} y={y} width={w} height={h} fill={empty ? "#ff5a36" : "#ffeccb"} />)}
      </svg>
      <div ref={hit} className="fps-hit" />
      <div ref={kill} className="fps-hit kill" />
      <div ref={prompt} className="fps-finish">
        <kbd>F</kbd> {l(TEXT.finish)}
      </div>
      {empty && weapon && <div className="fps-empty">{l(TEXT.noAmmo)}</div>}
    </div>
  );
}

interface Hurt {
  from: Vector3;
  el: HTMLDivElement | null;
  age: number;
}
const WEDGES = [0, 1, 2, 3];
const WEDGE_LIFE = 1.1;

/** Red edges, and up to four wedges that keep pointing at who did it while you turn. */
function Damage() {
  const edge = useRef<HTMLDivElement>(null);
  const wedges = useRef<(HTMLDivElement | null)[]>([]);
  const hurts = useRef<(Hurt | null)[]>(WEDGES.map(() => null));
  const last = useRef(performance.now());
  const low = useView((s) => s.health > 0 && s.health <= LOW_HEALTH);
  const image = useMemo(edgeImage, []);
  const bearing = (v: Vector3) => Math.atan2(-(v.x - player.pos.x), -(v.z - player.pos.z));

  useEffect(
    () =>
      on("player:hurt", ({ from, amount }) => {
        edge.current?.animate([{ opacity: Math.min(1, 0.45 + amount * 0.02) }, { opacity: 0 }], { duration: 480, easing: "steps(8)" });
        if (!from) return;
        const list = hurts.current;
        // The same attacker keeps its wedge; otherwise take a free one, or the oldest.
        const near = (h: Hurt | null) => !!h && Math.abs(Math.sin((bearing(h.from) - bearing(from)) / 2)) < 0.15;
        let i = list.findIndex(near);
        if (i < 0) i = list.indexOf(null);
        if (i < 0) i = list.reduce((a, h, j) => (h!.age > list[a]!.age ? j : a), 0);
        list[i] = { from: from.clone(), el: wedges.current[i], age: 0 };
      }),
    [],
  );
  useTick(() => {
    const now = performance.now();
    const dt = getPhase() === "playing" ? (now - last.current) / 1000 : 0;
    last.current = now;
    hurts.current.forEach((h, i) => {
      if (!h?.el) return;
      h.age += dt;
      h.el.style.rotate = `${player.yaw - bearing(h.from)}rad`;
      h.el.style.opacity = String(Math.max(0, Math.ceil((1 - h.age / WEDGE_LIFE) * 6) / 6));
      if (h.age >= WEDGE_LIFE) hurts.current[i] = null;
    });
  });
  return (
    <>
      <div ref={edge} className="fps-edge" style={{ backgroundImage: image }} />
      {low && <div className="fps-edge low" style={{ backgroundImage: image }} />}
      {WEDGES.map((i) => (
        <div key={i} ref={(el) => void (wedges.current[i] = el)} className="fps-from"><i /></div>
      ))}
    </>
  );
}

function Vitals() {
  const l = useL10n();
  const health = Math.ceil(useView((s) => s.health));
  const maxHealth = useView((s) => s.maxHealth);
  const armor = Math.ceil(useView((s) => s.armor));
  const maxArmor = useView((s) => s.maxArmor);
  const low = health <= LOW_HEALTH;
  const fill = (v: number, max: number) => ({ "--fill": `${Math.min(100, (v / max) * 100)}%` }) as CSSProperties;
  return (
    <div className="fps-box fps-vitals">
      <div className="fps-row armor" aria-label={l(TEXT.armor)}>
        <Icon name="shield" px={3} />
        <div className="fps-bar" style={fill(armor, maxArmor)} />
        <Num value={armor} px={3} />
      </div>
      <div className={`fps-row health ${low ? "low" : ""}`} aria-label={l(TEXT.health)}>
        <Icon name="heart" px={4} />
        <div className="fps-bar" style={fill(health, maxHealth)} />
        <Num value={health} px={5.5} />
      </div>
      {low && health > 0 && <p className="fps-low">{l(TEXT.lowHealth)}</p>}
    </div>
  );
}

function Arsenal() {
  const l = useL10n();
  const weapon = useView((s) => s.weapon);
  const owned = useView((s) => s.weapons);
  const ammo = useView((s) => s.ammo);
  const def = weaponById(weapon);
  if (!def) return null;
  const left = ammo[weapon] ?? 0;
  const state = left < def.ammo.perShot ? "out" : left <= def.ammo.max * 0.15 ? "low" : "";
  return (
    <div className="fps-right">
      <Tool />
      <div className="fps-box fps-arsenal">
        <div className={`fps-ammo ${state}`}>
          <div>
            <strong>{l(def.name)}</strong>
            {isIcon(weapon) && <Icon name={weapon} px={4} />}
          </div>
          <Num value={left} px={7} />
        </div>
        <ol>
          {[...WEAPONS].sort((a, b) => a.slot - b.slot).map((w) => (
            <li key={w.id} className={`${w.id === weapon ? "on" : ""} ${owned.includes(w.id) ? "" : "missing"}`}>
              <b>{w.slot}</b>
              {isIcon(w.id) && <Icon name={w.id} px={1.5} />}
              {owned.includes(w.id) ? <Num value={ammo[w.id] ?? 0} px={2} /> : <span>–</span>}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function Tool() {
  const tool = useHud((s) => s.tool);
  if (!tool) return null;
  const ready = tool.charges > 0;
  return (
    <div className={`fps-box fps-tool ${ready ? "ready" : ""}`}>
      <div className="fps-vessel" style={{ "--fill": `${(ready ? 1 : tool.progress) * 100}%` } as CSSProperties}>
        <Icon name="tool" px={5} />
      </div>
      <kbd>G</kbd>
      {tool.max > 1 && <div className="fps-pips">{Array.from({ length: tool.max }, (_, i) => <i key={i} className={i < tool.charges ? "on" : ""} />)}</div>}
    </div>
  );
}

/** During a fight: the waves and who is left. Between fights: where the next one is. */
function Arena() {
  const l = useL10n();
  const arena = useView((s) => s.arena);
  const cleared = useHud((s) => s.cleared);
  const arrow = useRef<HTMLElement>(null);
  const metres = useRef<HTMLSpanElement>(null);
  const next = ARENAS.find((a) => !cleared.includes(a.id));
  useTick(() => {
    if (arena || !next || !arrow.current || !metres.current) return;
    const [x0, , z0, x1, , z1] = next.trigger;
    // The nearest point of the arena, or its middle from inside.
    const x = Math.max(x0, Math.min(x1, player.pos.x)) - player.pos.x || (x0 + x1) / 2 - player.pos.x;
    const z = Math.max(z0, Math.min(z1, player.pos.z)) - player.pos.z || (z0 + z1) / 2 - player.pos.z;
    arrow.current.style.rotate = `${player.yaw - Math.atan2(-x, -z)}rad`;
    metres.current.textContent = `${Math.round(Math.hypot(x, z))} m`;
  });
  if (arena) {
    const def = ARENAS.find((a) => a.id === arena.id);
    return (
      <div className="fps-box fps-arena">
        <strong>{def && l(def.name)}</strong>
        <span className="fps-waves" role="img" aria-label={`${l(TEXT.wave)} ${arena.wave}/${arena.waves}`}>
          {Array.from({ length: arena.waves }, (_, i) => <i key={i} className={i + 1 < arena.wave ? "done" : i + 1 === arena.wave ? "on" : ""} />)}
        </span>
        <span className="fps-left">{l(TEXT.left)} <Num value={arena.remaining} px={2.5} /></span>
      </div>
    );
  }
  if (!next) return null;
  return (
    <div className="fps-box fps-arena">
      <i ref={arrow} className="fps-arrow" />
      <span>{l(TEXT.next)}</span>
      <strong>{l(next.name)}</strong>
      <span ref={metres} className="fps-metres" />
    </div>
  );
}

function Banner() {
  const l = useL10n();
  // `l` is a new function every render: a ref keeps the effect (and its timer) from restarting.
  const say = useRef(l);
  say.current = l;
  const [text, setText] = useState<{ big: string; small: string; key: number } | null>(null);
  useEffect(() => {
    let timer = 0;
    let key = 0;
    const show = (big: string, small = "") => {
      setText({ big, small, key: key++ });
      clearTimeout(timer);
      timer = window.setTimeout(() => setText(null), 2400);
    };
    const name = (id: string) => say.current(ARENAS.find((a) => a.id === id)?.name ?? { es: id, en: id });
    const off = [
      on("arena:locked", ({ arena }) => show(name(arena))),
      on("arena:wave", ({ wave, waves }) => {
        if (wave > 1) show(say.current(wave === waves ? TEXT.lastWave : TEXT.wave), `${wave}/${waves}`);
      }),
      on("arena:cleared", ({ arena }) => show(say.current(TEXT.cleared), name(arena))),
      useView.subscribe((v, old) => {
        if (getPhase() !== "playing" || !old.weapons.length || v.weapons.length <= old.weapons.length) return;
        const def = weaponById(v.weapons.find((w) => !old.weapons.includes(w))!);
        if (def) show(say.current(def.name), say.current(TEXT.newWeapon));
      }),
      on("session:reset", () => setText(null)),
    ];
    return () => {
      clearTimeout(timer);
      off.forEach((f) => f());
    };
  }, []);
  return text ? (
    <div key={text.key} className="fps-banner">
      <strong>{text.big}</strong>
      {text.small && <span>{text.small}</span>}
    </div>
  ) : null;
}

/** "+25 Vida" above the health, three at most. */
function Pickups() {
  const l = useL10n();
  const [list, setList] = useState<{ key: number; kind: string; amount: number }[]>([]);
  useEffect(() => {
    let key = 0;
    const timers = new Set<number>();
    const off = on("pickup:taken", ({ kind, amount }) => {
      if (!PICKUP_TEXT[kind]) return;
      const id = key++;
      setList((s) => [...s, { key: id, kind, amount: Math.ceil(amount) }].slice(-3));
      const t = window.setTimeout(() => {
        timers.delete(t);
        setList((s) => s.filter((p) => p.key !== id));
      }, 1600);
      timers.add(t);
    });
    return () => {
      off();
      timers.forEach(clearTimeout);
    };
  }, []);
  return (
    <ul className="fps-taken">
      {list.map((p) => (
        <li key={p.key} className={p.kind}>+{p.amount} {l(PICKUP_TEXT[p.kind])}</li>
      ))}
    </ul>
  );
}

export function Hud({ ready, progress }: { ready: boolean; progress: number }) {
  const phase = useSession((s) => s.phase);
  const showFps = useSettings((s) => s.showFps);
  const debug = useGame((s) => s.showDebug);
  return (
    <div className="fps-hud">
      {phase !== "title" && (
        <>
          <Damage />
          <div className={`fps-fight ${phase === "playing" ? "" : "away"}`}>
            <Vitals />
            <Pickups />
            <Arsenal />
            <Arena />
            <Banner />
            {phase === "playing" && <Crosshair />}
          </div>
        </>
      )}
      <Menus ready={ready} progress={progress} />
      {phase !== "title" && (
        <div className={`fps-debug ${showFps || debug ? "" : "off"}`}>
          <DebugOverlay />
        </div>
      )}
    </div>
  );
}
