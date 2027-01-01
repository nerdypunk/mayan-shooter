// Makes every sound and music loop off the main thread, once per page load.
import { bakeSound, SOUNDS } from "./sounds";
import { bakeStem, STEM_NAMES, type Stem } from "./score";
import type { Samples } from "./dsp";

export type Baked = { sound: string; takes: Samples[] } | { stem: Stem; channels: Samples[] };
const send = (b: Baked, arrays: Samples[]) => self.postMessage(b, { transfer: arrays.map((a) => a.buffer) });

for (const sound of Object.keys(SOUNDS)) {
  const takes = bakeSound(sound);
  send({ sound, takes }, takes);
}
for (const stem of STEM_NAMES) {
  const channels = bakeStem(stem);
  send({ stem, channels }, channels);
}
