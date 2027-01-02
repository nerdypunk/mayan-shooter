// Being hurt, painted over the finished picture: blood and bruised darkness creep in from the side a blow came from,
// fire licks up from below while the ground burns, and at low health the edges close in with the heart.
import * as THREE from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { on } from "../core/events";
import { getPhase, useView } from "../core/session";
import { useSettings } from "../core/settings";
import { bearing, LOW_HEALTH, player } from "../player/player";
import { blow } from "../player/shake";

const HITS = 4;
interface Hit {
  /** Where it came from as a compass heading, so it stays put while the player turns. Null: from everywhere. */
  heading: number | null;
  power: number;
  /** 1 = the armor took it all. */
  dry: number;
  age: number;
  life: number;
}
const hits: Hit[] = Array.from({ length: HITS }, () => ({ heading: 0, power: 0, dry: 0, age: 1, life: 1 }));
let burn = 0;
let burning = 0;
let low = 0;
let beat = 9;

const SNAP = 0.045;
/** In at once, out slowly. */
const strength = (h: Hit) => (h.age >= h.life ? 0 : Math.min(1, h.age / SNAP) * (1 - THREE.MathUtils.smoothstep(h.age, h.life * 0.15, h.life)));
const apart = (a: number | null, b: number | null) => (a === null || b === null ? (a === b ? 0 : 9) : Math.abs(Math.sin((a - b) / 2)) * 2);

on("player:hurt", ({ amount, from, absorbed, burn: ticking }) => {
  if (ticking) return void (burning = 0.5);
  const angle = bearing(from);
  const heading = angle === null ? null : player.yaw - angle;
  const dry = absorbed / amount;
  let power = blow(amount);
  // Blows from one side deepen the same stain; otherwise the faintest makes room.
  let hit = hits.find((h) => strength(h) > 0 && apart(h.heading, heading) < 0.5);
  if (hit) {
    const left = hit.power * strength(hit);
    hit.age = Math.min(hit.age, SNAP * Math.min(1, left / power));
    hit.dry = (hit.dry * left + dry * power) / (left + power);
    power = Math.min(1, Math.max(left, power) + 0.3 * Math.min(left, power));
  } else {
    hit = hits.reduce((a, b) => (strength(b) * b.power < strength(a) * a.power ? b : a));
    if (hits.every((h) => !strength(h))) uniforms.seed.value = Math.random() * 50;
    hit.age = 0;
    hit.dry = dry;
  }
  hit.heading = heading;
  hit.power = power;
  // Armor shrugs it off sooner.
  hit.life = (0.85 + 0.45 * power) * (1 - 0.4 * hit.dry);
});
on("player:heartbeat", () => void (beat = 0));
on("session:reset", () => {
  for (const h of hits) h.age = h.life;
  burn = burning = low = 0;
  beat = 9;
});

const uniforms = {
  /** Where on the screen (right, up), how far in, how dry. */
  hits: { value: hits.map(() => new THREE.Vector4()) },
  burn: { value: 0 },
  low: { value: 0 },
  beat: { value: 0 },
  aspect: { value: 1 },
  seed: { value: 0 },
  time: { value: 0 },
};
/** How much colour the picture loses, 0..1. Read by the grade in Post.tsx. */
export const pallor = { value: 0 };

const quad = new FullScreenQuad(
  new THREE.ShaderMaterial({
    uniforms,
    defines: { HITS },
    depthTest: false,
    depthWrite: false,
    transparent: true,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: "varying vec2 p; void main(){p=position.xy;gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader: /* glsl */ `
      varying vec2 p;
      uniform vec4 hits[HITS];
      uniform float burn, low, beat, aspect, seed, time;
      float rnd(vec2 i){i=fract(i*vec2(.1031,.1030));i+=dot(i,i.yx+33.33);return fract((i.x+i.y)*i.x*17.);}
      float noise(vec2 q){
        vec2 i=floor(q),f=fract(q);
        f=f*f*f*(f*(f*6.-15.)+10.);
        return mix(mix(rnd(i),rnd(i+vec2(1,0)),f.x),mix(rnd(i+vec2(0,1)),rnd(i+1.),f.x),f.y);
      }
      // Turned between layers, so no edge runs along the grid.
      const mat2 T=mat2(1.6,1.2,-1.2,1.6);
      float cloud(vec2 q){
        q=T*q*.5;
        float n=noise(q)*.53; q=T*q+7.1;
        n+=noise(q)*.28; q=T*q+3.7;
        n+=noise(q)*.13; q=T*q+1.9;
        return n+noise(q)*.06;
      }
      void main(){
        vec2 q=p*vec2(aspect,1.)+seed;
        float wide=cloud(q*1.1), fine=cloud(q*2.6+wide*1.7+11.);
        float clear=1., wet=0.;
        // Never over what the player is aiming at.
        float sight=smoothstep(.1,.55,length(p));
        for(int i=0;i<HITS;i++){
          float power=hits[i].z;
          if(power<=0.)continue;
          vec2 d=hits[i].xy;
          float dry=hits[i].w;
          float span=.55*(abs(d.x)+abs(d.y))+.45*max(abs(d.x),abs(d.y));
          float across=p.x*d.y-p.y*d.x;
          float in1=span>.01?dot(p,d)/span-.16*across*across:length(p*vec2(.8,.92));
          float reach=.2+.72*power;
          float deep=(in1-1.+reach+(wide-.5)*.55*mix(1.,.5,dry))/reach;
          float bruise=smoothstep(0.,mix(1.15,.8,dry),deep)*min(1.,.35+.85*power)*sight;
          float blood=smoothstep(.34,1.05,deep+(fine-.5)*1.15)*min(1.,.22+.95*power)*(1.-.88*dry)*sight;
          clear*=1.-bruise*.93;
          wet=1.-(1.-wet)*(1.-blood);
        }
        // Low health: the sides close in, and a little further with every beat.
        float rim=length(p*vec2(.84,.95));
        float shut=low*smoothstep(.74-.24*low-.1*beat,1.32-.12*beat,rim+(wide-.5)*.22);
        clear*=1.-shut*.94;
        wet=1.-(1.-wet)*(1.-low*(.3+.5*beat)*smoothstep(.72,1.4,rim+(fine-.5)*.5));
        // Burning ground: one steady lick of heat from below.
        float lick=cloud(vec2(q.x*1.5,q.y*.9-time*.9));
        float heat=burn*smoothstep(.55,1.5,-p.y+.25*p.x*p.x+(lick-.5)*1.1);
        clear*=1.-heat*.45;

        vec3 red=mix(vec3(.43,.016,.015),vec3(.17,.003,.005),smoothstep(.25,.95,wet*(.55+.8*fine)));
        float cover=1.-clear*(1.-wet*.9);
        vec3 c=red*wet*.95+vec3(.5,.12,.016)*heat*(.45+.8*lick)*(1.-wet);
        float grain=fract(52.9829*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))-.5;
        gl_FragColor=vec4(max(c+grain/255.,0.),clamp(cover+grain/255.,0.,1.));
      }`,
  }),
);

/** Two thumps, the second softer. */
const thump = (t: number) => Math.exp(-(((t - 0.07) / 0.06) ** 2)) + 0.6 * Math.exp(-(((t - 0.27) / 0.09) ** 2));

export function stepHurt(delta: number) {
  const dt = getPhase() === "paused" ? 0 : Math.min(delta, 0.1);
  const { health } = useView.getState();
  const calm = useSettings.getState().reducedMotion;
  for (const h of hits) h.age += dt;
  burning = Math.max(0, burning - dt);
  burn = THREE.MathUtils.damp(burn, burning > 0 ? 1 : 0, burning > 0 ? 7 : 3, dt);
  const hurt = health > 0 && health <= LOW_HEALTH ? 0.5 + 0.5 * (1 - health / LOW_HEALTH) : 0;
  low = THREE.MathUtils.damp(low, hurt, hurt > low ? 6 : 2.6, dt);
  beat += dt;
  pallor.value = low * 0.6;
  uniforms.time.value += calm ? 0 : dt;
  uniforms.beat.value = calm ? 0.35 : thump(beat);
}

/** Over whatever has been drawn. Costs nothing while the player is well. */
export function drawHurt(gl: THREE.WebGLRenderer, aspect: number) {
  let any = burn > 0.01 || low > 0.01;
  hits.forEach((h, i) => {
    const s = strength(h);
    any ||= s > 0;
    const a = h.heading === null ? null : player.yaw - h.heading;
    uniforms.hits.value[i].set(a === null ? 0 : Math.sin(a), a === null ? 0 : Math.cos(a), s * h.power, h.dry);
  });
  if (!any) return;
  uniforms.burn.value = burn;
  uniforms.low.value = low;
  uniforms.aspect.value = aspect;
  quad.render(gl);
}
