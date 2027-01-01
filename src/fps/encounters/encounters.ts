// The endless run. Waves keep coming until the player falls; the time they last is the score.
//
// Two clocks push the player on. The night closes (`eclipse`) from the moment an objective is taken until
// the next one is: more creatures, more of them attacking, fewer supplies. And staying in one spot
// (`camping`) brings mortars and stalkers and dries up what the dead leave. Neither hurts by itself.
import { Vector3 } from "three";
import { placeAt } from "../arenas/places";
import { explode } from "../core/combat";
import { emit, on } from "../core/events";
import { groundY, lineOfSight } from "../core/physics";
import { setView, useView } from "../core/session";
import { clock, type System } from "../core/system";
import { dismiss, enemies, enemyRules, spawnEnemy } from "../enemies/enemies";
import { setPressure } from "../enemies/director";
import { setScarcity } from "../enemies/drops";
import { isCovered, setGuide, setNavArea } from "../enemies/nav";
import { dropPickup } from "../pickups/pickups";
import { powerSystem, startPower } from "../pickups/powers";
import { giveArmor, giveHealth, player, PLAYER_FEET } from "../player/player";
import { giveAmmo } from "../weapons/arsenal";
import { rosalilaHoles } from "../../world/buildGreybox";
import { BOUNDS } from "../../world/siteData";
import { holding, stepMissions } from "./missions";
import { nextObjective, resetObjectives } from "./objectives";
import { BOSS_THEME, ROSTER, THEMES, type Act, type Recruit, type Side, type Theme } from "./roster";
import { stepChain } from "./score";
import { arrive, bringBack, exists, findSpot, forgetArrivals, onTheirWay, stepArrivals } from "./spawner";
import { hidePower, restock } from "./supplies";
import { finishRun, resetSurvival, setSurvival, useSurvival, type Objective, type Pace } from "./survival";

const FIRST_WAVE_AT = 2.5;
/** No wave lasts longer than this. */
const WAVE_TIME = 100;
/** An objective taken calls the next wave: after this long, the one there is goes straight to its last act. */
const WAVE_LEAST = 28;
/** What is left of a wave after its last act may hold the next one back for this long. */
const WAVE_TAIL = 14;
/** These last waves don't come again, and these last runs don't start the same. */
const REMEMBER = 3;
const REMEMBER_STARTS = 4;
const STARTS_KEY = "mayan-shooter.starts";
const NEXT_OBJECTIVE_DELAY = 1.2;
const REACH = 1.9;
const MAX_ALIVE = 40;
const MOST_AT_ONCE = 17;

/** Moving this far from where you stood counts as moving on. */
const CAMP_RADIUS = 14;
const CAMP_AFTER = 11;
const CAMP_FULL = 20;

const BOSS = "coloso";
const BOSS_FROM = 4;
const BOSS_EVERY = 5;
/** On the small summits these get up there, or reach it from below. */
const CLIMBERS: Record<string, number> = { puas: 4, ascua: 2, acechador: 2, astilla: 1.5, bombardero: 2, cria: 1.5, caldera: 0.2, escudo: 0.4 };

/** Each place plays the music of one of the three arenas. */
const REGIONS: Record<string, string> = { start: "great-plaza", structure4: "great-plaza", "great-plaza": "great-plaza", "west-lane": "great-plaza", ballcourt: "ballcourt", stairway: "ballcourt" };

const run = {
  theme: null as Theme | null,
  /** Ids of the waves so far, latest last. */
  past: [] as string[],
  waveAt: 0,
  /** Which act of the theme, since when, and whether everybody in it has come. Past the last one the wave is ending. */
  act: 0,
  actAt: 0,
  /** Bodies sent in this act. */
  sent: 0,
  full: false,
  groups: 0,
  /** The wave is beaten and the next one comes then. */
  restUntil: null as number | null,
  /** An objective was taken: the next wave is due. */
  due: false,
  /** Nobody new until then. */
  breathUntil: 0,
  lastEscort: -1,
  nextSpawnAt: 0,
  /** When the last objective was taken, and how long the night waits after that. */
  shardAt: 0,
  grace: 0,
  eclipse: 0,
  campAt: 0,
  camp: 0,
  objectiveAt: 0,
  /** Damage taken lately, fading. */
  pain: 0,
  hurtAt: 0,
  /** The coloso still to beat: the share of its health it has left. */
  boss: null as number | null,
  bossWave: -99,
  region: "great-plaza",
  /** On top of a structure. */
  high: false,
  checkAt: 0,
};
const camp = new Vector3();
const heading = new Vector3();
const toward = new Vector3();
/** The side of the map this wave comes from. */
const front = new Vector3(0, 0, -1);
const UP = new Vector3(0, 1, 0);
const minutes = () => clock.time / 60;
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const mix = (a: number, b: number, k: number) => a + (b - a) * clamp(k);
const alive = () => enemies.filter((e) => e.state !== "dying" && !e.passive);
const weightOf = (kind: string) => {
  const r = ROSTER.find((x) => x.kind === kind);
  return r ? r.weight / (r.pack ?? 1) : 0;
};

// ---------------------------------------------------------------- waves

/** What the last runs started with, so this one starts with something else. */
let starts: string[] = [];
function firstTheme(open: Theme[]) {
  try {
    starts = JSON.parse(localStorage.getItem(STARTS_KEY) ?? "[]") as string[];
  } catch {
    // Private window: it remembers until the page closes.
  }
  if (!Array.isArray(starts)) starts = [];
  const fresh = open.filter((t) => !starts.includes(t.id));
  const theme = any(fresh.length ? fresh : open);
  starts = [...starts, theme.id].slice(-REMEMBER_STARTS);
  try {
    localStorage.setItem(STARTS_KEY, JSON.stringify(starts));
  } catch {
    // As above.
  }
  return theme;
}

const any = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];
/** Not one of the last waves nor the rhythm of the last one, and sooner the ones this run has seen least. */
function nextTheme(): Theme {
  const open = THEMES.filter((t) => t.from <= minutes());
  if (!run.past.length) return firstTheme(open);
  const recent = run.past.slice(-REMEMBER);
  const fresh = open.filter((t) => !recent.includes(t.id));
  const other = fresh.filter((t) => t.tempo !== run.theme?.tempo);
  const from = other.length ? other : fresh;
  const times = (t: Theme) => run.past.filter((id) => id === t.id).length;
  const least = Math.min(...from.map(times));
  return any(from.filter((t) => times(t) === least));
}

function bossTheme(): Theme {
  const { escorts, ...theme } = BOSS_THEME;
  run.lastEscort = run.lastEscort < 0 ? Math.floor(Math.random() * escorts.length) : (run.lastEscort + 1) % escorts.length;
  return { ...theme, acts: escorts[run.lastEscort] };
}

function startWave() {
  const wave = useSurvival.getState().wave + 1;
  const bossDue = run.boss === null && minutes() >= BOSS_FROM && wave - run.bossWave >= BOSS_EVERY;
  if (bossDue) {
    run.boss = 1;
    run.bossWave = wave;
  }
  run.theme = bossDue ? bossTheme() : nextTheme();
  run.past.push(run.theme.id);
  run.waveAt = clock.time;
  run.due = false;
  run.restUntil = null;
  // The front: more or less where the player is going.
  front.copy(direction()).applyAxisAngle(UP, (Math.random() - 0.5) * 2.4);
  startAct(0);
  if (wave === 1) restock(0.8);
  if (wave % 2 === 0) hidePower(useSurvival.getState().objective?.place ?? "");
  const { id, name } = run.theme;
  setSurvival({ wave, waveName: name });
  emit("survival:wave", { wave, id, name });
  // The plain wave event, for the sounds that already listen to it.
  emit("arena:wave", { arena: run.region, wave, waves: wave + 1 });
}

function startAct(act: number) {
  run.act = act;
  run.actAt = clock.time;
  run.sent = run.groups = 0;
  run.full = false;
}

function setPace(pace: Pace) {
  if (useSurvival.getState().pace === pace) return;
  setSurvival({ pace });
  emit("survival:pace", { pace });
}

/** How the player is doing: under 1 they need air, over 1 they are bored. */
function mercy() {
  const v = useView.getState();
  if (v.health < 30 && v.armor < 15) return 0.6;
  if (run.pain > 45) return 0.8;
  return v.health > 60 && clock.time - run.hurtAt > 12 ? 1.25 : 1;
}

/** The weight of the crowd the moment asks for, and the most bodies. */
const wanted = () => Math.min(48, (7 + 3.4 * minutes()) * mercy() * (1 + run.eclipse * 0.6 + run.camp * 0.3) * (run.boss !== null && run.theme?.id !== BOSS_THEME.id ? 0.55 : 1));
function crowd(act: Act) {
  const usual = 4 + 1.6 * minutes() + run.eclipse * 3;
  // A big moment goes over the usual number, but not over what can be read on screen.
  return Math.min(MAX_ALIVE, Math.round(Math.max(usual, Math.min(MOST_AT_ONCE, usual * act.fill * 1.2))));
}

const recruitOf = (kind: string): Recruit | undefined => {
  const r = ROSTER.find((x) => x.kind === kind);
  return r && !exists(kind) ? ROSTER.find((x) => x.kind === r.standIn) : r;
};

/** Sit still and the mortars find you, and a summit brings the flyers, whatever the wave is about. */
function shares(act: Act): Record<string, number> {
  if (run.camp > 0.3 && Math.random() < 0.5) return { bombardero: 3, acechador: 2 };
  if (run.high && Math.random() < 0.3) return { puas: 1 };
  return act.who;
}
const early = (kind: string) => (run.camp > 0.3 && kind === "bombardero") || (run.high && kind === "puas");

/** One of these kinds that has room for one more. */
function recruit(who: Record<string, number>, crew: string[], most: number): Recruit | undefined {
  const fits = Object.entries(who).flatMap(([kind, share]) => {
    const r = recruitOf(kind);
    if (!r || !exists(r.kind) || minutes() < (early(r.kind) ? 0.4 : r.from)) return [];
    if (crew.filter((k) => k === r.kind).length + (r.pack ?? 1) > Math.round(mix(...r.most, minutes() / 10) * most)) return [];
    return [{ r, share: share * (run.high ? (CLIMBERS[r.kind] ?? 1) : 1) }];
  });
  let at = Math.random() * fits.reduce((n, f) => n + f.share, 0);
  return fits.find((f) => (at -= f.share) <= 0)?.r;
}
const everybody = Object.fromEntries(ROSTER.map((r) => [r.kind, r.share]));

/** Where the player is going, else where the objective is. */
function direction() {
  const { objective } = useSurvival.getState();
  heading.set(player.vel.x, 0, player.vel.z);
  if (heading.length() < 3) objective ? heading.copy(objective.pos).sub(player.pos).setY(0) : heading.set(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
  return heading.normalize();
}

/** Where group number `n` of an act comes from. */
function bearing(side: Side, n: number) {
  if (side === "ahead") return direction();
  const off = (Math.random() - 0.5) * 0.5;
  if (side === "behind") return toward.set(Math.sin(player.yaw), 0, Math.cos(player.yaw)).applyAxisAngle(UP, off * 2);
  const turn = { front: 0, back: Math.PI, flanks: n % 2 ? -Math.PI / 2 : Math.PI / 2, around: n * 2.4 }[side];
  return toward.copy(front).applyAxisAngle(UP, turn + off);
}

/** Sends the next group of this act, if there is room. */
function send(act: Act, crew: string[], room: number) {
  const where = { heading: bearing(act.side, run.groups), strict: true, range: act.range, rise: act.rise };
  const who = shares(act);
  const group: string[] = [];
  const join = (r: Recruit | undefined) => {
    for (let i = 0; r && i < (r.pack ?? 1) && group.length < room; i++) group.push(r.kind);
    return !!r;
  };
  if (act.lead) join(recruit({ [act.lead]: 1 }, crew, 1));
  // Shoulder to shoulder with its own kind, unless there is no more of it.
  const kind = recruit(who, crew, act.most ?? 1);
  while (group.length < Math.min(act.group, room)) {
    const now = [...crew, ...group];
    const r = (kind && recruit({ [kind.kind]: 1 }, now, act.most ?? 1)) ?? recruit(act.who, now, act.most ?? 1);
    if (!join(r)) break;
  }
  if (!group.length) join(recruit(everybody, crew, 1));
  // Nobody else may come right now: these are all there will be.
  if (!group.length) return -1;
  const came = arrive(group, act.form, where, run.region);
  if (came) run.groups++;
  return came;
}

/** The wave, act by act. */
function direct() {
  const theme = run.theme!;
  const crew = [...alive().map((e) => e.def.kind), ...onTheirWay.map((c) => c.kind)];
  const weight = crew.reduce((n, k) => n + weightOf(k), 0);
  const base = wanted();
  const boss = theme.id === BOSS_THEME.id;
  // A closed night, or a player who won't move, gets no breather.
  const relentless = run.eclipse > 0.6 || run.camp > 0.5;
  const last = theme.acts.length - 1;
  if (run.due && !boss && run.act < last && clock.time - run.waveAt > WAVE_LEAST) startAct(last);
  const act = theme.acts[run.act];
  const elapsed = clock.time - run.actAt;

  if (!act) {
    // The ending. It is over when almost nobody is left, and then it is quiet.
    if (run.restUntil === null) {
      const beaten = weight <= Math.max(3, base * 0.2);
      if (!beaten && theme.rest > 0 && elapsed < (run.due ? WAVE_TAIL / 2 : WAVE_TAIL)) return;
      run.restUntil = clock.time + (theme.rest === 0 ? 0 : relentless || run.due ? 2 : beaten ? theme.rest : 1);
      if (theme.rest > 0) setPace("breather");
    }
    if (clock.time >= run.restUntil) startWave();
    return;
  }

  const empty = act.fill === 0;
  const want = base * act.fill;
  const count = act.count && Math.round(mix(...act.count, minutes() / 10) * (relentless ? 1.5 : 1));
  const over = empty
    ? elapsed >= (relentless ? Math.min(3, act.lasts) : act.lasts)
    : elapsed >= act.lasts || (!act.steady && run.full && weight <= want * 0.25);
  if (over) {
    // The coloso's guard keeps coming until it falls.
    const again = boss && run.boss !== null && run.act === last;
    startAct(again ? 0 : run.act + 1);
    return;
  }
  setPace(empty ? "breather" : act.steady || !run.full ? "surge" : "peak");
  if (empty || clock.time < run.nextSpawnAt || clock.time < run.breathUntil || (run.full && !act.steady)) return;

  const room = Math.min(crowd(act) - crew.length, count ? count - run.sent : Infinity);
  if (room <= 0 || (!count && weight >= want)) {
    run.full = true;
    return;
  }
  const came = send(act, crew, room);
  if (came < 0 && !act.steady) run.full = true;
  run.sent += Math.max(0, came);
  run.nextSpawnAt = clock.time + (came > 0 ? act.gap / Math.min(1, mercy()) : came < 0 ? 0.5 : 0.1);
}

// ---------------------------------------------------------------- the coloso

const at = new Vector3();
function stepBoss() {
  const { boss } = useSurvival.getState();
  if (boss !== null) {
    const e = enemies.find((x) => x.id === boss);
    if (!e || e.state === "dying") return;
    run.boss = e.health / e.def.maxHealth;
    // Left behind: it sinks, and rises again near the player as hurt as it was.
    const gone = Math.hypot(e.pos.x - player.pos.x, e.pos.z - player.pos.z) > 65;
    if (!gone) e.memory.lostAt = clock.time;
    if (clock.time - (e.memory.lostAt ?? clock.time) < 3) return;
    emit("survival:boss", { enemy: e.id, pos: e.pos, risen: false });
    dismiss(e);
    setSurvival({ boss: null });
    return;
  }
  // It needs floor to stand on: not on the summits, nor inside.
  if (run.boss === null || run.high || isCovered(player.pos) || !findSpot(at, { heading: direction() })) return;
  const e = spawnEnemy(BOSS, at.x, at.y + 1.5, at.z, { arena: run.region, yaw: Math.atan2(at.x - player.pos.x, at.z - player.pos.z) });
  e.health = e.def.maxHealth * run.boss;
  e.phase = run.boss < 0.34 ? 3 : run.boss < 0.67 ? 2 : 1;
  setSurvival({ boss: e.id });
  emit("survival:boss", { enemy: e.id, pos: e.pos, risen: true });
}

on("enemy:died", ({ enemy, pos }) => {
  if (enemy !== useSurvival.getState().boss) return;
  run.boss = null;
  run.bossWave = useSurvival.getState().wave;
  setSurvival({ boss: null });
  // What it was worth: a power and everything full, in a ring around where it fell.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    at.set(pos.x + Math.cos(a) * 2.5, pos.y, pos.z + Math.sin(a) * 2.5);
    at.y = groundY(at.x, at.z, pos.y + 2) ?? pos.y;
    dropPickup(i % 2 ? "health" : "ammo", i % 2 ? 15 : 0.15, at, 30);
  }
  dropPickup("jaguar", 1, pos, 30);
});

// ---------------------------------------------------------------- objectives

/** Seconds the night waits after an objective appears: enough for the walk, less as the run goes on. */
const graceFor = (o: Objective) => mix(24, 12, minutes() / 10) + o.pos.distanceTo(player.pos) / 7;

function appear() {
  const objective = nextObjective();
  run.grace += graceFor(objective);
  setGuide(objective.pos);
  setSurvival({ objective });
  emit("survival:objective", { objective });
}

function take(o: Objective) {
  // Something of everything, and a lot of one thing.
  giveAmmo(0.2);
  giveHealth(20);
  run.shardAt = clock.time;
  run.grace = 0;
  if (o.reward === "power") startPower(o.power!);
  else if (o.reward === "calm") {
    // The sun comes out for a moment: it burns what is near and the night waits.
    explode(player.pos, 32, 190, "sun", 8);
    run.grace = 20;
  } else {
    const used = o.reward === "ammo" ? giveAmmo(1) : o.reward === "health" ? giveHealth(100) : giveArmor(100);
    emit("pickup:taken", { kind: o.reward, amount: used, pos: o.pos });
  }
  setGuide(null);
  setSurvival({ objective: null, shards: useSurvival.getState().shards + 1 });
  emit("survival:taken", { objective: o });
  run.objectiveAt = clock.time + NEXT_OBJECTIVE_DELAY;
  // It buys a breath and supplies, and the next wave is not far.
  run.due = true;
  run.breathUntil = clock.time + (o.reward === "calm" ? 7 : 2.5);
  restock(Math.max(0.25, 0.8 - minutes() * 0.05));
}

function stepObjective() {
  const { objective: o } = useSurvival.getState();
  if (!o) {
    if (clock.time >= run.objectiveAt) appear();
    return;
  }
  const p = player.pos;
  if (Math.hypot(o.pos.x - p.x, o.pos.z - p.z) < REACH && Math.abs(o.pos.y + PLAYER_FEET - p.y) < 2.2) take(o);
}

// ---------------------------------------------------------------- pressure

function stepPressure(dt: number) {
  const before = useSurvival.getState();
  run.pain *= Math.exp(-dt / 6);

  const was = run.eclipse;
  run.eclipse = clamp((clock.time - run.shardAt - run.grace) / mix(55, 35, minutes() / 10));
  const level = (n: number) => Math.floor(n * 4);
  if (level(run.eclipse) > level(was)) emit("survival:eclipse", { level: level(run.eclipse) });
  const eclipse = Math.round(run.eclipse * 50) / 50;
  if (eclipse !== before.eclipse) setSurvival({ eclipse });

  if (holding() || Math.hypot(player.pos.x - camp.x, player.pos.z - camp.z) > CAMP_RADIUS) {
    camp.copy(player.pos);
    run.campAt = clock.time;
  }
  run.camp = clamp((clock.time - run.campAt - CAMP_AFTER) / CAMP_FULL);
  const camping = run.camp > 0;
  if (camping !== before.camping) {
    setSurvival({ camping });
    emit("survival:camping", { camping });
  }

  const late = Math.min(6, Math.max(0, minutes() - 10) * 0.5);
  // Under zero there are fewer at a time than the usual four: the first minutes, and when the player is in trouble.
  setPressure(Math.min(4, minutes() * 0.6 - 1.5) + late + run.eclipse * 2 + run.camp * 2 + (run.theme?.bold ?? 0) - (mercy() < 1 ? 1 : 0));
  setScarcity(Math.max(run.eclipse, run.camp));
  enemyRules.pace = (1 + Math.min(0.25, minutes() * 0.02) + run.eclipse * 0.1) * (run.theme?.haste ?? 1);
}

/** Twice a second: who has been left behind, and whose music this is. */
function tidy() {
  if (clock.time < run.checkAt) return;
  run.checkAt = clock.time + 0.5;
  const place = placeAt(player.pos);
  const region = place ? (REGIONS[place.id] ?? "acropolis") : run.region;
  run.region = region;
  run.high = !!place?.top;
  const indoors = isCovered(player.pos);
  for (const e of [...enemies]) {
    e.arena = region;
    if (e.passive || e.state !== "active" || e.def.kind === BOSS) continue;
    const dist = Math.hypot(e.pos.x - player.pos.x, e.pos.z - player.pos.z);
    // Flyers can't come in: outside they would only wait.
    if (indoors && e.def.flying && dist > 20) {
      dismiss(e);
      continue;
    }
    const left = dist > 75 || (dist > 42 && !lineOfSight(player.pos, at.copy(e.pos).setY(e.pos.y + 1)));
    e.memory.behind = left ? (e.memory.behind ?? 0) + 1 : 0;
    if (e.memory.behind < 3) continue;
    e.memory.behind = 0;
    bringBack(e, direction());
  }
  const { wave, pace, eclipse } = useSurvival.getState();
  const remaining = alive().length;
  const waves = pace === "peak" || eclipse > 0.5 ? wave : wave + 1;
  const now = useView.getState().arena;
  if (!wave || (now && now.id === region && now.wave === wave && now.waves === waves && now.remaining === remaining)) return;
  setView({ arena: { id: region, wave, waves, remaining } });
}

on("player:hurt", ({ amount }) => {
  if (useSurvival.getState().powers.some((p) => p.kind === "jade")) return;
  run.pain += amount;
  run.hurtAt = clock.time;
});
on("player:died", () => {
  const { wave, shards, xp } = useSurvival.getState();
  const result = finishRun({ time: clock.time, wave, kills: useView.getState().kills, shards, xp });
  emit("survival:over", { result });
});

export const encounterSystem: System = {
  reset() {
    Object.assign(run, {
      theme: null, past: [], waveAt: 0, act: 0, actAt: 0, sent: 0, full: false, groups: 0, restUntil: null, due: false, breathUntil: 0, lastEscort: -1, nextSpawnAt: 0, shardAt: 0, grace: 0, eclipse: 0, campAt: 0, camp: 0,
      objectiveAt: 1, pain: 0, hurtAt: 0, boss: null, bossWave: -99, region: "great-plaza", high: false, checkAt: 0,
    });
    forgetArrivals();
    camp.copy(player.pos);
    resetObjectives();
    resetSurvival();
    setView({ arena: null });
    powerSystem.reset?.();
    setNavArea(
      [BOUNDS.minX, 0, BOUNDS.minZ, BOUNDS.maxX, 0, BOUNDS.maxZ],
      // Under Temple 16: the tunnel and Rosalila's chamber.
      rosalilaHoles(),
    );
  },
  step(dt) {
    powerSystem.step?.(dt);
    stepObjective();
    stepChain();
    const { wave } = useSurvival.getState();
    if (wave === 0 ? clock.time >= FIRST_WAVE_AT : clock.time - run.waveAt > WAVE_TIME) startWave();
    stepPressure(dt);
    tidy();
    if (!useSurvival.getState().wave) return;
    direct();
    stepArrivals();
    stepBoss();
    stepMissions(dt);
  },
};
