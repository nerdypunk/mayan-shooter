// The sight in the middle of the screen: one shape per weapon that opens with every shot and with speed,
// the marks that confirm a hit, a weak point or a kill, and the prompt to finish a staggered enemy.
import { useEffect, useRef } from "react";
import { useL10n } from "../../i18n";
import { on } from "../core/events";
import { useView } from "../core/session";
import { useSettings } from "../core/settings";
import { player } from "../player/player";
import { MOVE } from "../player/tuning";
import { canFinish, fighting, lab, useTick } from "./state";
import { TEXT } from "./text";
import { hudWeapon, type Sight } from "./weapons";

/** A part that moves away from the middle along `v` as the sight opens. Drawn twice: dark under, light over. */
function Part({ d, v, className = "" }: { d: string; v?: [number, number]; className?: string }) {
  return (
    <g data-v={v?.join(",")} className={className}>
      <path className="o" d={d} />
      <path className="i" d={d} />
    </g>
  );
}
const SQ = Math.SQRT1_2;
const bow = (r: number, mid: number, half: number) => {
  const p = (deg: number) => `${(r * Math.sin((deg * Math.PI) / 180)).toFixed(2)} ${(-r * Math.cos((deg * Math.PI) / 180)).toFixed(2)}`;
  return `M${p(mid - half)}A${r} ${r} 0 0 1 ${p(mid + half)}`;
};
const DOT = "M0 0h.01";

const SHAPES: Record<Sight, React.ReactNode> = {
  plain: (
    <>
      <Part d="M0 -5V-12" v={[0, -1]} />
      <Part d="M5 0H12" v={[1, 0]} />
      <Part d="M0 5V12" v={[0, 1]} />
      <Part d="M-5 0H-12" v={[-1, 0]} />
      <Part d={DOT} className="dot" />
    </>
  ),
  // Four jaws of a broken circle: wide, for a wide spread.
  jaguar: (
    <>
      <Part d={bow(15, 0, 26)} v={[0, -1]} className="thick" />
      <Part d={bow(15, 90, 26)} v={[1, 0]} className="thick" />
      <Part d={bow(15, 180, 26)} v={[0, 1]} className="thick" />
      <Part d={bow(15, 270, 26)} v={[-1, 0]} className="thick" />
      <Part d="M-4 -24 0 -20 4 -24" v={[0, -1.6]} className="thin" />
      <Part d={DOT} className="dot" />
    </>
  ),
  // Fine diagonal ticks, and a heat arc that fills while the barrels spin.
  serpiente: (
    <>
      <Part d="M-4 -4-9 -9" v={[-SQ, -SQ]} />
      <Part d="M4 -4 9 -9" v={[SQ, -SQ]} />
      <Part d="M4 4 9 9" v={[SQ, SQ]} />
      <Part d="M-4 4-9 9" v={[-SQ, SQ]} />
      <Part d={DOT} className="dot" />
      <path className="track" d={bow(25, 180, 38)} />
      <path className="heat" d={bow(25, 180, 38)} pathLength={1} />
    </>
  ),
  // The black sun: a ring, a crescent that burns back after each shot, and two brackets.
  eclipse: (
    <>
      <Part d={bow(11, 0, 179.9)} className="thin" />
      <path className="o" d={bow(11, 200, 150)} />
      <path className="charge" d={bow(11, 200, 150)} pathLength={1} />
      <Part d="M-19 -6-24 0-19 6" v={[-1, 0]} />
      <Part d="M19 -6 24 0 19 6" v={[1, 0]} />
      <Part d={DOT} className="dot" />
    </>
  ),
};

const MARK = (a: number, b: number) => `M${a} ${a}L${b} ${b}M${-a} ${a}L${-b} ${b}M${a} ${-a}L${b} ${-b}M${-a} ${-a}L${-b} ${-b}`;

export function pop(el: Element | null, frames: Keyframe[], duration: number, easing = "cubic-bezier(.2,.9,.3,1)") {
  if (!el) return;
  el.getAnimations().forEach((a) => a.cancel());
  const a = el.animate(frames, { duration, easing, fill: lab.hold ? "forwards" : "none" });
  // The lab stops a pop part-way so it can be looked at.
  if (lab.hold) {
    a.pause();
    a.currentTime = duration * 0.3;
  }
}

export function Crosshair() {
  const l = useL10n();
  const weapon = useView((s) => s.weapon);
  const def = hudWeapon(weapon);
  const empty = useView((s) => !!def && (s.ammo[s.weapon] ?? 0) < def.perShot);
  const sight = def?.sight ?? "plain";
  const svg = useRef<SVGSVGElement>(null);
  const hit = useRef<SVGSVGElement>(null);
  const weak = useRef<SVGSVGElement>(null);
  const kill = useRef<SVGSVGElement>(null);
  const finish = useRef<HTMLDivElement>(null);
  const streak = useRef<HTMLDivElement>(null);
  const live = useRef({ streak: 0, streakAge: 9, kick: 0, heat: 0, charge: 1, open: -1, shownHeat: -1, shownCharge: -1, finish: false, parts: [] as { el: SVGGElement; x: number; y: number }[] });

  useEffect(() => {
    const s = live.current;
    s.parts = [...(svg.current?.querySelectorAll<SVGGElement>("[data-v]") ?? [])].map((el) => {
      const [x, y] = el.dataset.v!.split(",").map(Number);
      return { el, x, y };
    });
    s.open = s.shownHeat = s.shownCharge = -1;
    s.kick = 0;
  }, [sight]);

  useEffect(() => {
    const off = [
      on("weapon:fired", ({ weapon: id }) => {
        const w = hudWeapon(id);
        const s = live.current;
        s.kick = Math.min(1, s.kick + (w?.kick ?? 0.3));
        s.heat = Math.min(1, s.heat + 0.045);
        s.charge = 0;
      }),
      on("weapon:switched", () => {
        live.current.kick = 0.5;
        live.current.charge = 1;
      }),
      on("hit:enemy", ({ killed }) => !killed && pop(hit.current, [{ opacity: 1, scale: 1.5 }, { opacity: 1, scale: 1, offset: 0.4 }, { opacity: 0, scale: 0.86 }], 190)),
      on("enemy:weakspot", () => pop(weak.current, [{ opacity: 1, scale: 1.7, rotate: "12deg" }, { opacity: 1, scale: 1, rotate: "0deg", offset: 0.35 }, { opacity: 0, scale: 0.9 }], 330)),
      on("enemy:died", ({ cause }) => {
        // Kills in quick succession count up beside the sight.
        const s = live.current;
        s.streak = s.streakAge < 2.4 ? s.streak + 1 : 1;
        s.streakAge = 0;
        if (streak.current && s.streak > 1) {
          streak.current.textContent = `×${s.streak}`;
          streak.current.classList.toggle("high", s.streak >= 5);
          pop(streak.current, [{ opacity: 1, scale: 1.9, rotate: "-8deg" }, { opacity: 1, scale: 1, rotate: "-8deg", offset: 0.12 }, { opacity: 1, scale: 1, rotate: "-8deg", offset: 0.8 }, { opacity: 0, scale: 0.9, rotate: "-8deg" }], 2400, "ease-out");
        }
        kill.current?.classList.toggle("finisher", cause === "finisher");
        pop(kill.current, [{ opacity: 1, scale: 2 }, { opacity: 1, scale: 1, offset: 0.3 }, { opacity: 1, scale: 1, offset: 0.65 }, { opacity: 0, scale: 1.25 }], cause === "finisher" ? 700 : 460);
      }),
    ];
    return () => off.forEach((f) => f());
  }, []);

  useTick((dt) => {
    const s = live.current;
    const still = useSettings.getState().reducedMotion;
    const run = fighting() ? dt : 0;
    s.streakAge += run;
    s.kick = Math.max(0, s.kick - run * (def?.settle ?? 6) * (0.35 + s.kick));
    s.heat = Math.max(0, s.heat - run * 0.55);
    s.charge = Math.min(1, s.charge + run / Math.max(0.1, def?.interval ?? 1));
    const speed = Math.min(1, Math.hypot(player.vel.x, player.vel.z) / MOVE.sprint);
    const spread = sight === "jaguar" ? 11 : sight === "eclipse" ? 9 : 7;
    const open = still ? 0 : Math.round((s.kick * spread + speed * 3.5 + (player.grounded ? 0 : 2.5) + (sight === "serpiente" ? s.heat * 4 : 0)) * 4) / 4;
    if (open !== s.open) {
      s.open = open;
      for (const p of s.parts) p.el.style.transform = `translate(${p.x * open}px,${p.y * open}px)`;
    }
    const el = svg.current;
    if (el && sight === "serpiente") {
      const heat = Math.round(s.heat * 40) / 40;
      if (heat !== s.shownHeat) {
        s.shownHeat = heat;
        el.style.setProperty("--heat", String(heat));
        el.classList.toggle("hot", heat > 0.7);
      }
    }
    if (el && sight === "eclipse") {
      const charge = Math.round(s.charge * 40) / 40;
      if (charge !== s.shownCharge) {
        s.shownCharge = charge;
        el.style.setProperty("--charge", String(charge));
        el.classList.toggle("charging", charge < 1);
      }
    }
    const f = canFinish();
    if (f !== s.finish) {
      s.finish = f;
      finish.current?.classList.toggle("on", f);
      el?.classList.toggle("finish", f);
    }
  });

  return (
    <div className="fps-aim">
      <svg ref={svg} className={`fps-sight ${sight} ${empty ? "empty" : ""}`} viewBox="-40 -40 80 80">
        {SHAPES[sight]}
      </svg>
      <svg ref={hit} className="fps-hitmark" viewBox="-40 -40 80 80"><path className="o" d={MARK(8, 15)} /><path className="i" d={MARK(8, 15)} /></svg>
      <svg ref={weak} className="fps-hitmark weak" viewBox="-40 -40 80 80">
        <path className="o" d={MARK(9, 19)} /><path className="i" d={MARK(9, 19)} />
        <path className="i fine" d="M0 -30 30 0 0 30-30 0z" />
      </svg>
      <svg ref={kill} className="fps-hitmark kill" viewBox="-40 -40 80 80">
        <path className="o" d={MARK(9, 22)} /><path className="i" d={MARK(9, 22)} />
        <path className="i fine" d="M0 -36V-25M36 0H25M0 36V25M-36 0H-25M-13 -31-10 -24M13 -31 10 -24M31 -13 24 -10M31 13 24 10M13 31 10 24M-13 31-10 24M-31 13-24 10M-31 -13-24 -10" />
      </svg>
      <div ref={streak} className="fps-streak" />
      <div ref={finish} className="fps-finish">
        <kbd>F</kbd>
        <b>{l(TEXT.finish)}</b>
      </div>
      {empty && <div className="fps-empty">{l(TEXT.noAmmo)}</div>}
    </div>
  );
}
