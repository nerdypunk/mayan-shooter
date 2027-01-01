// Every drawing in the interface: icons, weapon marks, Maya numerals and the count wheel. All vector, all made here.
import { memo, type CSSProperties } from "react";
import type { Sight } from "./weapons";

const ICONS = {
  // A drop of blood, cut like a blade.
  health: "M12 1.5 19.5 13.5a7.8 7.8 0 0 1-7.5 9 7.8 7.8 0 0 1-7.5-9zM9 13.5a3.2 3.2 0 0 0 3 4.5v-2a1.6 1.6 0 0 1-1.3-2.5z",
  // Two plates, one over the other.
  armor: "M2.5 3.5 12 9.5l9.5-6v5.5L12 15 2.5 9zM2.5 12 12 18l9.5-6v5L12 23l-9.5-6z",
  ammo: "M3 21 6.5 3h3.8L6.8 21zm6.2 0 3.5-18h3.8L13 21zm6.2 0L18.9 3h2.6L18 21z",
  // The harvest burst.
  tool: "M12 .8 14.6 9.4 23.2 12l-8.6 2.6L12 23.2l-2.6-8.6L.8 12l8.6-2.6zM12 9.3 9.3 12l2.7 2.7 2.7-2.7z",
  mouse: "M7 2h10l3 3v12l-5 5H9l-5-5V5zm4 2.5H7.9L6.5 5.9V10H11zm2 0V10h4.5V5.9L16.1 4.5zM6.5 12.5v3.6L9.9 19.5h4.2l3.4-3.4V12.5z",
  arrow: "M12 2 21 21 12 16.5 3 21z",
  out: "M5 3h8v2.6H7.6v10.8h10.8V11H21v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm10 0h6v6h-2.6V7.4l-6.5 6.5-1.8-1.8 6.5-6.5H15z",
} as const;
export type IconName = keyof typeof ICONS;

export const Icon = memo(function Icon({ name, className = "" }: { name: IconName; className?: string }) {
  return (
    <svg className={`fps-icon ${className}`} viewBox="0 0 24 24" aria-hidden>
      <path d={ICONS[name]} fillRule="evenodd" />
    </svg>
  );
});

const ring = (cx: number, cy: number, r: number) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
/** Side views, barrel to the left, on a 120×40 field. */
const WEAPONS: Record<Sight, string> = {
  // Twin barrels, an open jaw at the muzzle, a pump and a short stock.
  jaguar:
    "M9 9h59v5H9zM9 17h59v5H9zM2 5l8 3v7l-4 3-4-2zM2 26l8-3v-4l-4-1-4 2zM28 24h26l-3 6H31zM66 6l6-4h8l4 4h12l5 5v13H88l-3 6h-9l-3-6h-7z" +
    "M101 11l16 3v13l-9-3h-7zM86 26h8l4 11h-8z",
  // Three spinning barrels in clamps, a crest of scales, a drum and a rear handle.
  serpiente:
    "M5 11h56v2.6H5zM5 15.7h56v2.6H5zM5 20.4h56v2.6H5zM2 9h5v16H2zM20 9h4v16h-4zM42 9h4v16h-4zM59 8h40l6 6v11H59z" +
    "M64 8l4-6 4 6zM75 8l4-6 4 6zM86 8l4-6 4 6zM66 25h14l4 6-4 7H66l-4-7zM105 13h12v4.5h-7V25h-5zM90 25h8l3 11h-8z",
  // A short heavy barrel, the black sun in its ring, and a vented body.
  eclipse:
    "M8 12h42v14H8zM1 8h9v22H1z" + ring(64, 19, 17) + ring(64, 19, 10.5) + ring(64, 19, 5) +
    "M80 9h28l7 7v10l-35 3zM86 13v3h14v-3zM86 19v3h20v-3zM95 28h8l3 10h-8z",
  plain: "M4 15h46v4H4zM48 10h48l5 5v9H48zM64 24h11l-2 13H62zM101 13h16v14l-9-3h-7zM86 24h8l3 11h-8z",
};

export const WeaponMark = memo(function WeaponMark({ sight, className = "" }: { sight: Sight; className?: string }) {
  return (
    <svg className={`fps-mark ${className}`} viewBox="0 0 120 40" aria-hidden>
      <path d={WEAPONS[sight]} fillRule="evenodd" />
    </svg>
  );
});

/** Bars are five, dots are one: the Maya way to write 1 to 19. Up to 24 still draws (four bars), beyond returns nothing. */
function numeral(n: number, cx: number, cy: number, s: number) {
  if (n < 1 || n > 24) return "";
  const bars = Math.floor(n / 5);
  const dots = n % 5;
  const rows = bars + (dots ? 1 : 0);
  const row = 5.2 * s;
  let y = cy + (rows * row) / 2 - row;
  let d = "";
  for (let b = 0; b < bars; b++, y -= row) d += `M${cx - 9 * s} ${y + 0.6 * s}h${18 * s}v${3.6 * s}h${-18 * s}z`;
  if (dots) {
    const r = 1.9 * s;
    for (let i = 0; i < dots; i++) d += ring(cx + (i - (dots - 1) / 2) * 4.8 * s, y + row / 2 - 0.2 * s, r);
  }
  return d;
}

export const Numeral = memo(function Numeral({ n, className = "", wide = false }: { n: number; className?: string; wide?: boolean }) {
  const d = numeral(wide ? n : Math.min(n, 19) === n ? n : 0, 12, 12, 1);
  return d ? (
    <svg className={`fps-numeral ${className}`} viewBox="0 0 24 24" aria-hidden>
      <path d={d} />
    </svg>
  ) : null;
});

const polar = (r: number, deg: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return `${(r * Math.cos(a)).toFixed(1)} ${(r * Math.sin(a)).toFixed(1)}`;
};
const arc = (r0: number, r1: number, a0: number, a1: number) =>
  `M${polar(r0, a0)}A${r0} ${r0} 0 0 1 ${polar(r0, a1)}L${polar(r1, a1)}A${r1} ${r1} 0 0 0 ${polar(r1, a0)}z`;

// The count wheel: 20 day blocks turning against the numbers 1 to 13, the two counts of the sacred calendar.
// The blocks are our own stepped shapes, not the day signs.
const DAYS = Array.from({ length: 20 }, (_, i) => {
  const a = i * 18;
  const solid = arc(425, 382, a + 2, a + 16);
  const cut = [arc(412, 396, a + 5, a + 13), arc(418, 404, a + 4, a + 9) + arc(402, 388, a + 9, a + 14), arc(416, 390, a + 7.5, a + 10.5)][i % 3];
  return solid + cut;
}).join("");
const TICKS = Array.from({ length: 260 }, (_, i) => `M${polar(i % 13 ? 452 : 444, i * (360 / 260))}L${polar(462, i * (360 / 260))}`).join("");
const STEPS = Array.from({ length: 36 }, (_, i) => {
  const a = i * 10;
  return `${i ? "L" : "M"}${polar(262, a)}L${polar(262, a + 3)}L${polar(246, a + 3)}L${polar(246, a + 7)}L${polar(254, a + 7)}L${polar(254, a + 5)}M${polar(246, a + 7)}L${polar(262, a + 7)}`;
}).join("");

const RING = { viewBox: "-500 -500 1000 1000", "aria-hidden": true } as const;
/** Each ring is its own picture, so turning it costs the browser a transform and nothing else. */
export const Wheel = memo(function Wheel() {
  return (
    <div className="fps-wheel" aria-hidden>
      <svg {...RING} className="turn a">
        <circle r="470" />
        <circle r="432" />
        <path d={TICKS} />
        <path className="solid" d={DAYS} fillRule="evenodd" />
      </svg>
      <svg {...RING} className="turn b">
        <circle r="366" />
        <circle r="296" />
        {Array.from({ length: 13 }, (_, i) => (
          <path key={i} className="solid" d={numeral(i + 1, 0, -331, 2.4)} transform={`rotate(${(i * 360) / 13})`} />
        ))}
      </svg>
      <svg {...RING} className="turn c">
        <path d={STEPS} />
        <circle r="232" />
      </svg>
      <svg {...RING} className="sun">
        <defs>
          <radialGradient id="fps-corona" r="0.5">
            <stop offset="0.56" stopColor="#ffe2b0" />
            <stop offset="0.6" stopColor="#ff7a1f" stopOpacity="0.9" />
            <stop offset="0.72" stopColor="#d7142a" stopOpacity="0.35" />
            <stop offset="1" stopColor="#d7142a" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle className="corona" r="262" fill="url(#fps-corona)" />
        <circle className="moon" r="150" />
      </svg>
    </div>
  );
});

/** Large lettering with a hot-metal face over a black, dropped copy of itself: a carved edge without a filter. */
export function Struck({ text, className = "" }: { text: string; className?: string }) {
  return (
    <span className={`fps-struck ${className}`} data-text={text}>
      <span>{text}</span>
    </span>
  );
}

/** A stepped fret, as long as its box. */
export function Fret({ className = "", style }: { className?: string; style?: CSSProperties }) {
  return <i className={`fps-fret ${className}`} style={style} aria-hidden />;
}
