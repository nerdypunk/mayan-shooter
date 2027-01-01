// A plain read-out of the run, so it can be played before the real HUD has these. Delete it once HOME-13's shows them.
import { useEffect, useRef } from "react";
import { useL10n } from "../../i18n";
import { useSession } from "../core/session";
import { clock } from "../core/system";
import { POWERS } from "../pickups/powers";
import { player } from "../player/player";
import { objectiveColor } from "./SurvivalVisuals";
import { useSurvival, type Objective } from "./survival";

export const formatTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const WORTH = {
  ammo: { es: "Munición llena", en: "Full ammo" },
  health: { es: "Vida llena", en: "Full health" },
  armor: { es: "Armadura llena", en: "Full armor" },
  calm: { es: "El sol vuelve", en: "The sun returns" },
};
const outline = "0 0 6px #000, 0 2px 0 #000";

function Compass({ objective }: { objective: Objective }) {
  const l = useL10n();
  const arrow = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let id = 0;
    const draw = () => {
      id = requestAnimationFrame(draw);
      if (!arrow.current || !label.current) return;
      const dx = objective.pos.x - player.pos.x;
      const dz = objective.pos.z - player.pos.z;
      arrow.current.style.rotate = `${player.yaw - Math.atan2(-dx, -dz)}rad`;
      const rise = objective.pos.y - player.pos.y;
      label.current.textContent = `${Math.round(Math.hypot(dx, dz))} m${rise > 3 ? " ▲" : rise < -4 ? " ▼" : ""}`;
    };
    draw();
    return () => cancelAnimationFrame(id);
  }, [objective]);
  const color = objectiveColor(objective);
  return (
    <div style={{ display: "flex", gap: 12, alignItems: "center", justifyContent: "center", color }}>
      <div ref={arrow} style={{ fontSize: 26, lineHeight: 1 }}>▲</div>
      <span>
        {l(objective.name)} · <span ref={label} /> · {l(objective.power ? POWERS[objective.power].name : WORTH[objective.reward as keyof typeof WORTH])}
      </span>
    </div>
  );
}

export function SurvivalHud() {
  const l = useL10n();
  const phase = useSession((s) => s.phase);
  const s = useSurvival();
  const time = useRef<HTMLDivElement>(null);
  const powers = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const id = setInterval(() => {
      if (time.current) time.current.textContent = formatTime(clock.time);
      [...(powers.current?.children ?? [])].forEach((c, i) => {
        const p = useSurvival.getState().powers[i];
        if (p) (c.lastChild as HTMLElement).style.width = `${Math.max(0, (p.until - clock.time) / p.duration) * 100}%`;
      });
    }, 100);
    return () => clearInterval(id);
  }, []);
  if (phase === "title") return null;
  if (phase === "dead" && s.result)
    return (
      <div style={{ position: "fixed", zIndex: 60, top: "12%", width: "100%", textAlign: "center", color: "#fff", textShadow: outline, pointerEvents: "none" }}>
        <div style={{ fontSize: 64 }}>{formatTime(s.result.time)}</div>
        <div style={{ fontSize: 20 }}>
          {l({ es: "Oleada", en: "Wave" })} {s.result.wave} · {s.result.xp.toLocaleString()} XP · {s.result.kills} {l({ es: "bajas", en: "kills" })} · {s.result.shards} {l({ es: "soles", en: "suns" })}
        </div>
        <div style={{ fontSize: 20, color: "#ffb02e" }}>
          {s.result.record ? l({ es: "¡Tu mejor marca!", en: "Your best run!" }) : `${l({ es: "Mejor", en: "Best" })} ${formatTime(s.best!.time)}`}
        </div>
      </div>
    );
  return (
    <div style={{ position: "fixed", zIndex: 5, top: 44, width: "100%", textAlign: "center", color: "#fff", fontSize: 18, textShadow: outline, pointerEvents: "none" }}>
      <div ref={time} style={{ fontSize: 40, lineHeight: 1 }}>0:00</div>
      {s.waveName && <div style={{ opacity: 0.85 }}>{l({ es: "Oleada", en: "Wave" })} {s.wave} · {l(s.waveName)}</div>}
      <div style={{ color: "#ffd479" }}>{s.xp.toLocaleString()} XP{s.chain > 1 ? ` · ×${s.chain}` : ""}</div>
      <div style={{ width: 260, height: 7, margin: "8px auto", background: "#0009", border: "1px solid #fff5" }}>
        <div style={{ width: `${s.eclipse * 100}%`, height: "100%", background: s.eclipse > 0.6 ? "#ff3b2e" : "#8a6bff" }} />
      </div>
      {s.objective && <Compass objective={s.objective} />}
      {s.camping && <div style={{ color: "#ff5a3c" }}>{l({ es: "¡Te encontraron! Movete", en: "They found you! Move" })}</div>}
      <div ref={powers} style={{ display: "flex", gap: 10, justifyContent: "center", marginTop: 6 }}>
        {s.powers.map((p) => (
          <div key={p.kind} style={{ width: 170, color: POWERS[p.kind].color }}>
            {l(POWERS[p.kind].name)}
            <div style={{ height: 5, background: POWERS[p.kind].color }} />
          </div>
        ))}
      </div>
    </div>
  );
}
