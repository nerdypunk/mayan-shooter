// Machine gun for any distance. The barrels take a moment to reach full speed, so it rewards
// staying on the trigger: faster, then hot rounds that hurt more, at a brutal price in ammo.
import { hitscan, spread } from "../core/combat";
import { HOT, weaponLive } from "./live";
import type { WeaponDef } from "./types";

/** Seconds from still to full speed, and back. */
const SPIN_UP = 0.4;
const SPIN_DOWN = 1.1;
/** The first round leaves at this speed: a tap answers in under a tenth of a second. */
const FIRST_ROUND = 0.2;
/** Seconds between rounds at that speed and at full speed. */
const SLOW = 0.11;
const FAST = 0.043;
/** Rounds of steady fire to full heat, and seconds to cool down from it. */
const ROUNDS_TO_HOT = 90;
const COOL = 2;

const TIGHT = 0.006;
const LOOSE = 0.034;
/** Extra looseness per round while the trigger stays down; it fades in RECOVER seconds after release. */
const BLOOM = 0.12;
const RECOVER = 0.2;

let bloom = 0;

export const serpiente: WeaponDef = {
  id: "serpiente",
  name: { es: "Serpiente", en: "Serpent" },
  slot: 2,
  automatic: true,
  interval: FAST,
  ammo: { start: 250, max: 450, perShot: 1 },
  kick: { back: 0.012, roll: 0.0035 },
  step({ trigger, dt }) {
    const s = weaponLive;
    s.spin = Math.min(1, Math.max(0, s.spin + (trigger ? dt / SPIN_UP : -dt / SPIN_DOWN)));
    if (!trigger) {
      s.heat = Math.max(0, s.heat - dt / COOL);
      bloom = Math.max(0, bloom - dt / RECOVER);
    }
  },
  currentInterval() {
    const k = (weaponLive.spin - FIRST_ROUND) / (1 - FIRST_ROUND);
    return k < 0 ? Infinity : 1 / (1 / SLOW + (1 / FAST - 1 / SLOW) * k);
  },
  fire({ origin, dir, muzzle }) {
    const s = weaponLive;
    hitscan({
      origin,
      dir: spread(dir, TIGHT + (LOOSE - TIGHT) * Math.min(1, s.heat + bloom)),
      range: 200,
      damage: s.heat >= HOT ? 13 : 9,
      cause: "serpiente",
      knockback: 1.2,
      traceFrom: muzzle,
    });
    s.heat = Math.min(1, s.heat + 1 / ROUNDS_TO_HOT);
    bloom = Math.min(1, bloom + BLOOM);
  },
};
