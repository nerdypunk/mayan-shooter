// Makes the synthesized sounds and the music off the main thread. One track at a time: each is asked
// for by name shortly before its fight.
import { bakeSound, SOUNDS } from "./sounds";
import { bakeCalm, bakeDrop, bakeStem, STEM_NAMES, type Stem, type TrackName } from "./score";
import type { Samples } from "./dsp";

export type BakedMusic =
  | { loop: "calm"; channels: Samples[] }
  | { loop: "drop"; channels: Samples[] }
  | { loop: Stem; track: TrackName; channels: Samples[] };
export type Baked = { sound: string; takes: Samples[] } | BakedMusic;
const send = (b: Baked, arrays: Samples[]) => self.postMessage(b, { transfer: arrays.map((a) => a.buffer) });

function track(name: TrackName) {
  for (const loop of STEM_NAMES) {
    const channels = bakeStem(name, loop);
    send({ loop, track: name, channels }, channels);
  }
}

for (const sound of Object.keys(SOUNDS)) {
  const takes = bakeSound(sound);
  send({ sound, takes }, takes);
}
for (const [loop, make] of [["calm", bakeCalm], ["drop", bakeDrop]] as const) {
  const channels = make();
  send({ loop, channels }, channels);
}
self.onmessage = (e: MessageEvent<TrackName>) => track(e.data);
