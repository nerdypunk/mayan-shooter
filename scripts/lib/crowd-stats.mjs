// How well the creatures fight as a group, watched from outside while a simulated run plays. It only reads
// positions and actions, so the same numbers can be taken of any version of the game.
const EVERY = 6;
const WINDOW = 10;
const SECTORS = 8;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** `cost(pos)` = steps of walking left to the player, `sees(e)` = does it have a clear line to them. */
export function crowdStats({ enemies, player, clock, cost, sees }) {
  const past = new Map();
  const attackers = new Map();
  let tick = 0;
  let strikes = [];
  let windowAt = clock.time;
  const n = { bodies: 0, overlap: 0, deep: 0, useful: 0, stalled: 0, file: 0, near: 0, open: 0, around: 0, attacks: 0, blind: 0, far: 0, unseen: 0, running: 0, ahead: 0, windows: 0, sectors: 0 };
  return {
    step() {
      for (const e of enemies) {
        const busy = e.state === "active" && e.action === "windup";
        if (busy && !attackers.get(e.id)) {
          const a = Math.atan2(e.pos.x - player.pos.x, e.pos.z - player.pos.z);
          strikes.push(Math.floor(((a + Math.PI) / (2 * Math.PI)) * SECTORS) % SECTORS);
          n.attacks++;
          if (Math.abs(wrap(a - Math.atan2(-Math.sin(player.yaw), -Math.cos(player.yaw)))) > Math.PI / 3) n.blind++;
        }
        attackers.set(e.id, busy);
      }
      if (clock.time - windowAt > WINDOW) {
        if (strikes.length >= 3) {
          n.windows++;
          n.sectors += new Set(strikes).size;
        }
        strikes = [];
        windowAt = clock.time;
      }
      if (tick++ % EVERY) return;
      const all = enemies.filter((e) => e.state === "active" && !e.passive && !e.def.flying);
      for (const e of all) {
        n.bodies++;
        const nearest = Math.min(...all.filter((o) => o !== e && Math.abs(o.pos.y - e.pos.y) < 1.5).map((o) => Math.hypot(o.pos.x - e.pos.x, o.pos.z - e.pos.z) - o.def.radius - e.def.radius));
        if (nearest < 0) n.overlap++;
        if (nearest < -0.25) n.deep++;
        const speed = Math.hypot(e.vel.x, e.vel.z);
        if (speed > 1 && all.some((o) => {
          const [dx, dz] = [o.pos.x - e.pos.x, o.pos.z - e.pos.z];
          const d = Math.hypot(dx, dz);
          return o !== e && d < 5 && d > 0.1 && (dx * e.vel.x + dz * e.vel.z) / (d * speed) > 0.93 && (o.vel.x * e.vel.x + o.vel.z * e.vel.z) / (speed * (Math.hypot(o.vel.x, o.vel.z) || 1)) > 0.8;
        })) n.file++;
        if (Math.hypot(e.pos.x - player.pos.x, e.pos.z - player.pos.z) > 12) {
          n.far++;
          if (!sees(e)) n.unseen++;
        }
        // A second of its life: did it attack, get anywhere, or at least move to another side of the player?
        const trail = past.get(e.id) ?? [];
        past.set(e.id, trail);
        const now = { t: clock.time, x: e.pos.x, z: e.pos.z, cost: cost(e.pos), a: Math.atan2(e.pos.x - player.pos.x, e.pos.z - player.pos.z), busy: e.action === "windup" || e.action === "attack" };
        trail.push(now);
        while (trail.length > 11) trail.shift();
        const was = trail[0];
        const moved = Math.hypot(now.x - was.x, now.z - was.z);
        if (trail.length < 11) n.useful++;
        else if (trail.some((p) => p.busy) || (moved > 1 && (now.cost < was.cost - 1 || Math.abs(wrap(now.a - was.a)) > 0.12)) || (sees(e) && moved > 0.8)) n.useful++;
        else if (moved < 0.5) n.stalled++;
      }
      const pace = Math.hypot(player.vel.x, player.vel.z);
      if (pace > 5)
        for (const e of all) {
          const [dx, dz] = [e.pos.x - player.pos.x, e.pos.z - player.pos.z];
          if (Math.hypot(dx, dz) > 25) continue;
          n.running++;
          if (dx * player.vel.x + dz * player.vel.z > 0) n.ahead++;
        }
      const close = all.filter((e) => Math.hypot(e.pos.x - player.pos.x, e.pos.z - player.pos.z) < 18);
      if (close.length < 3) return;
      const angles = close.map((e) => Math.atan2(e.pos.x - player.pos.x, e.pos.z - player.pos.z)).sort((a, b) => a - b);
      const gap = Math.max(...angles.map((a, i) => (i ? a - angles[i - 1] : a + 2 * Math.PI - angles.at(-1))));
      n.near++;
      n.open += gap;
      if (gap < Math.PI * (200 / 180)) n.around++;
    },
    result() {
      const share = (a, b) => +((100 * a) / (b || 1)).toFixed(1);
      return {
        "overlapping %": share(n.overlap, n.bodies),
        "deep overlap %": share(n.deep, n.bodies),
        "useful %": share(n.useful, n.bodies),
        "standing about %": share(n.stalled, n.bodies),
        "in single file %": share(n.file, n.bodies),
        "sides attacked from /8": +(n.sectors / (n.windows || 1)).toFixed(2),
        "attacks out of view %": share(n.blind, n.attacks),
        "widest way out °": Math.round((n.open / (n.near || 1)) * (180 / Math.PI)),
        "surrounded %": share(n.around, n.near),
        "approach out of sight %": share(n.unseen, n.far),
        "ahead of a running player %": share(n.ahead, n.running),
        attacks: n.attacks,
      };
    },
  };
}
export const meanStats = (list) => Object.fromEntries(Object.keys(list[0]).map((k) => [k, +(list.reduce((a, s) => a + s[k], 0) / list.length).toFixed(1)]));
