import { Color, Euler, Group, MathUtils, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from "three";
import { alloy, Casting, fire, plasma } from "./foundry";
import { accelerator, gauntlet, repeater, scatter } from "./models";

export const weapons = ["jaguar", "serpiente", "eclipse"] as const;
export type ModelId = (typeof weapons)[number];
export const finisherDuration = 0.48;
export const switchDuration = 0.16;
export const specs = {
  jaguar: { build: scatter, tip: -38.4, back: 0.068, up: 0.123 },
  serpiente: { build: repeater, tip: -48.4, back: 0.019, up: 0.034 },
  eclipse: { build: accelerator, tip: -39.5, back: 0.08, up: 0.144 },
};
export interface Pose {
  time: number;
  speed: number;
  shotAge: number;
  lowered: number;
  finisher: number;
  aspect: number;
}

function rest(id: ModelId) {
  return id === "eclipse" ? new Vector3(0.146, -0.188, -0.61) : new Vector3(0.146, -0.159, -0.55);
}

export function muzzleAtRest(id: ModelId) {
  return new Vector3(0, 0.01, specs[id].tip * 0.01)
    .applyEuler(new Euler(0.039, 0.165, -0.034))
    .add(rest(id))
    .toArray();
}

function muzzle(id: ModelId) {
  const material = new ShaderMaterial({
    uniforms: {
      power: { value: 1 },
      flame: { value: new Color(id === "serpiente" ? plasma : fire) },
    },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 p;
      void main(){
        p = uv*2.-1.;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 p;
      uniform float power;
      uniform vec3 flame;
      void main(){
        vec2 q = floor(p*65.)/65.;
        float a = atan(q.y,q.x+.001);
        float r = length(q);
        float lobe = pow(max(cos(a*7.+power*1.7),0.),8.);
        float jet = pow(max(cos(a*11.-power),0.),18.);
        float edge = .23+.63*lobe+.31*jet+.04*sin(31.*a);
        float fire = 1.-smoothstep(edge*.71,edge,r);
        float halo = pow(max(1.-r,0.),3.);
        vec3 col = flame * (fire+halo) + vec3(1.,.87,.42)*pow(fire,2.)*(1.-smoothstep(.11,.42,r));
        gl_FragColor = vec4(col,power*min(1.,fire+halo*1.32));
        #include <colorspace_fragment>
      }`,
  });
  const size = id === "eclipse" ? 56 : id === "jaguar" ? 41 : 29;
  const flash = new Mesh(new PlaneGeometry(size, size), material);
  flash.name = "muzzle";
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
  metal.uniforms.light.value.set(rapid ? plasma : fire);
  const main = new Casting(),
    mobile = new Casting();
  spec.build(main, mobile);
  const moving = mobile.mesh(metal);
  const flash = muzzle(id);
  const hands = [-1, 1].map((side) => {
    const casting = new Casting();
    gauntlet(casting, side);
    return casting.mesh(metal);
  });
  const [left, right] = hands;
  gun.add(main.mesh(metal), moving, flash, right);
  root.add(gun, left);
  root.scale.setScalar(0.01);
  const grip = heavy ? 11 : rapid ? 5.5 : 7.8;
  right.position.set(grip * 0.87, -4.72, 9.6);
  right.rotation.set(0.18, 0.32, 0.24);
  const duration = rapid ? 0.094 : heavy ? 0.44 : 0.31;
  const smooth = MathUtils.smoothstep;

  function animate({ time, speed, shotAge, lowered, finisher, aspect }: Pose) {
    const age = Math.max(0, shotAge);
    const t = Math.min(age / duration, 1);
    const kick = (1 - (1 - t) ** 12) * (1 - t) ** 3 * 1.85;
    const recoil = kick * recoilProfile.back * 100;
    const energy = 1 - smooth(age, 0.012, rapid ? 0.061 : 0.09);
    const stride = Math.min(1, speed / 8);
    const punch = smooth(finisher, 0.16, 0.39) * (1 - smooth(finisher, 0.51, 0.96));
    const windup = Math.sin(Math.PI * smooth(finisher, 0, 0.38)) + 0.61 * Math.sin(Math.PI * smooth(finisher, 0.58, 1));
    const down = Math.max(lowered, smooth(finisher, 0, 0.21) * (1 - smooth(finisher, 0.68, 1)));
    const sway = Math.sin(time * 1.8) * 0.32 + stride * Math.sin(time * 9) * 0.94;
    const bob = Math.cos(time * 2.6) * 0.22 + stride * Math.cos(time * 18) * 0.62;
    const offset = smooth(aspect, 0.2, 1.14);
    root.position.set(home.x * offset + sway * 0.01, home.y + bob * 0.01, home.z);
    root.rotation.set(
      0.039 + kick * recoilProfile.up,
      0.165 * offset + sway * 0.007,
      -0.034 + sway * 0.013 + recoil * 0.006,
    );
    gun.position.set(down * 4, -down * 39, recoil);
    gun.rotation.set(-down * 0.71, 0, -down * 0.46);
    const x = rapid ? -8.3 : -grip;
    left.position.set(
      x - punch * (12 * offset + x) - windup * 11,
      -4.46 + punch * (heavy ? 21 : 18) - lowered * 41,
      -12 + recoil * 0.88 - punch * 2 + windup * 17,
    );
    left.rotation.set(0.18 + punch * 0.35, -0.48 + punch * 0.15, -0.31 + punch * 0.88);
    moving.position.z = kick * (heavy ? 6.1 : 3.8);
    flash.position.z = spec.tip + moving.position.z;
    moving.rotation.z = rapid ? ((2 * Math.PI) / 5) * (1 - (1 - t) ** 2) : 0;
    flash.visible = energy > 0 && down < 0.6;
    flash.scale.setScalar(0.69 + 0.31 * energy);
    flash.rotation.z = time * 9;
    flash.material.uniforms.power.value = energy;
    metal.uniforms.kick.value = energy * 0.92;
  }
  function dispose() {
    root.traverse((node) => {
      if (node instanceof Mesh) node.geometry.dispose();
    });
    metal.dispose();
    flash.material.dispose();
  }
  return { root, animate, dispose };
}
