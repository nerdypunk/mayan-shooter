// Placeholder HUD: reads useView and the event bus, never the systems.
import { useEffect, useRef, useState } from "react";
import { useL10n } from "../../i18n";
import { DebugOverlay } from "../../ui/DebugOverlay";
import { ARENAS } from "../arenas/data";
import { on } from "../core/events";
import { useSession, useView } from "../core/session";
import { player } from "../player/player";
import { weaponById } from "../weapons/registry";
import { Menus } from "./Menus";
import { TEXT } from "./text";
import "./hud.css";

function Crosshair() {
  const hit = useRef<HTMLDivElement>(null);
  useEffect(
    () =>
      on("hit:enemy", ({ killed }) => {
        hit.current?.getAnimations().forEach((a) => a.cancel());
        hit.current?.style.setProperty("--hit", killed ? "#ff4a2e" : "#fff");
        hit.current?.animate([{ opacity: 1, scale: killed ? 1.5 : 1 }, { opacity: 0, scale: 0.8 }], { duration: killed ? 320 : 160 });
      }),
    [],
  );
  return (
    <div className="fps-crosshair">
      <i />
      <div ref={hit} className="fps-hit" />
    </div>
  );
}

/** Red edge, and a wedge pointing at whoever did it. */
function HurtFlash() {
  const edge = useRef<HTMLDivElement>(null);
  const wedge = useRef<HTMLDivElement>(null);
  useEffect(
    () =>
      on("player:hurt", ({ from }) => {
        edge.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450 });
        if (!from || !wedge.current) return;
        const bearing = Math.atan2(-(from.x - player.pos.x), -(from.z - player.pos.z));
        wedge.current.style.rotate = `${player.yaw - bearing}rad`;
        wedge.current.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 900 });
      }),
    [],
  );
  return (
    <>
      <div ref={edge} className="fps-hurt" />
      <div ref={wedge} className="fps-from" />
    </>
  );
}

function Banner() {
  const l = useL10n();
  // `l` is a new function every render: a ref keeps the effect (and its timer) from restarting.
  const say = useRef(l);
  say.current = l;
  const [text, setText] = useState("");
  useEffect(() => {
    let timer = 0;
    const show = (s: string) => {
      setText(s);
      clearTimeout(timer);
      timer = window.setTimeout(() => setText(""), 2200);
    };
    const name = (id: string) => say.current(ARENAS.find((a) => a.id === id)!.name);
    const off = [
      on("arena:locked", ({ arena }) => show(name(arena))),
      on("arena:wave", ({ wave, waves }) => wave > 1 && show(`${say.current(TEXT.wave)} ${wave}/${waves}`)),
      on("arena:cleared", ({ arena }) => show(`${name(arena)}: ${say.current(TEXT.cleared)}`)),
      on("session:reset", () => setText("")),
    ];
    return () => {
      clearTimeout(timer);
      off.forEach((f) => f());
    };
  }, []);
  return text ? <div className="fps-banner">{text}</div> : null;
}

function Status() {
  const l = useL10n();
  const v = useView();
  const def = weaponById(v.weapon);
  return (
    <>
      <div className="fps-vitals">
        <b className={v.health <= 25 ? "low" : ""}>{Math.ceil(v.health)}</b>
        <span>{l(TEXT.health)}</span>
        <b className="armor">{Math.ceil(v.armor)}</b>
        <span>{l(TEXT.armor)}</span>
      </div>
      {def && (
        <div className="fps-ammo">
          <b className={v.ammo[def.id] === 0 ? "low" : ""}>{v.ammo[def.id]}</b>
          <span>{l(def.name)}</span>
        </div>
      )}
      {v.arena && (
        <div className="fps-arena">
          {l(TEXT.wave)} {v.arena.wave}/{v.arena.waves} · {l(TEXT.left)} {v.arena.remaining}
        </div>
      )}
    </>
  );
}

export function Hud({ ready, progress }: { ready: boolean; progress: number }) {
  const phase = useSession((s) => s.phase);
  return (
    <div className="fps-hud">
      {phase !== "title" && (
        <>
          <Status />
          <HurtFlash />
          <Banner />
          {phase === "playing" && <Crosshair />}
          <div className="fps-debug">
            <DebugOverlay />
          </div>
        </>
      )}
      <Menus ready={ready} progress={progress} />
    </div>
  );
}
