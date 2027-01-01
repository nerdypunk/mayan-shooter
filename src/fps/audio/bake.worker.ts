import { bakeSound, SOUNDS } from "./sounds";
import type { Samples } from "./dsp";

export type Baked = { sound: string; takes: Samples[] };
for (const sound of Object.keys(SOUNDS)) {
  const takes = bakeSound(sound);
  self.postMessage({ sound, takes }, { transfer: takes.map(a => a.buffer) });
}
