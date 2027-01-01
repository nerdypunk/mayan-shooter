// The HUD lab: every state of the interface without playing. Open the game with ?hud in the address.
//   ?hud                      the panel, over the title screen
//   ?hud=fight,hurt,boss      start with those scenes applied, in order
//   &bg=target|dark|fire      draw over the approved concept image, black, or flat firelight instead of the game
//   &hold                     banners, toasts and marks stay up instead of fading (for still pictures)
//   &lang=es|en  &bare        pick the language; start with the panel folded away (Shift+H opens it)
// Nothing here ships to players: this file is only downloaded when ?hud is there.
import { useEffect, useState } from "react";
import { Vector3 } from "three";
import { emit, on } from "../../core/events";
import { setView, useView } from "../../core/session";
import { setSettings, useSettings } from "../../core/settings";
import { player } from "../../player/player";
import { useGame } from "../../../state/useGame";
import { lab, useHud, type Screen } from "../state";
import target from "./target.jpg";
import "./lab.css";

const params = new URLSearchParams(location.search);
lab.hold = params.has("hold");
const asLang = params.get("lang");
if (asLang === "es" || asLang === "en") useGame.getState().setLang(asLang);

/** A point `metres` away at `deg` clockwise from where the player looks. */
const around = (deg: number, metres = 8) => {
  const a = player.yaw - (deg * Math.PI) / 180;
  return new Vector3(player.pos.x - Math.sin(a) * metres, player.pos.y, player.pos.z - Math.cos(a) * metres);
};
const goalAt = (deg: number, metres: number, up: number) => {
  const p = around(deg, metres);
  return { x: p.x, y: player.eye.y + up, z: p.z };
};
const P = new Vector3();
const N = new Vector3(0, 1, 0);
const screen = (s: Screen | null) => useHud.setState({ screen: s });
const view = () => useView.getState();

function fight() {
  screen("hud");
  lab.finish = false;
  lab.boss = null;
  // Empty first, so the HUD doesn't take the three weapons for a new find.
  setView({ weapons: [] });
  setView({ health: 100, maxHealth: 100, armor: 50, maxArmor: 100, weapon: "jaguar", weapons: ["jaguar", "serpiente", "eclipse"], ammo: { jaguar: 24, serpiente: 212, eclipse: 6 }, kills: 37, arena: { id: "great-plaza", wave: 3, waves: 6, remaining: 12 } });
  useHud.setState({ tool: { charges: 0, max: 2, progress: 0.62 }, finishers: 9, cleared: ["great-plaza"], hurt: 214 });
}
const hurt = (amount: number, deg: number) => {
  const v = view();
  const soaked = Math.min(v.armor, amount);
  setView({ armor: v.armor - soaked, health: Math.max(1, v.health - (amount - soaked)) });
  emit("player:hurt", { amount, from: around(deg) });
};
const weapon = (id: string) => {
  setView({ weapon: id });
  emit("weapon:switched", { weapon: id });
};
const hit = (killed: boolean) => emit("hit:enemy", { enemy: 1, kind: "ascua", point: P, normal: N, damage: 20, killed });

type Action = () => void;
const GROUPS: [string, Record<string, Action>][] = [
  ["Pantallas", {
    title: () => screen("title"),
    paused: () => (useHud.setState({ mouseRefused: false }), screen("paused")),
    mouse: () => (screen("paused"), useHud.setState({ mouseRefused: true })),
    dead: () => screen("dead"),
    won: () => screen("won"),
    fight,
    "en vivo": () => screen(null),
  }],
  ["Vida", {
    hurt: () => hurt(18, 70),
    "hurt-left": () => hurt(12, -80),
    "hurt-back": () => hurt(25, 175),
    low: () => (setView({ health: 19, armor: 0 }), hurt(6, 30)),
    heal: () => (setView({ health: Math.min(100, view().health + 25) }), emit("pickup:taken", { kind: "health", amount: 25, pos: P })),
    armor: () => (setView({ armor: Math.min(100, view().armor + 25) }), emit("pickup:taken", { kind: "armor", amount: 25, pos: P })),
    ammo: () => (setView({ ammo: { ...view().ammo, [view().weapon]: (view().ammo[view().weapon] ?? 0) + 8 } }), emit("pickup:taken", { kind: "ammo", amount: 0.25, pos: P })),
    pickups: () => (["health", "armor", "ammo"] as const).forEach((kind) => emit("pickup:taken", { kind, amount: kind === "ammo" ? 0.25 : 25, pos: P })),
  }],
  ["Armas", {
    jaguar: () => weapon("jaguar"),
    serpiente: () => weapon("serpiente"),
    eclipse: () => weapon("eclipse"),
    fire: () => (setView({ ammo: { ...view().ammo, [view().weapon]: Math.max(0, (view().ammo[view().weapon] ?? 0) - 1) } }), emit("weapon:fired", { weapon: view().weapon, origin: P, dir: N })),
    burst: () => { for (let i = 0; i < 14; i++) setTimeout(GROUPS[2][1].fire, i * 70); },
    "low-ammo": () => setView({ ammo: { ...view().ammo, [view().weapon]: 3 } }),
    empty: () => setView({ ammo: { ...view().ammo, [view().weapon]: 0 } }),
    "new-weapon": () => (setView({ weapons: ["jaguar"], weapon: "jaguar" }), setTimeout(() => setView({ weapons: ["jaguar", "serpiente"] }), 50)),
  }],
  ["Combate", {
    hit: () => hit(false),
    weak: () => (hit(false), emit("enemy:weakspot", { enemy: 1, kind: "ascua", point: P })),
    kill: () => (hit(true), emit("enemy:died", { enemy: 1, kind: "ascua", pos: P, cause: "shot" }), setView({ kills: view().kills + 1 })),
    "finish-prompt": () => void (lab.finish = !lab.finish),
    finisher: () => ((lab.finish = false), emit("enemy:died", { enemy: 1, kind: "ascua", pos: P, cause: "finisher" })),
    "tool-charging": () => emit("tool:charge", { charges: 0, max: 2, progress: 0.35 }),
    "tool-ready": () => emit("tool:charge", { charges: 2, max: 2, progress: 0 }),
  }],
  ["Survival", {
    survival: () => {
      fight();
      setView({ arena: null, kills: 214 });
      lab.time = 277.4;
      emit("survival:state", {
        wave: 9,
        objective: { pos: goalAt(-28, 46, 14), label: { es: "Munición en la Acrópolis", en: "Ammo on the Acropolis" }, kind: "ammo" },
        powerups: [
          { id: "fury", name: { es: "Furia", en: "Fury" }, until: 277.4 + 11.2, duration: 15 },
          { id: "haste", name: { es: "Prisa", en: "Haste" }, until: 277.4 + 2.1, duration: 10 },
        ],
      });
    },
    "goal-behind": () => emit("survival:state", { ...useHud.getState().survival!, objective: { pos: goalAt(150, 60, -6), label: { es: "Rosalila", en: "Rosalila" } } }),
    "goal-near": () => emit("survival:state", { ...useHud.getState().survival!, objective: { pos: goalAt(8, 12, 1), label: { es: "Armadura", en: "Armor" } } }),
    "record-run": () => useHud.setState({ best: 251.3, record: true }),
    "best-was": () => useHud.setState({ best: 372.8, record: false }),
    "arena-mode": () => (useHud.setState({ survival: null }), void (lab.time = null)),
  }],
  ["Arena", {
    lock: () => (setView({ arena: { id: "great-plaza", wave: 1, waves: 6, remaining: 8 } }), emit("arena:locked", { arena: "great-plaza" })),
    wave: () => (setView({ arena: { id: "great-plaza", wave: 4, waves: 6, remaining: 14 } }), emit("arena:wave", { arena: "great-plaza", wave: 4, waves: 6 })),
    "wave-17": () => (setView({ arena: { id: "acropolis", wave: 17, waves: 24, remaining: 38 } }), emit("arena:wave", { arena: "acropolis", wave: 17, waves: 24 })),
    last: () => (setView({ arena: { id: "great-plaza", wave: 6, waves: 6, remaining: 22 } }), emit("arena:wave", { arena: "great-plaza", wave: 6, waves: 6 })),
    cleared: () => (setView({ arena: null }), emit("arena:cleared", { arena: "great-plaza" })),
    between: () => (setView({ arena: null }), useHud.setState({ cleared: [] })),
    boss: () => (setView({ arena: { id: "acropolis", wave: 12, waves: 12, remaining: 1 } }), void (lab.boss = { kind: "coloso", health: 6400, max: 10000 })),
    "boss-hit": () => void (lab.boss && (lab.boss.health = Math.max(0, lab.boss.health - 900))),
    "boss-gone": () => void (lab.boss = null),
  }],
];
const ACTIONS: Record<string, Action> = Object.assign({}, ...GROUPS.map(([, a]) => a));

export default function Lab() {
  const [open, setOpen] = useState(!params.has("bare"));
  const [bg, setBg] = useState(params.get("bg") ?? "game");
  const calm = useSettings((s) => s.reducedMotion);
  const lang = useGame((s) => s.lang);
  const setLang = useGame((s) => s.setLang);
  const [, redraw] = useState(0);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    Object.assign(window, { hudLab: ACTIONS });
    const asked = (params.get("hud") ?? "").split(",").filter(Boolean);
    let timers: number[] = [];
    // After the first frame, so every piece of the HUD is listening. Again when the world finishes loading
    // and the game resets itself, which wipes what the scenes set.
    const apply = () => {
      timers.forEach(clearTimeout);
      timers = [...asked.map((name, i) => window.setTimeout(() => ACTIONS[name]?.(), 150 + i * 60)), window.setTimeout(() => setReady(true), 1600 + asked.length * 60)];
    };
    apply();
    const off = on("session:reset", () => asked.length && apply());
    const key = (e: KeyboardEvent) => e.code === "KeyH" && e.shiftKey && setOpen((o) => !o);
    addEventListener("keydown", key);
    return () => {
      off();
      timers.forEach(clearTimeout);
      removeEventListener("keydown", key);
    };
  }, []);
  return (
    <>
      {bg !== "game" && <div className={`hud-lab-bg ${bg}`} style={bg === "target" ? { backgroundImage: `url(${target})` } : undefined} />}
      <aside className={`hud-lab ${open ? "" : "shut"}`}>
        <header>
          <b>HUD lab</b>
          <button onClick={() => setOpen(!open)}>{open ? "ocultar (Shift+H)" : ready ? "lab listo" : "lab"}</button>
        </header>
        {open && (
          <>
            {GROUPS.map(([title, actions]) => (
              <section key={title}>
                <h3>{title}</h3>
                {Object.entries(actions).map(([name, act]) => <button key={name} onClick={() => (act(), redraw((n) => n + 1))}>{name}</button>)}
              </section>
            ))}
            <section>
              <h3>Fondo</h3>
              {["game", "target", "dark", "fire"].map((b) => <button key={b} aria-pressed={bg === b} onClick={() => setBg(b)}>{b}</button>)}
            </section>
            <section>
              <h3>Opciones</h3>
              <button aria-pressed={lab.hold} onClick={() => ((lab.hold = !lab.hold), redraw((n) => n + 1))}>hold</button>
              <button aria-pressed={calm} onClick={() => setSettings({ reducedMotion: !calm })}>menos movimiento</button>
              <button onClick={() => setLang(lang === "es" ? "en" : "es")}>{lang === "es" ? "english" : "español"}</button>
            </section>
          </>
        )}
      </aside>
    </>
  );
}
