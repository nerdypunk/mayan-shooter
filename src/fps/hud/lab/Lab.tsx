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
import { setSurvival, useSurvival, type Objective, type Reward } from "../../encounters/survival";
import type { PowerKind } from "../../pickups/powers";
import { setSettings, useSettings } from "../../core/settings";
import { clock } from "../../core/system";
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
const goalAt = (deg: number, metres: number, up: number, name: { es: string; en: string }, reward: Reward, power: PowerKind | null): Objective => {
  const pos = around(deg, metres);
  pos.y = player.eye.y - 1.6 + up;
  return { id: 1, place: "lab", name, pos, reward, power, bornAt: 0 };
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
  emit("player:hurt", { amount, from: around(deg), absorbed: soaked, burn: false });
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
    "kill-chain": () => {
      // Twenty kills in two seconds, spread in front of the player.
      for (let i = 0; i < 20; i++)
        setTimeout(() => {
          const pos = around((i % 7) * 9 - 27, 7 + (i % 4) * 4);
          if (i % 6 === 5) emit("enemy:weakspot", { enemy: i, kind: "astilla", point: pos });
          emit("hit:enemy", { enemy: i, kind: "ascua", point: pos, normal: N, damage: 20, killed: true });
          emit("enemy:died", { enemy: i, kind: ["ascua", "cria", "astilla", "caldera"][i % 4], pos, cause: i % 9 === 8 ? "finisher" : "shot" });
          setView({ kills: view().kills + 1 });
          clock.time += 0.1;
        }, i * (lab.hold ? 5 : 100));
    },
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
      setSurvival({
        wave: 9, waveName: { es: "La Jauría", en: "The Pack" }, eclipse: 0.64, camping: false, shards: 8, result: null,
        objective: goalAt(-28, 46, 14, { es: "Cima de la Acrópolis", en: "Top of the Acropolis" }, "ammo", null),
        powers: [{ kind: "jaguar", until: 277.4 + 9.2, duration: 12 }, { kind: "jade", until: 277.4 + 2.1, duration: 10 }],
      });
    },
    "goal-behind": () => setSurvival({ objective: goalAt(150, 60, -6, { es: "Rosalila", en: "Rosalila" }, "power", "blacksun") }),
    "goal-near": () => setSurvival({ objective: goalAt(8, 12, 0, { es: "Gran Plaza", en: "Great Plaza" }, "armor", null) }),
    wave: () => emit("survival:wave", { wave: 10, id: "cielo", name: { es: "Lluvia de Púas", en: "Rain of Spines" } }),
    camping: () => setSurvival({ camping: !useSurvival.getState().camping }),
    "total-eclipse": () => (setSurvival({ eclipse: 1 }), emit("survival:eclipse", { level: 4 })),
    power: () => emit("pickup:taken", { kind: "eclipse", amount: 1, pos: P }),
    "dead-record": () => (setSurvival({ best: { time: 277.4, wave: 9, kills: 214, shards: 8, xp: 4200 }, result: { time: 277.4, wave: 9, kills: 214, shards: 8, xp: 4200, record: true } }), screen("dead")),
    "dead-short": () => (setSurvival({ best: { time: 372.8, wave: 12, kills: 301, shards: 11, xp: 4200 }, result: { time: 277.4, wave: 9, kills: 214, shards: 8, xp: 4200, record: false } }), screen("dead")),
  }],
  ["Jefe", {
    boss: () => void (lab.boss = { kind: "coloso", health: 6400, max: 10000 }),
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
      setReady(false);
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
