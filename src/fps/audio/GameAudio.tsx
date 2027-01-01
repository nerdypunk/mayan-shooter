// Turns game events into sounds. Placeholder set.
import { useEffect } from "react";
import { on } from "../core/events";
import { hiss, tone, unlockAudio } from "./synth";

export function GameAudio() {
  useEffect(() => {
    window.addEventListener("pointerdown", unlockAudio);
    window.addEventListener("keydown", unlockAudio);
    const off = [
      on("weapon:fired", () => {
        hiss(5200, 300, { length: 0.14, volume: 0.35 });
        tone(190, 45, { length: 0.1, volume: 0.35, type: "triangle" });
      }),
      on("weapon:dry", () => tone(900, 700, { length: 0.03, volume: 0.12 })),
      on("weapon:switched", () => hiss(1800, 900, { length: 0.06, volume: 0.15, filter: "bandpass" })),
      on("hit:enemy", ({ killed }) => tone(killed ? 520 : 1250, killed ? 130 : 1000, { length: killed ? 0.2 : 0.045, volume: 0.13 })),
      on("hit:world", () => hiss(2600, 700, { length: 0.05, volume: 0.05, filter: "bandpass" })),
      on("enemy:attack", () => hiss(900, 200, { length: 0.16, volume: 0.2, filter: "bandpass" })),
      on("explosion", () => hiss(1200, 40, { length: 0.7, volume: 0.6 })),
      on("player:hurt", () => tone(170, 60, { length: 0.18, volume: 0.3, type: "sawtooth" })),
      on("player:died", () => tone(220, 30, { length: 1, volume: 0.3, type: "sawtooth" })),
      on("player:jump", ({ double }) => tone(double ? 260 : 180, double ? 420 : 260, { length: 0.1, volume: 0.07, type: "triangle" })),
      on("player:land", ({ speed }) => hiss(420, 80, { length: 0.12, volume: Math.min(0.35, speed * 0.02) })),
      on("player:step", () => hiss(650, 180, { length: 0.05, volume: 0.07 })),
      on("pickup:taken", () => [0, 0.07].forEach((delay, i) => tone(520 + i * 260, 540 + i * 260, { length: 0.09, volume: 0.12, delay }))),
      on("arena:locked", () => tone(85, 60, { length: 0.9, volume: 0.3, type: "sawtooth" })),
      on("arena:cleared", () => [0, 0.13, 0.26].forEach((delay, i) => tone([330, 440, 660][i], [330, 440, 660][i], { length: 0.3, volume: 0.14, delay }))),
    ];
    return () => {
      off.forEach((f) => f());
      window.removeEventListener("pointerdown", unlockAudio);
      window.removeEventListener("keydown", unlockAudio);
    };
  }, []);
  return null;
}
