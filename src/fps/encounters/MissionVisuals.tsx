// Draws the mission that is on (missions.ts): its totems, brazier or pyre, the fire and smoke over it, and the
// trail the marked beast leaves. Reads `mission` every frame and never writes to it.
import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { addEmitter, playSound } from "../audio/live";
import { on } from "../core/events";
import { groundY } from "../core/physics";
import { clock, FRAME } from "../core/system";
import { addLight, flashLight, removeLight, type Light } from "../lighting/lights";
import { player } from "../player/player";
import { puffs } from "../vfx/Vfx";
import { boneMaterial, brazierGeometry, flame, groundMark, pyreGeometry, shardGeometry, smokeColumn, totemGeometry } from "./missionModels";
import { HOLD, HOLD_RADIUS, mission, useMission, type Mission } from "./missions";

const RISE = 1.3;
const RITE_RADIUS = 3.6;
const SMOKE_HEIGHT = 46;
const smooth = (k: number) => { const c = Math.max(0, Math.min(1, k)); return c * c * (3 - 2 * c); };
const spot = new THREE.Vector3();

/** What every kind of site shares: comes out of the ground, burns, and goes back under when it is over. */
function makeSite(m: Mission) {
  const group = new THREE.Group();
  const bones = boneMaterial();
  const solid: { mesh: THREE.Mesh; id: number; height: number; mat: ReturnType<typeof boneMaterial> }[] = [];
  const flames: (ReturnType<typeof flame> & { size: number })[] = [];
  const lights: Light[] = [];
  const marks: ReturnType<typeof groundMark>[] = [];
  const stone = (geometry: THREE.BufferGeometry, pos: THREE.Vector3, yaw: number, height: number, id = 0) => {
    const mat = id ? boneMaterial() : bones;
    const mesh = new THREE.Mesh(geometry, mat.material);
    mesh.position.copy(pos);
    mesh.rotation.y = yaw;
    solid.push({ mesh, id, height, mat });
    group.add(mesh);
  };
  const burn = (x: number, y: number, z: number, size: number) => {
    const f = { ...flame(flames.length * 0.37 + 0.11), size };
    f.mesh.position.set(m.pos.x + x, m.pos.y + y, m.pos.z + z);
    flames.push(f);
    group.add(f.mesh);
  };
  const shine = (y: number, intensity: number, radius: number, color = "#ff6a24") => lights.push(addLight({ pos: spot.copy(m.pos).setY(m.pos.y + y), color, intensity, radius }));
  const smoke = smokeColumn(m.kind === "totems" ? 0.25 : 1);
  smoke.mesh.position.copy(m.pos);
  smoke.mesh.scale.set(15, SMOKE_HEIGHT, 1);
  group.add(smoke.mesh);
  const toPlayer = Math.atan2(player.pos.x - m.pos.x, player.pos.z - m.pos.z);

  if (m.kind === "totems") {
    for (const [i, t] of m.totems.entries()) {
      stone(totemGeometry(m.id * 3 + i), t.pos, Math.atan2(player.pos.x - t.pos.x, player.pos.z - t.pos.z), 1.4, t.id);
      lights.push(addLight({ pos: spot.copy(t.pos).setY(t.pos.y + 2.2), color: "#ff3a14", intensity: 0.9, radius: 6 }));
    }
  } else if (m.kind === "brazier") {
    stone(brazierGeometry(), m.pos, toPlayer, 0.8);
    burn(0, 0.95, 0, 1.9);
    burn(0.13, 0.98, 0.1, 1.35);
    burn(-0.14, 0.98, -0.06, 1.2);
    shine(1.9, 3, 17);
    marks.push(groundMark(HOLD_RADIUS, 0));
  } else if (m.kind === "ritual") {
    stone(pyreGeometry(RITE_RADIUS), m.pos, toPlayer, 1);
    burn(0, 0.15, 0, 3.1);
    burn(0.3, 0.1, 0.2, 2.2);
    burn(-0.32, 0.1, 0.05, 2);
    burn(0.05, 0.1, -0.34, 1.9);
    shine(2.1, 3.2, 18, "#ff5a1c");
    marks.push(groundMark(RITE_RADIUS, 1));
  }
  for (const k of marks) {
    k.mesh.position.copy(m.pos).y += 0.1;
    group.add(k.mesh);
  }
  const power = lights.map((l) => l.intensity);
  let puffAt = 0;

  return {
    group,
    update() {
      const t = clock.time;
      const up = smooth((t - m.bornAt) / RISE);
      const down = m.phase === "active" ? 0 : smooth((t - m.overAt - 1.2) / 2.2);
      const burning = m.kind === "brazier" ? (m.phase === "lost" ? 0 : m.lit ? m.heat : 0) : 1;
      const fading = burning * up * (1 - down);
      for (const s of solid) {
        const totem = s.id ? m.totems.find((o) => o.id === s.id) : null;
        const broken = !!s.id && !totem;
        s.mesh.visible = !broken;
        if (broken) continue;
        s.mesh.position.y = m.pos.y * +!s.id + (totem ? totem.pos.y : 0) - (1 - up + down) * (s.height * 2 + 0.5);
        // It shudders when it is hit.
        const hit = totem ? Math.max(0, 1 - (t - totem.hurtAt) / 0.16) : 0;
        s.mesh.rotation.z = hit * 0.03 * Math.sin(t * 90);
        s.mat.uniforms.hit.value = hit;
        s.mat.uniforms.time.value = t;
        s.mat.uniforms.heat.value = m.kind === "brazier" ? burning : totem ? 0.7 + 0.9 * Math.max(0, 1 - Math.max(0, totem.raiseAt - t) / 1.5) : 1;
        s.mat.light(spot.copy(s.mesh.position).setY(m.pos.y), s.height);
      }
      for (const [i, f] of flames.entries()) {
        f.uniforms.time.value = t;
        f.uniforms.heat.value = fading;
        const size = f.size * (0.35 + 0.65 * fading);
        f.mesh.scale.set(size * 0.8, size * 1.25, 1);
        f.mesh.visible = fading > 0.02;
        if (i === 0 && fading > 0.2 && t > puffAt) {
          puffAt = t + 0.16;
          spot.copy(f.mesh.position).y += f.size * 0.9;
          spot.x += (Math.random() - 0.5) * 0.4;
          puffs.throw(spot, 1, 0.5, 0.07, "#ff6a1c", 1, 0.9, 0.9);
        }
      }
      for (const [i, l] of lights.entries()) {
        const alive = m.kind !== "totems" || m.totems.some((o) => Math.hypot(o.pos.x - l.pos.x, o.pos.z - l.pos.z) < 0.5);
        l.intensity = alive ? power[i] * fading * (0.88 + 0.08 * Math.sin(t * 11 + i) + 0.06 * Math.sin(t * 19 + i * 2)) : 0;
      }
      smoke.uniforms.time.value = t;
      smoke.uniforms.show.value = up * (1 - down) * (m.kind === "brazier" ? 0.45 + 0.55 * burning : m.kind === "totems" ? 0.75 : 1);
      for (const k of marks) {
        k.uniforms.time.value = t;
        k.uniforms.show.value = (m.kind === "brazier" ? burning : 1) * up * (1 - down);
        k.uniforms.done.value = m.kind === "brazier" ? m.held / HOLD : Math.min(1, (t - m.bornAt) / (m.endsAt - m.bornAt));
      }
    },
    dispose() {
      lights.forEach(removeLight);
      group.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
      });
    },
  };
}

/** The marked one burns from the inside: embers and black smoke behind it, a red light on the stones it passes. */
function makePrey(m: Mission) {
  const group = new THREE.Group();
  const light = addLight({ pos: m.pos, color: "#ff2a10", intensity: 0, radius: 9 });
  let puffAt = 0;
  return {
    group,
    update() {
      const e = m.target!;
      light.intensity = m.phase === "active" ? 2.1 + 0.4 * Math.sin(clock.time * 13) : 0;
      if (m.phase !== "active") return;
      light.pos.copy(e.renderPos).y += 1.5;
      if (clock.time < puffAt) return;
      puffAt = clock.time + 0.07;
      spot.copy(e.renderPos).y += 1.1 + Math.random() * 0.5;
      puffs.throw(spot, 1, 0.35, 0.3, "#d8380c", 1, 0.8, 0.95);
      if (Math.random() < 0.6) puffs.throw(spot, 1, 0.5, 0.55, "#1c1210", 0, 2, 0.6);
    },
    dispose: () => removeLight(light),
  };
}

function Site({ m }: { m: Mission }) {
  const site = useMemo(() => (m.kind === "hunt" ? makePrey(m) : makeSite(m)), [m]);
  const lit = useMission((s) => s.lit);
  useEffect(() => site.dispose, [site]);
  useEffect(() => {
    if (m.kind === "ritual" || (m.kind === "brazier" && lit)) return addEmitter({ sound: "ambient.fire", pos: m.pos });
  }, [m, lit]);
  useFrame(() => site.update(), FRAME.visuals);
  return <primitive object={site.group} />;
}

const SHARDS = 72;
/** A totem coming apart: bones that fly, bounce once and lie there for a moment. */
function Shards() {
  const list = useMemo<{ pos: THREE.Vector3; vel: THREE.Vector3; spin: THREE.Vector3; size: number; floor: number; bornAt: number }[]>(() => [], []);
  const bones = useMemo(boneMaterial, []);
  const mesh = useMemo(() => {
    // The shared shader reads modelMatrix only, so the bones are placed one by one in a group.
    const g = new THREE.Group();
    const geometry = shardGeometry();
    for (let i = 0; i < SHARDS; i++) g.add(new THREE.Mesh(geometry, bones.material));
    g.children.forEach((c) => (c.visible = false));
    return g;
  }, [bones]);
  useEffect(() => {
    const off = [
      on("mission:broken", ({ pos }) => {
        const floor = groundY(pos.x, pos.z, pos.y + 1) ?? pos.y;
        for (let i = 0; i < 24; i++) {
          if (list.length >= SHARDS) list.shift();
          const a = Math.random() * Math.PI * 2;
          const out = 1 + Math.random() * 3.4;
          list.push({
            pos: new THREE.Vector3(pos.x, pos.y + 0.3 + Math.random() * 2.3, pos.z),
            vel: new THREE.Vector3(Math.sin(a) * out, 1 + Math.random() * 3.5, Math.cos(a) * out),
            spin: new THREE.Vector3(Math.random() * 9 - 4.5, Math.random() * 9 - 4.5, Math.random() * 9 - 4.5),
            size: 0.6 + Math.random() * 1.5, floor, bornAt: clock.time,
          });
        }
        spot.copy(pos).y += 1.3;
        puffs.throw(spot, 7, 2.2, 0.8, "#2b211c", 0, 1.3, 0.7);
        puffs.throw(spot, 4, 2.6, 0.5, "#c2340c", 1, 0.5, 0.8);
        flashLight({ pos: spot, color: "#ff4a18", intensity: 4, radius: 13, life: 0.35 });
      }),
      on("session:reset", () => void (list.length = 0)),
    ];
    return () => {
      off.forEach((f) => f());
      (mesh.children[0] as THREE.Mesh).geometry.dispose();
      bones.material.dispose();
    };
  }, [list, mesh, bones]);
  useFrame((_, delta) => {
    if (!list.length && !mesh.children[0].visible) return;
    const dt = Math.min(delta, 0.05);
    while (list.length && clock.time - list[0].bornAt > 5) list.shift();
    if (list.length) bones.light(list[0].pos, 0.3);
    mesh.children.forEach((c, i) => {
      const s = list[i];
      c.visible = !!s;
      if (!s) return;
      const age = clock.time - s.bornAt;
      if (s.pos.y > s.floor + 0.04 || s.vel.y > 0) {
        s.vel.y -= 15 * dt;
        s.pos.addScaledVector(s.vel, dt);
        c.rotation.x += s.spin.x * dt;
        c.rotation.y += s.spin.y * dt;
        c.rotation.z += s.spin.z * dt;
        if (s.pos.y < s.floor + 0.04) {
          s.pos.y = s.floor + 0.04;
          s.vel.set(s.vel.x * 0.4, s.vel.y < -2 ? -s.vel.y * 0.25 : 0, s.vel.z * 0.4);
        }
      }
      c.position.copy(s.pos).y -= Math.max(0, age - 4) * 0.2;
      c.scale.setScalar(s.size);
    });
  }, FRAME.visuals);
  return <primitive object={mesh} />;
}

/** Same sum as GameAudio's: left or right of where the player looks, and how far. */
function heard(pos: THREE.Vector3, volume = 1) {
  const dx = pos.x - player.pos.x;
  const dz = pos.z - player.pos.z;
  const distance = Math.hypot(dx, dz);
  return { distance, volume, pan: Math.max(-0.85, Math.min(0.85, (dx * Math.cos(player.yaw) - dz * Math.sin(player.yaw)) / Math.max(1.5, distance))) };
}

export function MissionVisuals() {
  const id = useMission((s) => s.id);
  useEffect(() => {
    const off = [
      on("mission:lit", ({ pos }) => {
        spot.copy(pos).y += 1.4;
        puffs.throw(spot, 8, 1.6, 0.6, "#d8500f", 1, 0.7, 0.9);
        flashLight({ pos: spot, color: "#ff8a3a", intensity: 5, radius: 20, life: 0.6 });
        playSound("explosion", heard(pos, 0.35));
      }),
      on("mission:raised", ({ pos }) => puffs.throw(spot.copy(pos).setY(pos.y + 0.3), 5, 1.2, 0.5, "#2a1512", 0, 1, 0.7)),
      on("mission:broken", ({ pos }) => {
        playSound("finisher.hit", heard(pos));
        playSound("astilla.death", heard(pos));
      }),
      on("mission:started", ({ pos }) => playSound("arena.lock", heard(pos, 0.45))),
      on("mission:ended", ({ won }) => playSound(won ? "arena.clear" : "player.armor", { volume: won ? 0.7 : 0.5 })),
    ];
    return () => off.forEach((f) => f());
  }, []);
  return (
    <>
      {id > 0 && mission && <Site key={id} m={mission} />}
      <Shards />
    </>
  );
}
