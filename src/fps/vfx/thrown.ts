// Thrown by their own blast: soot and grit rolling out from under the feet, a few dying embers, dust where they come down.
import { MathUtils, Vector3 } from "three";
import { on } from "../core/events";
import { player, PLAYER_FEET } from "../player/player";
import { puffs } from "./puffs";

const SOOT = ["#17110e", "#241a14", "#0f0c0b"];
const HEAVY = 12;
const at = new Vector3();
const vel = new Vector3();

/** A low ring rolling outwards. */
function ring(center: Vector3, count: number, speed: number, size: number, alpha: number) {
  for (let i = 0; i < count; i++) {
    const a = ((i + Math.random()) / count) * Math.PI * 2;
    vel.set(Math.cos(a), 0.05 + Math.random() * 0.16, Math.sin(a)).multiplyScalar(speed * (0.6 + Math.random() * 0.5));
    at.copy(center).addScaledVector(vel, 0.05);
    puffs.add(at, vel, size * (0.7 + Math.random() * 0.6), SOOT[i % SOOT.length], 0, 0.9 + Math.random() * 0.5, alpha);
  }
}

on("player:thrown", ({ point, power }) => {
  ring(point, 14, 11 * power, 0.75, 0.75);
  for (let i = 0; i < 12; i++) {
    vel.randomDirection().multiplyScalar(4 + Math.random() * 5);
    vel.y = Math.abs(vel.y) * 0.8;
    puffs.add(at.copy(point), vel, 0.035 + Math.random() * 0.03, "#8a2a08", 0.8, 0.5 + Math.random() * 0.5, 0.9);
  }
});
on("player:land", ({ speed }) => {
  if (!player.thrown || speed < HEAVY) return;
  const weight = MathUtils.clamp((speed - HEAVY) / 10, 0.3, 1);
  ring(at.copy(player.pos).setY(player.pos.y - PLAYER_FEET + 0.12).clone(), 10, 6 * weight + 2, 0.5, 0.6);
});
