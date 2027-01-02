import { useEffect, useMemo, useRef } from "react";
import { createPortal, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { shared } from "../../voxel/material";
import { on } from "../core/events";
import { getPhase, useView } from "../core/session";
import { clock, FRAME, STEP } from "../core/system";
import { flashLight } from "../lighting/lights";
import { viewmodelPass } from "../lighting/passes";
import { player } from "../player/player";
import { gunJolt } from "../player/shake";
import { MOVE } from "../player/tuning";
import { muzzle } from "../weapons/arsenal";
import { alloyLighting } from "./foundry";
import { JaguarScars } from "./JaguarScars";
import { VIEWMODELS } from "./registry";
import { finisherDuration, switchDuration } from "./rig";
import type { ViewmodelState } from "./types";

type FinisherCue = { enemy: number; strikeIn?: number; time?: number };
const onFinisher = on as typeof on & ((name: "finisher:started", fn: (cue: FinisherCue) => void) => () => void);

const live = import.meta.glob<{ weaponLive: { spin: number; heat: number } }>("../weapons/live.ts", { eager: true })[
  "../weapons/live.ts"
]?.weaponLive;
const local = new THREE.Vector3();

type LightProbe = {
  sky: THREE.Color;
  ground: THREE.Color;
  sun: THREE.Color;
  visibility: number;
  sunDirection: THREE.Vector3;
  amber: THREE.Color;
  amberDirection: THREE.Vector3;
  jade: THREE.Color;
  jadeDirection: THREE.Vector3;
  flash: THREE.Color;
  flashDirection: THREE.Vector3;
};
const field = import.meta.glob<{
  createLightProbe(): LightProbe;
  sampleLight(position: THREE.Vector3, out: LightProbe): LightProbe;
}>("../lighting/probe.ts", { eager: true })["../lighting/probe.ts"];

export function ViewmodelRig() {
  const camera = useThree((s) => s.camera);
  const scene = viewmodelPass.scene;
  useEffect(() => {
    const probe = field?.createLightProbe();
    const inverse = new THREE.Quaternion();
    const { upDirection, skyLight, groundLight, radiance, toward } = alloyLighting;
    const previous = scene.onBeforeRender;
    scene.onBeforeRender = () => {
      const light = probe && field.sampleLight(player.eye, probe);
      inverse.copy(camera.quaternion).invert();
      upDirection.value.set(0, 1, 0).applyQuaternion(inverse);
      skyLight.value.copy(light?.sky ?? shared.skyColor.value);
      groundLight.value.copy(light?.ground ?? shared.groundColor.value);
      radiance.value[0].copy(light?.sun ?? shared.sunColor.value);
      toward.value[0].copy(light?.sunDirection ?? shared.sunDirection.value).applyQuaternion(inverse);
      if (!light) return;
      radiance.value[1].copy(light.amber);
      radiance.value[2].copy(light.jade);
      radiance.value[3].copy(light.flash);
      toward.value[1].copy(light.amberDirection).applyQuaternion(inverse);
      toward.value[2].copy(light.jadeDirection).applyQuaternion(inverse);
      toward.value[3].copy(light.flashDirection).applyQuaternion(inverse);
    };
    return () => {
      scene.onBeforeRender = previous;
    };
  }, [camera, scene]);
  return (
    <>
      <JaguarScars />
      {createPortal(<Held />, scene)}
    </>
  );
}

function Held() {
  const group = useRef<THREE.Group>(null);
  const camera = useThree((s) => s.camera);
  const state = useMemo<ViewmodelState>(
    () => ({
      weapon: "",
      sinceFired: 99,
      shots: 0,
      sinceDrawn: 0,
      ammo: 0,
      run: 0,
      grounded: true,
      lowered: 0,
      finisher: 1,
    }),
    [],
  );
  const motion = useRef({
    previous: "",
    switched: -1,
    fired: -99,
    pendingShot: false,
    /** When the jaguar last fired: put away half pumped, it comes back half pumped. */
    jaguarFired: -99,
    hit: -1,
    duration: finisherDuration,
    strike: finisherDuration * 0.367,
    yaw: player.yaw,
    pitch: player.pitch,
    x: 0,
    y: 0,
    air: 0,
  });

  function projectTip() {
    const k = viewmodelPass.camera.projectionMatrix.elements[5] / camera.projectionMatrix.elements[5];
    muzzle.set(local.x * k, local.y * k, local.z).applyMatrix4(camera.matrixWorld);
  }

  useEffect(() => {
    const m = motion.current;
    const switched = on("weapon:switched", ({ weapon }) => {
      m.previous = state.weapon;
      m.switched = clock.time - (m.previous ? 0 : switchDuration / 2);
      m.fired = weapon === "jaguar" ? m.jaguarFired : -99;
      m.pendingShot = false;
      state.shots = 0;
      const def = VIEWMODELS.find((v) => v.weapon === weapon);
      if (def) {
        local.set(...def.muzzle);
        projectTip();
      }
    });
    const fired = on("weapon:fired", ({ origin, weapon }) => {
      m.pendingShot = true;
      m.switched = Math.min(m.switched, clock.time - switchDuration);
      state.shots++;
      if (weapon === "jaguar") m.jaguarFired = clock.time;
      flashLight({
        pos: origin,
        color: weapon === "eclipse" ? "#58ffda" : "#ff9e43",
        intensity: weapon === "serpiente" ? 2.2 : weapon === "jaguar" ? 7.5 : 4.2,
        radius: weapon === "serpiente" ? 9 : weapon === "jaguar" ? 19 : 13,
        life: weapon === "serpiente" ? 0.06 : 0.115,
      });
    });
    const start = onFinisher("finisher:started", ({ strikeIn, time }: FinisherCue) => {
      m.hit = clock.time;
      m.duration = time ?? finisherDuration;
      m.strike = strikeIn ?? m.duration * 0.367;
    });
    const hit = on("enemy:died", ({ cause }) => {
      if (cause === "finisher" && clock.time - m.hit >= m.duration) {
        m.hit = clock.time;
        m.duration = finisherDuration;
        m.strike = finisherDuration * 0.367;
      }
    });
    const reset = on("session:reset", () => {
      m.hit = -1;
      m.previous = "";
      m.switched = clock.time - switchDuration / 2;
      m.fired = m.jaguarFired = -99;
      m.pendingShot = false;
      m.x = m.y = m.air = state.run = 0;
      m.yaw = player.yaw;
      m.pitch = player.pitch;
    });
    return () => {
      switched();
      fired();
      start();
      hit();
      reset();
    };
  }, [state, camera]);

  useFrame((_, delta) => {
    const g = group.current;
    if (!g) return;
    const dt = getPhase() === "playing" ? Math.min(delta, 0.05) : 0;
    const m = motion.current;
    const view = useView.getState();
    if (m.pendingShot) {
      m.fired = clock.time - STEP;
      m.pendingShot = false;
    }
    state.sinceFired = clock.time - m.fired;
    state.sinceDrawn = clock.time - m.switched;
    const cycle = THREE.MathUtils.clamp(state.sinceDrawn / switchDuration, 0, 1);
    state.weapon = cycle < 0.5 ? m.previous : view.weapon;
    state.lowered = Math.sin(cycle * Math.PI);
    const elapsed = clock.time - m.hit;
    state.finisher =
      elapsed < m.strike
        ? (0.367 * elapsed) / Math.max(0.001, m.strike)
        : Math.min(1, 0.367 + (0.633 * (elapsed - m.strike)) / Math.max(0.001, m.duration - m.strike));
    state.spin = live?.spin;
    state.heat = live?.heat;
    state.ammo = view.ammo[state.weapon] ?? 0;
    state.grounded = player.grounded;
    for (const child of g.children) child.visible = child.name === state.weapon && getPhase() !== "title";
    const speed = Math.hypot(player.vel.x, player.vel.z);
    state.run = THREE.MathUtils.damp(state.run, player.grounded ? Math.min(1, speed / MOVE.sprint) : 0, 10, dt);

    const turn = Math.atan2(Math.sin(player.yaw - m.yaw), Math.cos(player.yaw - m.yaw));
    m.x = THREE.MathUtils.damp(m.x, THREE.MathUtils.clamp(turn * 0.5, -0.05, 0.05), 12, dt);
    m.y = THREE.MathUtils.damp(m.y, THREE.MathUtils.clamp((m.pitch - player.pitch) * 0.5, -0.04, 0.04), 12, dt);
    m.yaw = player.yaw;
    m.pitch = player.pitch;
    m.air = THREE.MathUtils.damp(
      m.air,
      player.grounded ? 0 : THREE.MathUtils.clamp(-player.vel.y * 0.004, -0.04, 0.05),
      10,
      dt,
    );
    g.position.set(m.x + gunJolt.x, m.y + m.air + gunJolt.y, gunJolt.z);
    g.rotation.set(gunJolt.pitch, m.x * 0.8, gunJolt.roll);
  }, FRAME.visuals);

  useFrame(() => {
    const active = group.current?.children.find((child) => child.visible);
    if (!active) return;
    const def = VIEWMODELS.find((v) => v.weapon === useView.getState().weapon);
    if (!def) return;
    const tip = active.getObjectByName("muzzle");
    if (tip && def.weapon === active.name && state.lowered < 0.01 && (state.finisher === 0 || state.finisher === 1))
      tip.getWorldPosition(local);
    else active.localToWorld(local.set(...def.muzzle));
    projectTip();
  }, FRAME.visuals + 0.02);

  return (
    <group ref={group}>
      {VIEWMODELS.map((def) => (
        <group key={def.weapon} name={def.weapon} visible={false}>
          <def.Component state={state} />
        </group>
      ))}
    </group>
  );
}
