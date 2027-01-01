import { CustomBlending, Group, InstancedMesh, MathUtils, Mesh, Object3D, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial } from "three";
import { black, Casting, glass, iron, red, seam, steel } from "./foundry";

function rounds(count: number, metal: ShaderMaterial, shell: boolean, live: boolean) {
  const m = new Casting();
  const r = shell ? 1.17 : 0.79;
  m.tube(0, 0, -2.8, 2, r, shell ? "#3a1411" : "#4f3919", 8);
  m.tube(0, 0, 1.42, 2.18, r * 1.02, "#604523", 8);
  m.tube(0, 0, 2.13, 2.61, r * 1.13, "#57401f", 8);
  m.tube(0, 0, 2.61, 2.72, r * 0.5, black, 8);
  m.tube(0, 0, 2.72, 2.74, r * 0.29, steel, 8);
  if (live) {
    m.pipe([0, 0, -2.8], [0, 0, -4.69], r, red, 8, 0.12);
    m.box([0, -0.47, 0.25], [2.16, 0.93, 1.2], glass, 0.19);
    m.box([0, 0.67, 0.26], [1.42, 0.49, 1.24], iron, 0.13);
    m.box([0, 0.92, 0.26], [0.68, 0.19, 0.5], steel);
  } else {
    m.tube(0, 0, -2.93, -2.79, r * 0.81, seam, 8);
  }
  const instances = new InstancedMesh(m.mesh(metal).geometry, metal, count);
  instances.frustumCulled = false;
  return instances;
}

export function feed(gun: Group, metal: ShaderMaterial, rapid: boolean) {
  const shells = rounds(8, metal, !rapid, false);
  const belt = rapid ? rounds(16, metal, false, true) : null;
  const pose = new Object3D();
  const ejected: number[] = [];
  gun.add(shells);
  if (belt) gun.add(belt);
  let lastAge = 99,
    lastTime = -1,
    lastShot = 0;
  return (time: number, age: number, shots?: number) => {
    const reset = time < lastTime || age > 2;
    if (reset) {
      ejected.length = 0;
      lastShot = 0;
    }
    const count = shots === undefined ? Number(age < lastAge) : Math.max(0, shots - lastShot);
    if (count && age < (rapid ? 0.48 : 0.4)) {
      for (let i = Math.min(8, count) - 1; i >= 0; i--) {
        ejected.unshift(time - age - i * 0.068 + (rapid ? 0.024 : 0.415));
        if (!rapid) ejected.unshift(time - age + 0.43);
      }
      ejected.length = Math.min(ejected.length, 8);
    }
    lastTime = time;
    lastAge = age;
    lastShot = shots ?? 0;
    let n = 0;
    for (let index = 0; index < ejected.length; index++) {
      const launch = ejected[index];
      const t = time - launch;
      if (t < 0 || t > 0.42) continue;
      const seed = Math.sin(launch * 179.3);
      const s = rapid || index % 2 ? 1 : -1;
      pose.position.set(
        s * ((rapid ? 8 : 7) + t * (rapid ? 44 + seed * 15 : 91 + seed * 21)),
        5 + (s < 0 ? 91 : 125 + seed * 18) * t - 326 * t * t,
        1 + t * (rapid ? 12 + seed * 16 : 54 + seed * 28),
      );
      pose.rotation.set(0.31 + t * (18 + seed * 12), s * (0.63 + t * 13), seed + t * 20);
      pose.scale.setScalar(0.68);
      pose.updateMatrix();
      shells.setMatrixAt(n++, pose.matrix);
    }
    shells.count = n;
    shells.visible = n > 0;
    if (n) shells.instanceMatrix.needsUpdate = true;
    if (!belt) return;
    const travel = 1 - MathUtils.smoothstep(age, 0, 0.068);
    for (let i = 0; i < 16; i++) {
      const t = (i + travel) * 2.06;
      const curve = t / 12;
      pose.scale.setScalar(1);
      pose.position.set(-9.61 - 13 * Math.sin(curve), 2.91 - 13 * (1 - Math.cos(curve)) + 0.48 * travel, 2 + t * 0.29);
      pose.rotation.set(-0.13 + curve * 0.14, -0.23 + curve * 0.31, curve);
      pose.updateMatrix();
      belt.setMatrixAt(i, pose.matrix);
    }
    belt.instanceMatrix.needsUpdate = true;
  };
}

export function solarHalo() {
  const mat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time: { value: 0 }, charge: { value: 1 } },
    vertexShader: `
      varying vec2 p;
      void main(){
        p=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 p;
      uniform float time, charge;
      float hash(vec2 d) { return fract(sin(dot(d,vec2(13.46,71.88)))*43758.54); }
      float noise(vec2 q){
        vec2 f=fract(q), i=floor(q);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        float a=atan(p.y,p.x+.0001);
        float r=length(p);
        // Torn outwards: long threads around the disc, never the same twice.
        vec2 dir=p/max(r,.001);
        float f=(noise(dir*3.1+vec2(time*.9,-r*3.))-.5)*.13+(noise(dir*9.-vec2(r*5.,time*2.3))-.5)*.07;
        float horizon=.419*charge;
        float corona=abs(r-horizon);
        float flare=max(0.,1.-corona*3.9+f*2.);
        float light=flare*flare*flare;
        vec3 c=mix(vec3(1.,.082,.014),vec3(1.,.91,.47),light);
        float stream=abs(r-horizon-.16+f*1.13);
        float loop=(1.-smoothstep(.004,.02,stream))*smoothstep(.21,1.,sin(a*3.+time*6.));
        float alpha=max(loop,.73*light);
        if(r<horizon-.01){
          c=vec3(.006,.002,.015)+vec3(.091,.019,.045)*pow(max(0.,r/max(.01,horizon)),7.);
          alpha=1.;
        }
        gl_FragColor=vec4(c,alpha);
        #include <colorspace_fragment>
      }`,
  });
  const halo = new Mesh(new PlaneGeometry(16, 16), mat);
  halo.position.set(0, 0.52, 15.67);
  return halo;
}

export function shatter(metal: ShaderMaterial) {
  const shard = new Casting();
  shard.pipe([0, 0, 0], [0, 2.1, 0], 0.67, glass, 4, 0.05);
  shard.pipe([0, 0.03, 0], [0, -1.3, 0], 0.67, steel, 4, 0.05);
  const fragments = new InstancedMesh(shard.mesh(metal).geometry, metal, 24);
  const pose = new Object3D();
  fragments.frustumCulled = false;
  function animate(impact: number, offset: number) {
    fragments.visible = impact > 0 && impact < 0.42;
    if (!fragments.visible) return;
    const t = impact / 0.42;
    for (let i = 0; i < 24; i++) {
      const a = i * 2.4;
      const dist = (1 - (1 - t) ** 2) * (12 + (i % 6) * 5);
      pose.position.set(-12 * offset + Math.cos(a) * dist, 17 + Math.sin(a) * dist - 17 * t * t, -10 + t * (i % 5) * 5);
      pose.scale.setScalar((1 - t) * (0.51 + (i % 5) * 0.19));
      pose.rotation.set(i + t * 8, a, -a + t * 6);
      pose.updateMatrix();
      fragments.setMatrixAt(i, pose.matrix);
    }
    fragments.instanceMatrix.needsUpdate = true;
  }
  return { fragments, animate };
}

export function exhaust() {
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time: { value: 0 }, strength: { value: 0 } },
    vertexShader: `
      varying vec2 p, screen;
      void main(){
        p=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        screen=gl_Position.xy/gl_Position.w;
      }`,
    fragmentShader: `
      varying vec2 p, screen;
      uniform float time, strength;
      float hash(vec2 d) { return fract(sin(dot(d,vec2(13.46,71.88)))*43758.54); }
      float noise(vec2 q){
        vec2 f=fract(q), i=floor(q);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec2 uv=p;
        float y=uv.y;
        vec2 q=uv*vec2(8.,7.)-vec2(0.,time*3.);
        float x=uv.x-.35-.29*y+.12*(noise(q)-.5)+sin(y*7.-time*4.)*.047;
        float width=.12+.25*y;
        float alpha=(1.-smoothstep(.0,width,abs(x)))*smoothstep(.01,.19,y)*(1.-smoothstep(.28,.97,y));
        alpha*=smoothstep(.023,.09,length(screen))*strength*(.14+.52*noise(q)+.26*noise(q*3.2));
        gl_FragColor=vec4(mix(vec3(.43,.23,.13),vec3(.27,.32,.33),smoothstep(.02,.39,y)),alpha);
        #include <colorspace_fragment>
      }`,
  });
  const smoke = new Mesh(new PlaneGeometry(32, 32), material);
  smoke.renderOrder = 1;
  return smoke;
}

/** Seconds the jaguar's blast is on screen: fire for the first tenth, torn smoke for the rest. */
export const BLAST_TIME = 0.5;
/** Burning powder out of two barrels: a white heart, ragged tongues of fire, then the smoke it leaves. */
export function blast(tip: number) {
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    // Premultiplied: fire adds light and smoke covers, in the same quad.
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
    uniforms: { age: { value: 9 }, seed: { value: 0 } },
    vertexShader: `
      varying vec2 p, screen;
      void main(){
        p=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        screen=gl_Position.xy/gl_Position.w;
      }`,
    fragmentShader: `
      varying vec2 p, screen;
      uniform float age, seed;
      float hash(vec2 d) { return fract(sin(dot(d,vec2(127.1,311.7)))*43758.5453); }
      float noise(vec2 q){
        vec2 i=floor(q), f=fract(q);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
      float fbm(vec2 q){ return noise(q)*.53+noise(q*2.1+5.)*.28+noise(q*4.3+2.)*.19; }
      void main(){
        float out1=1.-exp(-age*46.);
        float r=length(p);
        vec2 dir=p/max(r,.001);
        // Gas tears outwards: the noise is stretched along the radius and breaks the edge into ragged tongues.
        float tongue=noise(dir*1.9+seed*3.7)*.6+noise(dir*4.6-seed*2.)*.4;
        float torn=fbm(p*vec2(6.,5.)-dir*age*17.+seed*5.);
        float fine=noise(p*19.-dir*age*40.+seed*9.);
        float edge=(.2+.62*pow(tongue,1.8))*(.6+.4*out1);
        float body=1.-smoothstep(0.,edge,r+((torn-.5)*.44+(fine-.5)*.16)*smoothstep(0.,.16,r)*edge*1.5);
        float burn=1.-smoothstep(.022,.11,age);
        float heat=clamp(body*1.3-(1.-burn)*.95,0.,1.);
        vec3 fire=mix(vec3(.5,.035,.003),vec3(1.7,.43,.06),smoothstep(.08,.42,heat));
        fire=mix(fire,vec3(3.2,2.1,1.1),smoothstep(.5,.95,heat))*smoothstep(0.,.22,heat)*burn;
        fire+=vec3(.5,.13,.025)*pow(max(0.,1.-r*1.25),4.)*burn;
        // Smoke opens up behind the fire and drifts apart.
        float wide=.3+.55*(1.-exp(-age*7.));
        vec2 q=p-vec2(0.,age*.5);
        float cloud=fbm(q*(3.4-age*2.)+seed*3.+vec2(0.,-age*1.5));
        float smoke=(1.-smoothstep(wide*.3,wide,length(q)+(cloud-.5)*.8))*smoothstep(.02,.09,age)*pow(max(0.,1.-age/${BLAST_TIME.toFixed(2)}),1.6)*.62*smoothstep(.2,.7,cloud);
        vec3 grey=mix(vec3(.16,.085,.05),vec3(.075,.07,.072),smoothstep(.05,.2,age));
        float clear=.3+.7*smoothstep(.0,.16,length(screen));
        float rim=1.-smoothstep(.82,1.,r);
        gl_FragColor=vec4((grey*smoke+fire)*clear*rim,smoke*clear*rim);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const flash = new Mesh(new PlaneGeometry(118, 118), material);
  flash.name = "muzzle";
  flash.renderOrder = 2;
  flash.position.set(0, 1, tip);
  return flash;
}
