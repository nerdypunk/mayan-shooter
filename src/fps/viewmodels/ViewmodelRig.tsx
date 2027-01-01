// Holds the current weapon in front of the camera: bob, sway, recoil, draw motion and lighting.
import { useEffect, useMemo, useRef } from "react";
import { createPortal, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { shared } from "../../voxel/material";
import { on } from "../core/events";
import { getPhase, useSession, useView } from "../core/session";
import { FRAME } from "../core/system";
import { useSettings } from "../core/settings";
import { flashLight } from "../lighting/lights";
import { viewmodelPass } from "../lighting/passes";
import { player } from "../player/player";
import { MOVE } from "../player/tuning";
import { muzzle } from "../weapons/arsenal";
import { VIEWMODELS } from "./registry";
import type { ViewmodelDef, ViewmodelState } from "./types";

const local = new THREE.Vector3();

export function ViewmodelRig() {
  const scene = viewmodelPass.scene;
  const weapon = useView((s) => s.weapon);
  const phase = useSession((s) => s.phase);
  const def = VIEWMODELS.find((v) => v.weapon === weapon);
  return createPortal(
    <>
      <Lights />
      {def && phase !== "title" && <Held key={def.weapon} def={def} />}
    </>,
    scene,
  );
}

function Lights() {
  const hemi = useRef<THREE.HemisphereLight>(null);
  const sun = useRef<THREE.DirectionalLight>(null);
  const flash = useRef<THREE.PointLight>(null);
  useEffect(() => on("weapon:fired", () => flash.current && (flash.current.intensity = 1.6)), []);
  const inverse = useMemo(() => new THREE.Quaternion(), []);
  useFrame(({ camera }, dt) => {
    hemi.current?.color.copy(shared.skyColor.value);
    hemi.current?.groundColor.copy(shared.groundColor.value);
    if (sun.current) {
      sun.current.color.copy(shared.sunColor.value);
      sun.current.position.copy(shared.sunDirection.value).applyQuaternion(inverse.copy(camera.quaternion).invert());
    }
    if (flash.current) flash.current.intensity *= Math.exp(-dt * 30);
  }, FRAME.visuals);
  return (
    <>
      <hemisphereLight ref={hemi} intensity={2} />
      <directionalLight ref={sun} intensity={2} />
      <pointLight ref={flash} position={[0.15, 0.05, -0.8]} color="#ffc56b" intensity={0} distance={2} />
    </>
  );
}

function Held({ def }: { def: ViewmodelDef }) {
  const group = useRef<THREE.Group>(null);
  const state = useMemo<ViewmodelState>(() => ({ sinceFired: 99, shots: 0, sinceDrawn: 0, ammo: 0, run: 0, grounded: true }), []);
  const motion = useRef({ kick: 0, bob: 0, yaw: player.yaw, pitch: player.pitch, x: 0, y: 0, air: 0 });

  useEffect(
    () =>
      on("weapon:fired", ({ origin }) => {
        state.sinceFired = 0;
        state.shots++;
        motion.current.kick = 1;
        flashLight({ pos: origin, color: "#ffb45a", intensity: 2.2, radius: 9, life: 0.07 });
      }),
    [state],
  );

  useFrame(({ camera }, delta) => {
    const g = group.current;
    if (!g) return;
    const dt = getPhase() === "playing" ? Math.min(delta, 0.05) : 0;
    const m = motion.current;
    state.sinceFired += dt;
    state.sinceDrawn += dt;
    state.ammo = useView.getState().ammo[def.weapon] ?? 0;
    state.grounded = player.grounded;
    const speed = Math.hypot(player.vel.x, player.vel.z);
    state.run = THREE.MathUtils.damp(state.run, player.grounded ? Math.min(1, speed / MOVE.sprint) : 0, 10, dt);

    m.kick = THREE.MathUtils.damp(m.kick, 0, 16, dt);
    m.bob += dt * speed * 0.95;
    const turn = Math.atan2(Math.sin(player.yaw - m.yaw), Math.cos(player.yaw - m.yaw));
    m.x = THREE.MathUtils.damp(m.x, THREE.MathUtils.clamp(turn * 0.5, -0.05, 0.05), 12, dt);
    m.y = THREE.MathUtils.damp(m.y, THREE.MathUtils.clamp((m.pitch - player.pitch) * 0.5, -0.04, 0.04), 12, dt);
    m.yaw = player.yaw;
    m.pitch = player.pitch;
    m.air = THREE.MathUtils.damp(m.air, player.grounded ? 0 : THREE.MathUtils.clamp(-player.vel.y * 0.004, -0.04, 0.05), 10, dt);
    const draw = Math.max(0, 1 - state.sinceDrawn / 0.16);

    g.position.set(
      m.x + Math.sin(m.bob) * 0.012 * state.run,
      m.y + m.air - Math.abs(Math.cos(m.bob)) * 0.014 * state.run - draw * 0.18,
      m.kick * def.recoil.back,
    );
    g.rotation.set(m.kick * def.recoil.up - draw * 0.5, m.x * 0.8, Math.sin(m.bob) * 0.012 * state.run);

    // The viewmodel has its own field of view: move the muzzle to where it appears in the world.
    const k = Math.tan(THREE.MathUtils.degToRad(useSettings.getState().fov / 2)) / Math.tan(THREE.MathUtils.degToRad(viewmodelPass.fov / 2));
    local.set(...def.muzzle).add(g.position);
    muzzle.set(local.x * k, local.y * k, local.z).applyMatrix4(camera.matrixWorld);
  }, FRAME.visuals);

  return (
    <group ref={group}>
      <def.Component state={state} />
    </group>
  );
}
