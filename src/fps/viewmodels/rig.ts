import { Color, Euler, Group, InstancedMesh, MathUtils, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from "three";
import { alloy, Casting, fire, plasma } from "./foundry";
import { accelerator, gauntlet, plumes, repeater, scatter, talons } from "./models";
import { BLAST_TIME, blast, exhaust, feed, shatter, solarHalo } from "./effects";

export const weapons = ["jaguar", "serpiente", "eclipse"] as const;
export type ModelId = (typeof weapons)[number];
export const finisherDuration = 0.48;
export const switchDuration = 0.16;
export const specs = {
  jaguar: { build: scatter, tip: -38.4, back: 0.125, up: 0.21 },
  serpiente: { build: repeater, tip: -67.7, back: 0.027, up: 0.04 },
  eclipse: { build: accelerator, tip: -39.5, back: 0.096, up: 0.135 },
};
export interface Pose {
  time: number;
  speed: number;
  shotAge: number;
  lowered: number;
  finisher: number;
  aspect: number;
  shots?: number;
  spin?: number;
  heat?: number;
}

/** Held at the right, turned in just enough for the barrel to run towards the sight. */
const turnIn = (id: ModelId) => (id === "serpiente" ? 0.075 : 0.06);
function rest(id: ModelId) {
  if (id === "serpiente") return new Vector3(0.25, -0.212, -0.67);
  return id === "eclipse" ? new Vector3(0.215, -0.2, -0.64) : new Vector3(0.2, -0.18, -0.6);
}

export function muzzleAtRest(id: ModelId) {
  return new Vector3(0, 0.01, specs[id].tip * 0.01)
    .applyEuler(new Euler(0.055, turnIn(id), -0.034))
    .add(rest(id))
    .toArray();
}

function muzzle(id: ModelId) {
  if (id === "jaguar") return blast(specs.jaguar.tip);
  const material = new ShaderMaterial({
    uniforms: {
      power: { value: 1 },
      flame: { value: new Color(id === "eclipse" ? plasma : fire) },
      eclipse: { value: id === "eclipse" ? 1 : 0 },
    },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 p,screen;
      void main(){
        p = uv*2.-1.;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
        screen=gl_Position.xy/gl_Position.w;
      }`,
    fragmentShader: `
      varying vec2 p,screen;
      uniform float power,eclipse;
      uniform vec3 flame;
      void main(){
        vec2 q = p*1.12;
        float a = atan(q.y,q.x+.001);
        float r = length(q);
        float lobe = pow(max(cos(a*7.+power*1.7),0.),8.);
        float jet = pow(max(cos(a*11.-power),0.),18.);
        float edge = .2+.34*lobe+.16*jet+.05*sin(17.*a+power*9.)+.03*sin(43.*a);
        float fire = 1.-smoothstep(edge*.25,edge,r);
        float ring=1.-smoothstep(.012,.037,abs(r-.81+.57*power));
        float sparks=step(.78,sin(a*53.+1.5))*step(.85,cos(31.*r+sin(a*43.)*4.+power*22.))*smoothstep(.27,.43,r)*(1.-smoothstep(.61,.93,r));
        float halo = pow(max(1.-r,0.),3.);
        float blast=fire+sparks*.5+ring*.6*eclipse;
        vec3 col = flame * (blast+halo) + vec3(1.,.72,.38)*pow(fire,3.)*(1.-smoothstep(.11,.42,r));
        col=mix(col,vec3(.009,.001,.018),eclipse*(1.-smoothstep(.11,.19,r)));
        gl_FragColor = vec4(col,power*min(1.,blast+halo*1.32)*smoothstep(.025,.064,length(screen)));
        #include <colorspace_fragment>
      }`,
  });
  const size = id === "eclipse" ? 81 : 42;
  const flash = new Mesh(new PlaneGeometry(size, size), material);
  flash.name = "muzzle";
  flash.renderOrder = 2;
  flash.position.set(0, 1, specs[id].tip);
  return flash;
}

export function makeWeapon(id: ModelId, recoilProfile: { back: number; up: number } = specs[id]) {
  const root = new Group();
  const gun = new Group();
  const metal = alloy();
  const heavy = id === "eclipse",
    rapid = id === "serpiente";
  const home = rest(id);
  const spec = specs[id];
  metal.uniforms.light.value.set(heavy ? plasma : fire);
  const main = new Casting(),
    mobile = new Casting(),
    upper = new Casting(),
    lower = new Casting();
  spec.build(main, mobile, upper, lower);
  const moving = mobile.mesh(metal);
  const flash = muzzle(id);
  const head = upper.mesh(metal),
    jaw = lower.mesh(metal);
  const smoke = exhaust();
  const solar = heavy ? solarHalo() : null;
  if (solar) gun.add(solar);
  const impactDebris = shatter(metal);
  root.add(impactDebris.fragments);
  const eject = heavy ? null : feed(gun, metal, rapid);
  const fans = rapid
    ? [-1, 1].map((s) => {
        const casting = new Casting();
        plumes(casting, s);
        const mesh = casting.mesh(metal);
        mesh.position.set(s * 6.27, 4.11, 10.76);
        gun.add(mesh);
        return mesh;
      })
    : [];
  const hands = [-1, 1].map((side) => {
    const casting = new Casting();
    gauntlet(casting, side);
    return casting.mesh(metal);
  });
  const [left, right] = hands;
  const claws = new Casting();
  talons(claws);
  const blades = claws.mesh(metal);
  left.add(blades);
  gun.add(main.mesh(metal), moving, flash, right, head, jaw, smoke);
  root.add(gun, left);
  root.scale.setScalar(0.01);
  const grip = heavy ? 11 : rapid ? 10.4 : 7.8;
  right.position.set(grip * 0.87, -4.72, 9.6);
  right.rotation.set(0.18, 0.32, 0.24);
  const shotgun = id === "jaguar";
  const duration = rapid ? 0.083 : heavy ? 0.42 : 0.33;
  const smooth = MathUtils.smoothstep;
  let spin = 0,
    heat = 0,
    lastTime = -1;
  function animate({ time, speed, shotAge, lowered, finisher, aspect, shots, spin: liveSpin, heat: liveHeat }: Pose) {
    const age = Math.max(0, shotAge);
    const dt = MathUtils.clamp(time - lastTime, 0, 0.08);
    if (time < lastTime || age > 1.5) spin = heat = 0;
    lastTime = time;
    const active = age < 0.105;
    spin = liveSpin ?? MathUtils.clamp(spin + dt * (active ? 5.56 : -3.18), 0, 1);
    heat = liveHeat ?? MathUtils.clamp(heat + dt * (active ? 1.18 : -0.91), 0, 1);
    eject?.(time, age, shots);
    const t = Math.min(age / duration, 1);
    const kick = (1 - (1 - t) ** 12) * (1 - t) ** 3 * 1.85;
    // The jaguar's pump fills its 0.85 s: open at 0.42, slammed shut at 0.61, steady again just before it can fire.
    const pump = shotgun ? smooth(age, 0.32, 0.42) * (1 - smooth(age, 0.53, 0.61)) : 0;
    const brace = shotgun ? smooth(age, 0.22, 0.38) * (1 - smooth(age, 0.62, 0.84)) : 0;
    const slam = heavy ? 0.175 : 0.61;
    const after = Math.max(0, age - slam);
    const bounce = rapid ? 0 : Math.sin(after * 66) * Math.exp(-after * 23);
    const rattle = (rapid ? spin * 0.38 : kick) * Math.sin(time * 135);
    const recoil = kick * recoilProfile.back * 100;
    const energy = 1 - smooth(age, 0.019, rapid ? 0.048 : heavy ? 0.147 : 0.11);
    const stride = Math.min(1, speed / 8);
    const punch = smooth(finisher, 0.17, 0.37) * (1 - smooth(finisher, 0.51, 0.96));
    const impact = Math.max(0, finisher - 0.367);
    const shudder = Math.sin(impact * 89) * Math.exp(-impact * 14);
    const windup = Math.sin(Math.PI * smooth(finisher, 0, 0.37)) + 0.73 * Math.sin(Math.PI * smooth(finisher, 0.52, 1));
    const split = smooth(finisher, 0.12, 0.21) * (1 - smooth(finisher, 0.71, 0.86));
    blades.visible = split > 0.01;
    blades.scale.set(1, split, split);
    const down = Math.max(lowered, smooth(finisher, 0, 0.21) * (1 - smooth(finisher, 0.68, 1)));
    const sway = Math.sin(time * 1.8) * 0.32 + stride * Math.sin(time * 9) * 0.94;
    const bob = Math.cos(time * 2.6) * 0.22 + stride * Math.cos(time * 18) * 0.62;
    const offset = smooth(aspect, 0.2, 1.14);
    impactDebris.animate(impact, offset);
    root.position.set(home.x * offset + sway * 0.01, home.y + bob * 0.01, home.z);
    root.rotation.set(
      0.055 + kick * recoilProfile.up + brace * 0.1 - pump * 0.03 - bounce * 0.037,
      turnIn(id) * offset + sway * 0.007 + brace * 0.13 + rattle * 0.007,
      -0.034 + sway * 0.013 + recoil * 0.009 + brace * 0.24 + pump * 0.06 + rattle * 0.032 + bounce * 0.044,
    );
    gun.position.set(down * 4 + rattle * 0.29, -down * 39 + brace * 2.6, recoil + pump * 2.6 - bounce * 2.4);
    gun.rotation.set(-down * 0.71, 0, -down * 0.46);
    const x = -grip;
    left.position.set(
      x - punch * ((home.x * 100 - 2) * offset + x) - windup * 15 + shudder * 1.93,
      -4.46 + punch * (-home.y * 100 + 2) - lowered * 41 + brace * 2.6 + shudder * 1.36,
      -12 + recoil * 0.88 - punch * 3 + windup * 23 + pump * 10 + shudder * 6,
    );
    left.rotation.set(0.18 + punch * 0.35 + shudder * 0.13, -0.48 + punch * 0.15, -0.31 + punch * 0.96 - windup * 0.76);
    const cycle = kick * (heavy ? 7.8 : rapid ? 1.6 : 3.8) + pump * 7.2;
    moving.position.z = cycle + (rapid ? 4.24 : 0);
    if (rapid) moving.scale.z = 1.32;
    flash.position.z = spec.tip + cycle;
    if (heavy) {
      const charge = 1 - smooth(age, 0.02, 0.085) + smooth(age, 0.21, 0.74);
      const burst = smooth(age, 0.057, 0.105) * (1 - smooth(age, 0.105, 0.21));
      const height = 0.52 + kick * 6 + burst * 1.72;
      head.position.set(0, height, 14.92);
      jaw.position.set(0, height, 15.54);
      if (solar) {
        solar.position.y = height;
        solar.material.uniforms.time.value = time;
        solar.material.uniforms.charge.value = charge;
      }
      head.rotation.z = time * 0.55 + charge * 2.17;
      head.scale.setScalar(0.21 + 0.79 * charge + 0.48 * burst + 0.034 * Math.sin(time * 5));
      jaw.scale.setScalar(0.03 + charge * 0.97);
    } else {
      const roar = rapid ? 0.51 * spin + 0.39 * kick : Math.max(smooth(age, 0, 0.03) * (1 - smooth(age, 0.1, 0.24)), pump);
      head.position.set(rattle * 0.22, roar * (rapid ? 2.18 : 4.97) - bounce, roar * 0.42);
      jaw.position.set(0, -roar * (rapid ? 1.43 : 1.11), roar * 0.77);
      head.rotation.z = rattle * 0.036;
      if (rapid) {
        moving.rotation.z += dt * (spin * 19 + kick * 1.82);
        fans.forEach((fan, i) => {
          fan.rotation.z = (i === 0 ? 1 : -1) * (0.04 + spin * 0.43 + kick * 0.19 + 0.07 * Math.sin(time * 6 + i));
          fan.scale.y = (i === 0 ? 0.83 : 1) - spin * 0.1;
          fan.rotation.x = -0.19 + roar * 0.31;
        });
      }
    }
    if (shotgun) {
      flash.visible = age < BLAST_TIME && down < 0.6;
      flash.material.uniforms.age.value = age;
      flash.material.uniforms.seed.value = ((time - age) * 7.13) % 9;
    } else {
      flash.visible = energy > 0 && down < 0.6;
      flash.scale.setScalar(0.69 + 0.31 * energy);
      flash.rotation.z = time * 9;
      flash.material.uniforms.power.value = energy;
    }
    metal.uniforms.kick.value = energy * (rapid ? 0.49 : 0.92) + Math.max(0, shudder) * 0.88;
    const warmth = rapid ? heat : 1 - smooth(age, 0.093, 0.8);
    metal.uniforms.heat.value = warmth;
    smoke.visible = warmth > 0.01 && down < 0.2;
    smoke.position.set(3, 16, spec.tip + 8);
    smoke.material.uniforms.time.value = time;
    smoke.material.uniforms.strength.value = warmth * (1 - energy * 0.54);
  }
  function dispose() {
    root.traverse((node) => {
      if (node instanceof Mesh) {
        node.geometry.dispose();
        if (node instanceof InstancedMesh) node.dispose();
      }
    });
    metal.dispose();
    flash.material.dispose();
    smoke.material.dispose();
    solar?.material.dispose();
  }
  return { root, animate, dispose };
}
