import { SFX, originals } from "../index";
import { combat, mix } from "../scene";
import { Music } from "../../music";
import { bakeStem, STEM_NAMES } from "../../score";

function fullScore(mixer) {
  const music = new Music(mixer, () => {});
  mixer.music.gain.value = 1.7;
  for (const loop of STEM_NAMES) {
    music.add({ loop, track: "plaza", channels: bakeStem("plaza", loop) });
  }
  music.setLevel(3);
}

function crowd() {
  const events = [];
  const kinds = originals.filter(name => name.endsWith(".windup")).map(name => name.split(".")[0]);
  if (kinds.length !== 10) throw Error("Expected ten species");
  for (let i = 0; i < 40; i++) {
    const kind = kinds[i % kinds.length];
    const options = { pan: Math.sin(i * 1.4) * .85, distance: 2 + (i * 17) % 29 };
    for (let wave = 0; wave < 3; wave++) {
      const time = wave * 2.4 + i * .026;
      for (const [d, action] of [[0, "windup"], [.72, "attack"], [.89, "impact"], [1, wave === 2 ? "death" : "hurt"]]) {
        events.push({ at: time + d, name: `${kind}.${action}`, options });
      }
    }
  }
  for (let i = 0; i < 100; i++) {
    const at = .05 + i * .07;
    events.push({ at, name: "serpiente.fire", options: { duck: .12 } });
    events.push({ at: at + .02, name: "hit.enemy", options: {} });
    if (i % 4 === 0) events.push({ at, name: "player.step", options: {} });
    if (i % 9 === 0) events.push({ at, name: "explosion", options: { distance: 8, pan: .4, duck: .4 } });
  }
  return events;
}

export async function verify(save) {
  const ctx = new OfflineAudioContext(1, 1, 48000);
  const files = new Map();
  const urls = new Set(Object.values(SFX).flatMap(def => def.files));
  const queue = [...urls];
  await Promise.all(Array.from({ length: 12 }, async () => {
    while (queue.length) {
      const url = queue.pop();
      const response = await fetch(url);
      if (!response.ok) throw Error(url);
      const b = await ctx.decodeAudioData(await response.arrayBuffer());
      if (!b.length || b.numberOfChannels !== 1) throw Error(url);
      files.set(url, b);
    }
  }));
  const report = { decoded: files.size };
  for (const [name, events, duration] of [["combat", combat(), 14], ["crowd", crowd(), 9]]) {
    const { buffer, max, counts } = await mix(events, duration, url => files.get(url), name === "crowd" ? fullScore : null);
    const a = buffer.getChannelData(0), b = buffer.getChannelData(1);
    const stereo = new Float32Array(a.length * 2);
    let peak = 0;
    for (let i = 0; i < a.length; i++) {
      stereo[2*i] = a[i];
      stereo[2*i+1] = b[i];
      peak = Math.max(peak, Math.abs(a[i]), Math.abs(b[i]));
    }
    const shots = counts["serpiente.fire"];
    if (max > 48 || shots !== events.filter(e => e.name === "serpiente.fire").length || !(peak > 0 && peak < 1)) {
      throw Error(`${name}: ${max} voices, ${shots} rounds, peak ${peak}`);
    }
    if (save) await save(name, stereo);
    report[name] = { max, shots, peak, requested: events.length, played: Object.values(counts).reduce((a,b) => a+b,0) };
  }
  return report;
}
