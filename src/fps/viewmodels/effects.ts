import { Group, InstancedMesh, MathUtils, Mesh, Object3D, PlaneGeometry, ShaderMaterial } from "three";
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
    if (count && age < 0.48) {
      for (let i = Math.min(8, count) - 1; i >= 0; i--) {
        ejected.unshift(time - age - i * 0.068 + (rapid ? 0.024 : 0.135));
        if (!rapid) ejected.unshift(time - age + 0.152);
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
      void main(){
        vec2 q=floor(p*108.)/108.;
        float a=atan(q.y,q.x+.0001);
        float r=length(q);
        float f=sin(a*6.+time*5.+r*14.)*.04+sin(a*13.-time*9.)*.019+sin(a*39.+time*11.)*.009;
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
        vec2 uv=floor(p*104.)/104.;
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
