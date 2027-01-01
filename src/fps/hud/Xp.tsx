// XP on screen: a number that bursts out of every kill where the body is, and the chain and total in the tracker.
// A fixed pool of elements, moved with transforms from the shared tick. No React work per kill.
import { useRef } from "react";
import { useL10n } from "../../i18n";
import { useSettings } from "../core/settings";
import { clock } from "../core/system";
import { player } from "../player/player";
import { fighting, lab, unit, useTick } from "./state";
import { TEXT } from "./text";
import { CHAIN_WINDOW, xp, xpText, type Burst } from "./xp";

const POOL = 20;
const LIFE = 1.15;
interface Live extends Burst {
  age: number;
  /** Sideways lean, so numbers from one spot fan out instead of stacking. */
  lean: number;
  size: number;
  small: boolean;
  /** Kills added up in this one number. */
  count: number;
  /** Rows above its place, and where that place was on screen when it appeared. */
  row: number;
  sx: number;
  sy: number;
}

/** Where a point in the world lands on the screen, in pixels from the middle. Returns false behind the camera. */
const at = { x: 0, y: 0, depth: 0 };
function project(x: number, y: number, z: number) {
  const dx = x - player.eye.x;
  const dy = y - player.eye.y;
  const dz = z - player.eye.z;
  const sy = Math.sin(player.yaw);
  const cy = Math.cos(player.yaw);
  const sp = Math.sin(player.pitch);
  const cp = Math.cos(player.pitch);
  const ahead = -dx * sy - dz * cy;
  at.depth = ahead * cp + dy * sp;
  if (at.depth < 0.3) return false;
  const k = innerHeight / 2 / Math.tan((useSettings.getState().fov * Math.PI) / 360) / at.depth;
  at.x = (dx * cy - dz * sy) * k;
  at.y = -(dy * cp - ahead * sp) * k;
  return true;
}

export function XpBursts() {
  const els = useRef<(HTMLDivElement | null)[]>([]);
  const live = useRef<(Live | null)[]>(Array.from({ length: POOL }, () => null));
  const next = useRef(0);
  useTick((dt) => {
    const slots = live.current;
    // New kills take the next element round the pool: with twenty dying at once the oldest numbers make way.
    while (xp.bursts.length) {
      const b = xp.bursts.shift()!;
      // Small fry dying together (a brood of crías) add up in one number instead of a cloud of tens.
      const small = b.amount <= 60 && b.how === "kill";
      let i = small ? slots.findIndex((s) => !!s && s.small && s.age < 0.4 && Math.abs(s.x - b.x) + Math.abs(s.z - b.z) < 7) : -1;
      const joined = i >= 0;
      if (joined) {
        const s = slots[i]!;
        s.amount += b.amount;
        s.count++;
        s.chain = b.chain;
        s.age = Math.min(s.age, 0.1);
      } else {
        i = next.current++ % POOL;
        // Numbers that would land on top of fresh ones start a row higher instead.
        let row = 0;
        if (project(b.x, b.y, b.z)) for (const o of slots) if (o && o.age < 0.55 && Math.abs(o.sx - at.x) < 96 * unit() && Math.abs(o.sy - at.y) < 60 * unit()) row++;
        slots[i] = { ...b, small, count: 1, age: 0, lean: ((i % 5) - 2) * 0.5 + (Math.random() - 0.5) * 0.4, size: 1, row: Math.min(row, 5), sx: at.x, sy: at.y };
      }
      const s = slots[i]!;
      const el = els.current[i];
      if (!el) continue;
      s.size = Math.min(1.7, 0.5 + Math.log10(Math.max(10, s.amount)) * 0.3 + Math.min(0.3, (s.chain - 1) * 0.02) + (s.how !== "kill" ? 0.15 : 0));
      el.className = `fps-xp ${s.how} ${s.chain >= 10 ? "rage" : s.chain >= 5 ? "hot" : ""}`;
      el.firstElementChild!.textContent = `+${xpText(s.amount)}`;
      el.lastElementChild!.textContent = s.how === "finisher" ? "✦" : s.how === "weak" ? "◆" : s.count > 1 ? `${s.count}×` : s.chain > 1 && s.how === "kill" ? `×${s.chain}` : "";
    }
    const run = fighting() ? dt : 0;
    const u = unit();
    const w = innerWidth / 2;
    const h = innerHeight / 2;
    for (let i = 0; i < POOL; i++) {
      const s = slots[i];
      const el = els.current[i];
      if (!s || !el) continue;
      if (!lab.hold || s.age < LIFE * 0.22) s.age += run;
      const t = s.age / LIFE;
      if (t >= 1 || !project(s.x, s.y + s.age * 1.1, s.z)) {
        el.style.opacity = "0";
        if (t >= 1) slots[i] = null;
        continue;
      }
      // Slams in oversized, settles, then lifts and thins out.
      const slam = t < 0.12 ? 1.55 - (t / 0.12) * 0.55 : 1;
      const far = Math.max(0.62, Math.min(1.25, 9 / at.depth));
      const scale = s.size * far * slam * (t > 0.7 ? 1 - (t - 0.7) * 0.8 : 1);
      const x = w + at.x + s.lean * 46 * u * Math.min(1, t * 3);
      const y = h + at.y - (t * 26 + s.row * 30) * u;
      el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${scale.toFixed(3)}) rotate(${(s.lean * 5).toFixed(1)}deg)`;
      el.style.opacity = (t < 0.72 ? 1 : Math.max(0, 1 - (t - 0.72) / 0.28)).toFixed(2);
    }
  });
  return (
    <div className="fps-xps" aria-hidden>
      {Array.from({ length: POOL }, (_, i) => (
        <div key={i} ref={(el) => void (els.current[i] = el)} className="fps-xp"><b /><i /></div>
      ))}
    </div>
  );
}

/** The chain and how long it has left. Sits in the tracker, left of the clock. */
export function Chain() {
  const l = useL10n();
  const box = useRef<HTMLSpanElement>(null);
  const num = useRef<HTMLElement>(null);
  const shown = useRef({ chain: -1, left: -1 });
  useTick(() => {
    const el = box.current;
    if (!el || !num.current) return;
    const open = clock.time <= xp.chainUntil && xp.chain > 1;
    const chain = open ? xp.chain : 0;
    const s = shown.current;
    if (chain !== s.chain) {
      if (chain > s.chain && chain > 0) {
        num.current.getAnimations().forEach((a) => a.cancel());
        num.current.animate([{ scale: 1.7, color: "#fff" }, { scale: 1 }], { duration: 220, easing: "cubic-bezier(.2,.9,.3,1)" });
      }
      s.chain = chain;
      num.current.textContent = `×${chain || 1}`;
      el.classList.toggle("on", chain > 0);
      el.classList.toggle("hot", chain >= 5);
      el.classList.toggle("rage", chain >= 10);
    }
    const left = open ? Math.round(((xp.chainUntil - clock.time) / CHAIN_WINDOW) * 50) / 50 : 0;
    if (left !== s.left) el.style.setProperty("--v", String((s.left = left)));
  });
  return (
    <span ref={box} className="under chain">
      <em>{l(TEXT.chain)}</em>
      <b ref={num}>×1</b>
      <i />
    </span>
  );
}

/** The run's XP, rolling up to its new value instead of jumping. */
export function XpTotal() {
  const num = useRef<HTMLElement>(null);
  const shown = useRef(-1);
  useTick((dt) => {
    if (!num.current) return;
    const gap = xp.total - shown.current;
    if (!gap) return;
    const step = Math.abs(gap) < 1 || shown.current < 0 ? gap : gap * Math.min(1, dt * 12);
    shown.current = Math.abs(gap - step) < 1 ? xp.total : shown.current + step;
    num.current.textContent = xpText(shown.current);
    num.current.classList.toggle("up", shown.current !== xp.total);
  });
  return (
    <span className="under xp">
      <b ref={num}>0</b>
      <em>XP</em>
    </span>
  );
}
