import { useLayoutEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { shared } from "../../voxel/material";

export type FireSite = [number, number, number, ("jade" | "torch")?];
const sites: FireSite[] = [
  [-3, 0, 1],
  [3, 0, 1],
  [-11.3, 0, 16.4, "torch"],
  [-7.5, 0, 16.4, "torch"],
  [22, 0, 19, "torch"],
  [26, 0, 19, "torch"],
  [-18.5, 0, 32, "jade"],
  [-14.5, 0, 32],
  [-18, 0, 48.4],
  [-15, 0, 48.4],
  [-11, 0, 49],
  [1, 0, 49],
  [-4, 0, -24, "torch"],
  [2, 0, -24, "torch"],
  [-4, 0, 95],
  [3, 0, 95],
  [26, 0, 143, "jade"],
  [47, 0, 143],
  [32.7, 0, 151],
  [40.9, 0, 151],
  [32.7, 0, 181],
  [40.9, 0, 181],
  [25.75, 3, 157, "torch"],
  [48, 3, 157, "torch"],
  [25.75, 3, 170.5, "jade"],
  [48, 3, 170.5, "jade"],
  [8, 0, 197],
  [8, 0, 211],
  [43, 0, 197, "torch"],
  [43, 0, 211, "torch"],
  [57, 0, 197],
  [57, 0, 211],
  [53, 0, 202, "jade"],
  [53, 0, 207, "jade"],
  [67, 3.5, 197],
  [67, 3.5, 211],
  [73.5, 10.5, 197],
  [73.5, 10.5, 211],
  [83, 21, 199.5],
  [83, 21, 208.5],
  [13, 0, 228],
  [18, 0, 228],
  [-11, 0, 230, "torch"],
  [7, 0, 230, "torch"],
  [-14, 12, 286],
  [10, 12, 286],
  [15, 12, 317],
  [15, 12, 337],
  [44, 12, 323],
  [44, 12, 337],
  [42, 12, 328, "jade"],
  [42, 12, 332, "jade"],
  [95, 12, 278],
  [95, 12, 293],
  [99, 12, 247],
  [113, 12, 247],
  [54, 16, 324],
  [54, 16, 336],
  [59, 24, 324],
  [59, 24, 336],
  [64, 32, 324],
  [64, 32, 336],
];

function place(sites: FireSite[]) {
  return sites.map(([x, y, z, type]) => ({
    position: new THREE.Vector3(x, y + (type === "torch" ? 1.84 : 1.26), z),
    color: new THREE.Color(type === "jade" ? "#39ffd9" : "#ff7924"),
    torch: type === "torch",
  }));
}
type Fixtures = ReturnType<typeof place>;

function fireVolume(fixtures: Fixtures) {
  const w = 80,
    h = 20,
    d = 200;
  const texels = new Uint8Array(w * h * d * 2);
  for (const { position: p, color, torch } of fixtures) {
    const cx = (p.x + 32) / 2,
      cy = (p.y + 2) / 2,
      cz = (p.z + 40) / 2;
    for (let z = Math.max(0, Math.floor(cz) - 5); z <= Math.min(d - 1, cz + 5); z++)
      for (let y = Math.max(0, Math.floor(cy) - 5); y <= Math.min(h - 1, cy + 5); y++)
        for (let x = Math.max(0, Math.floor(cx) - 5); x <= Math.min(w - 1, cx + 5); x++) {
          const r2 = 4 * ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 + (z + 0.5 - cz) ** 2);
          const light = ((torch ? 11 : 26) * Math.max(0, 1 - r2 / 100) ** 2) / (3 + r2);
          const index = 2 * ((z * h + y) * w + x) + (color.g > color.r ? 1 : 0);
          texels[index] = Math.min(255, texels[index] + Math.round(light * 52));
        }
  }
  const texture = new THREE.Data3DTexture(texels, w, h, d);
  texture.format = THREE.RGFormat;
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function stands(fixtures: Fixtures) {
  const box = new THREE.BoxGeometry();
  const stone = new THREE.MeshLambertMaterial();
  const mesh = new THREE.InstancedMesh(box, stone, fixtures.length * 6);
  const matrix = new THREE.Matrix4();
  let i = 0;
  for (const { position: p, torch } of fixtures) {
    function layer(w: number, y: number, h: number, color: string) {
      matrix.makeScale(w, h, w).setPosition(p.x, p.y + y, p.z);
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i++, new THREE.Color(color));
    }
    if (torch) {
      layer(0.14, -1.03, 1.63, "#5f4038");
      layer(0.23, -0.33, 0.32, "#aa6634");
      layer(0.28, -0.19, 0.1, "#382329");
    } else {
      layer(0.87, -1.14, 0.24, "#564453");
      layer(0.62, -0.94, 0.16, "#ac7552");
      layer(0.49, -0.68, 0.39, "#48323b");
      layer(0.72, -0.45, 0.17, "#996045");
      layer(0.95, -0.3, 0.17, "#392431");
      layer(1.08, -0.17, 0.13, "#bd7647");
    }
  }
  mesh.count = i;
  return mesh;
}

function flames(fixtures: Fixtures) {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { time: shared.time },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 tint;
      varying float seed;
      void main(){
        vUv=uv;
        tint=instanceColor;
        seed=float(gl_InstanceID);
        vec4 p=viewMatrix*instanceMatrix[3];
        p.xy+=position.xy*instanceMatrix[0].x;
        gl_Position=projectionMatrix*p;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying vec3 tint;
      varying float seed;
      uniform float time;
      float hash(float p){return fract(sin(p*541.37)*345.91);}
      void main(){
        vec2 uv = (vUv-.5)*5.;
        float t=floor(time*15.)/15.+seed;
        vec2 p=floor(uv*25.)/25.;
        float h=p.y+.19;
        float halo = max(0.,1.-length(uv-vec2(0.,.24))*.43);
        float s = sin(t*9.+p.y*6.);
        float width = abs(p.x+.092*h*s+.027*sin(t*17.+p.y*8.));
        float fire = h*.94+width*2.62-.071*s-.124*sin(t*11.+p.x*29.);
        vec3 col=tint*pow(halo,4.)*.28;
        float noise=hash(dot(p,vec2(11.,47.))+floor(t*14.));
        fire+=.36*(noise-.5);
        if(h>=-.02 && fire<.94) col+=tint*(.74+5.*(1.-fire))+mix(vec3(7.,4.,1.6),vec3(1.,6.,5.),step(tint.r,tint.g))*(1.-smoothstep(.21,.68,fire));
        float k=floor(uv.x*36.);
        float y=fract(hash(k+seed)*15.+t*.64)*1.88;
        if(abs(uv.y-y)<.019 && abs(uv.x)<.43 && y>.27 && hash(k+seed)>.47) col+=tint*2.1;
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(), material, fixtures.length);
  fixtures.forEach(({ position, color, torch }, i) => {
    const s = torch ? 3.4 : 5;
    mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(s, s, s).setPosition(position));
    mesh.setColorAt(i, color);
  });
  return mesh;
}

export function Fires({ low, locations = sites }: { low: boolean; locations?: FireSite[] }) {
  const fixtures = useMemo(() => place(locations), [locations]);
  const bases = useMemo(() => stands(fixtures), [fixtures]);
  const fire = useMemo(() => flames(fixtures), [fixtures]);
  const pool = useMemo(() => Array.from({ length: low ? 0 : 2 }, () => new THREE.PointLight(0xffffff, 0, 10)), [low]);
  useLayoutEffect(() => {
    const volume = fireVolume(fixtures);
    shared.fireVolume.value = volume;
    return () => {
      shared.fireVolume.value = null;
      volume.dispose();
      for (const m of [bases, fire]) {
        m.dispose();
        m.geometry.dispose();
        m.material.dispose();
      }
    };
  }, [bases, fire, fixtures]);
  const nearby = useMemo(() => fixtures.map((f, i) => ({ ...f, i, d: Infinity })), [fixtures]);
  useFrame(({ camera, clock }) => {
    if (low) return;
    for (const f of nearby) f.d = f.position.distanceToSquared(camera.position);
    nearby.sort((a, b) => a.d - b.d);
    const t = clock.elapsedTime;
    pool.forEach((light, i) => {
      const f = nearby[i];
      light.position.copy(f.position);
      light.color.copy(f.color);
      const range = Math.min(144, nearby[pool.length].d);
      const fade = THREE.MathUtils.smoothstep(range - f.d, 0, range * 0.48);
      light.intensity =
        fade * (f.torch ? 7 : 19) * (1 + 0.1 * Math.sin(13 * t + f.i) + 0.08 * Math.sin(22 * t + f.i * 3));
    });
  });
  return (
    <>
      {locations === sites && <primitive object={bases} />}
      <primitive object={fire} />
      {pool.map((l) => (
        <primitive key={l.uuid} object={l} />
      ))}
    </>
  );
}
