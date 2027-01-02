import { Mixer } from "../mixer";
import { SFX } from "./index";

export function combat() {
  const events = [];
  const play = (at, name, pan, distance, duck) => events.push({ at, name, options: { pan, distance, duck } });
  play(0, "ambient.night", 0, 4);
  play(0, "ambient.fire", .7, 8);
  play(.02, "jaguar.switch");
  for (let i = 0; i < 5; i++) play(.05 + i * .225, "player.step.stone");
  play(.32, "ascua.alert", -.6, 10);
  play(1, "ascua.windup", -.3, 6);
  play(1.46, "ascua.attack", .16, 3);
  play(1.57, "jaguar.fire", undefined, undefined, .5);
  play(1.62, "hit.flesh", .25, 4);
  play(1.62, "hit.kill");
  play(1.62, "xp.crush");
  play(1.65, "ascua.death", .22, 4);
  play(2.5, "shell.hull.stone", .35);
  play(2.03, "astilla.alert", .73, 11);
  play(2.11, "cria.alert", -.62, 7);
  play(2.25, "cria.alert", -.4, 6);
  play(2.57, "serpiente.switch");
  play(2.84, "serpiente.start");
  for (let i = 0; i < 21; i++) {
    play(2.84 + i * .077, "serpiente.fire", undefined, undefined, .12);
    play(2.88 + i * .077, i < 5 ? "hit.wood" : i < 15 ? "hit.stone" : "hit.armor", .69 - i * .063, 7);
  }
  for (let i = 0; i < 12; i++) play(3.33 + i * .13, "shell.brass.stone", .2 + (i % 3) * .12);
  play(3.3, "bullet.whiz", -.7, 2);
  play(3.95, "hit.ricochet", .3, 8);
  play(3.14, "astilla.death", .66, 9);
  play(3.42, "cria.death", .31, 6);
  for (const at of [3.14, 3.42, 3.65, 3.88, 4.23]) {
    play(at, "hit.kill");
    play(at, at >= 4.2 ? "xp.rampage" : at >= 3.4 ? "xp.chain" : "xp.crush");
  }
  play(3.85, "escudo.hurt", -.51, 6);
  play(4.6, "serpiente.stop");
  play(4.67, "escudo.stagger", -.42, 5);
  play(4.92, "player.jump");
  play(5.27, "finisher.start");
  play(5.446, "finisher.hit", undefined, undefined, .5);
  play(5.5, "escudo.death", -.1, 3);
  play(6.16, "pickup.health");
  play(6.39, "coloso.alert", .32, 14);
  play(7.12, "eclipse.switch");
  play(7.54, "coloso.windup", .19, 10);
  play(8.48, "eclipse.fire", undefined, undefined, .35);
  play(8.72, "explosion", .08, 9, .4);
  play(8.84, "coloso.death", .14, 10);
  play(10.6, "arena.clear");
  return events;
}

export async function mix(events, seconds, load, setup) {
  const ctx = new OfflineAudioContext(2, seconds * 48000, 48000);
  const mixer = new Mixer(ctx);
  setup?.(mixer);
  await Promise.all([...new Set(events.map(e => e.name))].map(async name => {
    const takes = await Promise.all(SFX[name].files.map(load));
    mixer.addRecording(name, takes, SFX[name]);
  }));
  const frames = new Map();
  for (const event of events.sort((a, b) => a.at - b.at)) {
    const tick = Math.floor(event.at * 60);
    if (!frames.has(tick)) frames.set(tick, []);
    frames.get(tick).push(event);
  }
  let max = 0;
  const counts = {};
  for (const [tick, frame] of frames) {
    ctx.suspend(tick / 60).then(() => {
      for (const { name, options, at } of frame) {
        if (mixer.play(name, options, at)) counts[name] = (counts[name] ?? 0) + 1;
      }
      max = Math.max(max, mixer.voices);
      ctx.resume();
    });
  }
  mixer.volume.gain.setValueAtTime(1, seconds - .65);
  mixer.volume.gain.linearRampToValueAtTime(0, seconds);
  return { buffer: await ctx.startRendering(), counts, max };
}
