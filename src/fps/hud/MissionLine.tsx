// The mission of the wave in one quiet line under the clock: what to do, what is left, and which way.
import { useRef } from "react";
import { useL10n, type L10n } from "../../i18n";
import { mission, useMission, type MissionKind } from "../encounters/missions";
import { player } from "../player/player";
import { useTick } from "./state";
import "./mission.css";

const t = (es: string, en: string): L10n => ({ es, en });
const SAYS: Record<MissionKind, { active: L10n; won: L10n; lost: L10n }> = {
  hunt: { active: t("Cazá a la bestia marcada", "Hunt the marked beast"), won: t("Cayó la bestia", "The beast is down"), lost: t("La bestia se escapó", "The beast got away") },
  brazier: { active: t("Encendé el brasero", "Light the brazier"), won: t("El fuego aguantó", "The fire held"), lost: t("El brasero se apagó", "The brazier went out") },
  totems: { active: t("Rompé los tótems de hueso", "Break the bone totems"), won: t("Cayeron los tótems", "The totems are down"), lost: t("Los tótems volvieron a la tierra", "The totems sank back") },
  ritual: { active: t("Matá al sacerdote", "Kill the priest"), won: t("Rompiste el rito", "You broke the rite"), lost: t("El rito terminó", "The rite is done") },
};
/** They come first: the priest can't be hurt while one stands. */
const GUARDS = t("Matá a los guardianes del rito", "Kill the guards of the rite");
const HOLD_ON = t("No dejés solo el fuego", "Don't leave the fire");

const far = (p: { x: number; z: number }) => Math.hypot(p.x - player.eye.x, p.z - player.eye.z);

export function MissionLine() {
  const l = useL10n();
  const { kind, phase, lit, guarded, count } = useMission();
  const way = useRef<HTMLElement>(null);
  const dist = useRef<HTMLElement>(null);
  useTick(() => {
    if (!mission || !way.current || !dist.current) return;
    const { pos } = mission.totems.length ? mission.totems.reduce((a, b) => (far(b.pos) < far(a.pos) ? b : a)) : mission;
    const dx = pos.x - player.eye.x;
    const dz = pos.z - player.eye.z;
    way.current.style.rotate = `${(player.yaw - Math.atan2(-dx, -dz)).toFixed(2)}rad`;
    const metres = `${Math.round(far(pos))} m`;
    if (dist.current.textContent !== metres) dist.current.textContent = metres;
  });
  if (!kind) return null;
  const active = phase === "active";
  return (
    <p key={`${kind}-${phase}`} className={`fps-mission ${phase}`}>
      <span>{l(active && lit ? HOLD_ON : active && guarded ? GUARDS : SAYS[kind][phase])}</span>
      {active && <b>{count}</b>}
      {active && <i ref={way} />}
      {active && <em ref={dist} />}
    </p>
  );
}
