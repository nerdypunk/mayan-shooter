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
import type { Enemy } from "../enemies/types";
import { dropPickup } from "../pickups/pickups";
import { powerSystem, startPower } from "../pickups/powers";
import { giveArmor, giveHealth, player, PLAYER_FEET } from "../player/player";
import { giveAmmo } from "../weapons/arsenal";
import { rosalilaHoles } from "../../world/buildGreybox";
import { BOUNDS } from "../../world/siteData";
import { holding, stepMissions } from "./missions";
import { nextObjective, resetObjectives } from "./objectives";
import { BOSS_THEME, ROSTER, THEMES, type Recruit, type Theme } from "./roster";
import { stepChain } from "./score";
import { arrive, bringBack, findSpot } from "./spawner";
import { hidePower, restock } from "./supplies";
import { finishRun, resetSurvival, setSurvival, useSurvival, type Objective, type Pace } from "./survival";

const FIRST_WAVE_AT = 2.5;
/** An objective nobody fetches doesn't hold the next wave back for longer than this. */
const WAVE_TIME = 100;
const NEXT_OBJECTIVE_DELAY = 1.2;
const REACH = 1.9;
const MAX_ALIVE = 40;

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
  waveAt: 0,
  paceAt: 0,
  /** When the current peak or breather ends. */
  paceEnds: 0,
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
const minutes = () => clock.time / 60;
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const mix = (a: number, b: number, k: number) => a + (b - a) * clamp(k);
const alive = () => enemies.filter((e) => e.state !== "dying" && !e.passive);
const weightOf = (kind: string) => {
  const r = ROSTER.find((x) => x.kind === kind);
  return r ? r.weight / (r.pack ?? 1) : 0;
};

// ---------------------------------------------------------------- waves

function startWave(taken: boolean) {
  const wave = useSurvival.getState().wave + 1;
  const open = THEMES.filter((t) => t !== run.theme && ROSTER.find((r) => r.kind in t.more)!.from <= minutes());
  const bossDue = run.boss === null && minutes() >= BOSS_FROM && wave - run.bossWave >= BOSS_EVERY;
  if (bossDue) {
    run.boss = 1;
    run.bossWave = wave;
  }
  run.theme = run.boss !== null ? BOSS_THEME : wave === 1 ? THEMES[0] : (open[Math.floor(Math.random() * open.length)] ?? THEMES[0]);
  run.waveAt = clock.time;
  // Taking an objective buys a breath; being overrun doesn't.
  if (taken) setPace("breather", 2.5);
  if (taken || wave === 1) restock(Math.max(0.25, 0.8 - minutes() * 0.05));
  if (wave % 2 === 0) hidePower(useSurvival.getState().objective?.place ?? "");
  setSurvival({ wave, waveName: run.theme.name });
  emit("survival:wave", { wave, name: run.theme.name });
  // The plain wave event, for the sounds that already listen to it.
  emit("arena:wave", { arena: run.region, wave, waves: wave + 1 });
}

function setPace(pace: Pace, seconds = Infinity) {
  run.paceEnds = clock.time + seconds;
  run.paceAt = clock.time;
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

/** The weight of the crowd to aim for, and the most bodies. */
const wanted = () => Math.min(48, (7 + 3.4 * minutes()) * (run.theme?.size ?? 1) * mercy() * (1 + run.eclipse * 0.6 + run.camp * 0.3));
const crowd = () => Math.min(MAX_ALIVE, Math.round(4 + 1.6 * minutes() + run.eclipse * 3));

function recruit(crew: Enemy[]): Recruit | undefined {
  const fits = ROSTER.map((r) => {
    const camped = run.camp > 0.3;
    // Sit still and the mortars find you, and a summit brings the flyers, however early it is.
    const from = (camped && r.kind === "bombardero") || (run.high && r.kind === "puas") ? 0.4 : r.from;
    const same = crew.filter((e) => e.def.kind === r.kind).length;
    if (minutes() < from || same + (r.pack ?? 1) > Math.round(mix(...r.most, minutes() / 10))) return { r, share: 0 };
    const hunter = r.kind === "bombardero" ? 5 : r.kind === "acechador" ? 3 : 1;
    return { r, share: r.share * (run.theme?.more[r.kind] ?? 1) * (camped ? hunter : 1) * (run.high ? (CLIMBERS[r.kind] ?? 1) : 1) };
  });
  let at = Math.random() * fits.reduce((n, f) => n + f.share, 0);
  return fits.find((f) => f.share > 0 && (at -= f.share) <= 0)?.r;
}

/** Where the player is going, else where the objective is. */
function direction() {
  const { objective } = useSurvival.getState();
  heading.set(player.vel.x, 0, player.vel.z);
  if (heading.length() < 3) objective ? heading.copy(objective.pos).sub(player.pos).setY(0) : heading.set(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
  return heading.normalize();
}

function direct() {
  const { pace } = useSurvival.getState();
  const crew = alive();
  const weight = crew.reduce((n, e) => n + weightOf(e.def.kind), 0);
  const want = wanted();
  // A closed night, or a player who won't move, gets no breather.
  const relentless = run.eclipse > 0.6 || run.camp > 0.5;
  if (pace === "surge" && weight >= want * 0.9) setPace("peak", mix(12, 24, minutes() / 10));
  else if (pace === "peak" && clock.time >= run.paceEnds) relentless ? setPace("peak", 5) : setPace("breather", 9);
  else if (pace === "breather" && (clock.time >= run.paceEnds || (clock.time > run.paceAt + 4 && weight < want * 0.35) || (relentless && clock.time > run.paceAt + 2.5))) setPace("surge");

  const now = useSurvival.getState().pace;
  if (now === "breather" || clock.time < run.nextSpawnAt || crew.length >= crowd() || weight >= want * (now === "peak" ? 0.8 : 1)) return;
  const r = recruit(crew);
  if (!r) return;
  const came = arrive(r.kind, Math.min(r.pack ?? 1, MAX_ALIVE - crew.length), direction(), run.region);
  const gap = mix(0.6, 0.18, minutes() / 7) / Math.min(1, mercy());
  run.nextSpawnAt = clock.time + (came ? gap : 0.1);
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
  if (run.boss === null || run.high || isCovered(player.pos) || !findSpot(at, direction())) return;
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
  startWave(true);
  if (o.reward === "calm") setPace("breather", 7);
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
  setPressure(Math.min(4, minutes() * 0.6 - 1.5) + late + run.eclipse * 2 + run.camp * 2 - (mercy() < 1 ? 1 : 0));
  setScarcity(Math.max(run.eclipse, run.camp));
  enemyRules.pace = 1 + Math.min(0.25, minutes() * 0.02) + run.eclipse * 0.1;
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
      theme: null, waveAt: 0, paceAt: 0, paceEnds: 0, nextSpawnAt: 0, shardAt: 0, grace: 0, eclipse: 0, campAt: 0, camp: 0,
      objectiveAt: 1, pain: 0, hurtAt: 0, boss: null, bossWave: -99, region: "great-plaza", high: false, checkAt: 0,
    });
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
    if (wave === 0 ? clock.time >= FIRST_WAVE_AT : clock.time - run.waveAt > WAVE_TIME) startWave(false);
    stepPressure(dt);
    tidy();
    if (!useSurvival.getState().wave) return;
    direct();
    stepBoss();
    stepMissions(dt);
  },
};
