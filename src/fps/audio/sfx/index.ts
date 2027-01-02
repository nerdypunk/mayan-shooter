import type { SoundRegistry } from "../types";

export const SFX: SoundRegistry = {};
const takes = import.meta.glob<string>("./bank/*.ogg", { eager: true, import: "default", query: "?url" });
for (const [path, url] of Object.entries(takes)) {
  const name = path.slice("./bank/".length, path.lastIndexOf("-"));
  const sound = SFX[name] ??= { files: [] };
  sound.files.push(url);
  if (name.startsWith("ambient.")) Object.assign(sound, { loop: true, vary: 0, priority: 0 });
  // One roll at a time, not a loop.
  if (name === "ambient.thunder") Object.assign(sound, { loop: false, vary: .06, priority: 2, max: 2, gap: 2 });
  if (name.startsWith("coloso.")) Object.assign(sound, { reach: 48, priority: 3, max: 2 });
  if (name.startsWith("cria.")) Object.assign(sound, { reach: 10, max: 2, gap: .14 });
  if (name.startsWith("sacerdote.")) Object.assign(sound, { reach: 24 });
  if (name.endsWith(".windup")) Object.assign(sound, { db: 5, reach: Math.max(20, sound.reach ?? 0) });
  if (/\.attack\.raise$/.test(name)) Object.assign(sound, { reach: 40, priority: 3, max: 2 });
  if (/^(descarnado|guerrero|sacerdote)\.step$/.test(name)) Object.assign(sound, { priority: 0, max: 3, gap: .09, reach: 8, vary: .07 });
  if (name.startsWith("xp.")) Object.assign(sound, { bus: "player", max: 2, priority: 1, vary: .055 });
  if (name === "hit.kill") Object.assign(sound, { gap: .04, max: 3, priority: 2, vary: .065 });
  if (name === "explosion") Object.assign(sound, { reach: 27, max: 3 });
  if (name === "jaguar.fire") sound.db = 2.5;
  if (name === "bullet.whiz") Object.assign(sound, { priority: 2, max: 2, gap: .12 });
  if (name === "hit.ricochet") Object.assign(sound, { max: 1, gap: .8 });
  if (name.startsWith("shell.")) Object.assign(sound, { priority: 0, max: 3, gap: .11, vary: .06 });
}

export const originals = Object.keys(SFX);
SFX["player.step"] = SFX["player.step.stone"];
// Air past the ears while a blast carries the player.
SFX["player.rush"] = { ...SFX["ambient.wind"], db: 4, priority: 2, max: 1 };
SFX["hit.world"] = SFX["hit.stone"];
// Until it has a voice of its own.
for (const name of originals)
  if (name.startsWith("invocador.")) SFX[name.replace("invocador", "sacerdote")] ??= SFX[name];
const materials = {
  descarnado: "bone", guerrero: "bone", sacerdote: "bone",
  ascua: "flesh", astilla: "wood", puas: "flesh", caldera: "stone", cria: "flesh",
  acechador: "flesh", escudo: "armor", bombardero: "flesh", invocador: "wood", coloso: "stone",
};
for (const [kind, material] of Object.entries(materials)) {
  SFX[`${kind}.impact`] = { files: SFX[`hit.${material}`].files, max: 2, gap: .075, priority: 0 };
}
// Until the warrior has a voice of its own.
for (const what of ["spawn", "alert", "idle", "windup", "attack", "hurt", "stagger", "death"])
  SFX[`guerrero.${what}`] ??= SFX[`acechador.${what}`];
// Until it has a voice of its own in the bank.
for (const call of ["spawn", "alert", "idle", "windup", "attack", "hurt", "stagger", "death"])
  SFX[`descarnado.${call}`] ??= SFX[`invocador.${call}`];
