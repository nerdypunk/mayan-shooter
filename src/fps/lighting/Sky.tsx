import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { shared } from "../../voxel/material";
import { useFrame } from "@react-three/fiber";
import { FRAME } from "../core/system";
import { bolt, look } from "./waveMood";

export function noiseTile() {
  const data = new Uint8Array(256 * 256);
  let n = 5211;
  for (let i = 0; i < data.length; ++i) {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    data[i] = n >>> 24;
  }
  const tex = new THREE.DataTexture(data, 256, 256, THREE.RedFormat);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

const sky = /* glsl */ `
  uniform sampler2D grain;
  uniform vec3 sunDirection, sunHaze, fogColor;
  uniform float time, skyDrain, cover, flash, boltSeed;
  uniform vec3 skyTint, corona, boltDir;
  uniform bool lowCost;
  varying vec3 ray;

  float noise(vec2 uv) {
    return texture2D(grain, uv / 256.).r;
  }
  float clouds(vec2 p) {
    float billow = noise(p) * .5 + noise(p*2.14) * .28 + noise(p*4.8)*.15 + noise(p*10.)*.07;
    return billow;
  }
  void main(){
    vec3 d = normalize(ray);
    float h = max(d.y,0.);
    vec3 v = d;
    float r = length(d - sunDirection);
    float rim = abs(r - .091);
    float glow = exp(-3.2*r);
    vec3 horizon = mix(fogColor, sunHaze, pow(max(dot(d,sunDirection),0.),6.)*.65);
    vec3 color = mix(vec3(.89,.223,.097),vec3(.125,.058,.117),smoothstep(.09,.41,h));
    color = mix(color,vec3(.013,.009,.038),smoothstep(.31,.68,h));
    color += vec3(1.,.38,.09)*glow*min(corona,1.);
    vec2 uv = v.xz / max(.1,v.y+.12);
    vec2 wind = vec2(time*.012,0.);
    float a = clouds(uv*2.1+wind+vec2(56.7,21.));
    float b = lowCost ? .5 : clouds(uv*7.4+wind*1.75);
    float storm = smoothstep(.35-.2*cover,.65-.17*cover,a + .24*(b-.5));
    float lining = smoothstep(.3,.46,a)*(1.-smoothstep(.46,.54,a));
    vec3 smoke = mix(vec3(.165,.049,.054),vec3(.044,.022,.048),smoothstep(.1,.39,h));
    color = mix(color,smoke,storm*mix(.94,1.,cover));
    color += vec3(1.,.19,.05)*lining*(.05+.6*glow)*b*corona;
    color += vec3(1.14,.51,.16)*exp(-4.9*r)*(.48+.58*b)*(1.-.55*storm)*min(corona,1.);
    vec2 stars=d.xy*380.+d.z*74.;
    float star = step(.995, noise(floor(stars)+.5))*(1.-smoothstep(.07,.41,length(fract(stars)-.5)));
    color += vec3(.57,.54,.56)*star*smoothstep(.18,.51,h)*(1.-storm*.8)*(1.-cover);
    color += vec3(1.,.21,.015)*exp(-rim*35.)*(1.2-.68*storm)*corona;
    color = mix(vec3(.014,.009,.016)+vec3(.09,.038,.012)*pow(clamp(r/.091,0.,1.),6.),color,smoothstep(.088,.091,r));
    float ring = exp(-rim*290.) * (2.2+2.*b);
    color += vec3(1.,.65,.19)*ring*corona;
    color += vec3(1.,.16,.01)*(.55+.45*b)*exp(-abs(r-.131)*690.)*corona;
    color = mix(horizon,color,smoothstep(.0,.094,h));
    color = mix(color,vec3(dot(color,vec3(.3,.59,.11))),skyDrain)*skyTint;
    if (flash > 0.) {
      vec3 b0=normalize(vec3(boltDir.x,.2,boltDir.z));
      float far=length(d-b0);
      // The clouds light up from inside, around the stroke.
      color+=vec3(.42,.5,.68)*flash*(.04+1.1*exp(-far*3.4))*(.3+1.5*a*b);
      float off=dot(normalize(d.xz),normalize(vec2(-boltDir.z,boltDir.x)));
      float path=(noise(vec2(h*26.,boltSeed))-.5)*.1+(noise(vec2(h*120.,boltSeed+7.))-.5)*.016;
      float branch=path+max(0.,.21-h)*(.5+noise(vec2(h*260.,boltSeed+3.))*.5);
      float line=exp(-abs(off-path)*950.)+.3*exp(-abs(off-path)*130.);
      line+=.4*exp(-abs(off-branch)*1500.)*step(.1,h)*step(h,.21);
      line*=step(0.,dot(d.xz,boltDir.xz))*(1.-smoothstep(.24,.4,h));
      color+=vec3(.8,.88,1.)*line*flash*flash*3.;
    }
    if (h<.25) {
      vec2 az=normalize(d.xz);
      float sun=pow(max(dot(d,sunDirection),0.),4.);
      for(int i=0;i<3;++i){
        float t=float(i);
        vec2 arc=az*(5.+1.6*t)+vec2(55.,37.)*t;
        float crest=.075-.031*t+.163*clouds(arc)+noise(arc*31.)*.011;
        vec3 ridge=mix(vec3(.27,.092,.087),vec3(.078,.04,.061),t*.48);
        ridge+=vec3(.53,.21,.074)*sun*min(corona,1.);
        ridge+=vec3(.097,.059,.046)*smoothstep(.0,.105,crest-h);
        ridge=mix(ridge,vec3(dot(ridge,vec3(.3,.59,.11))),skyDrain)*skyTint;
        color=mix(color,ridge,1.-smoothstep(crest-.002,crest+.001,h));
      }
    }
    gl_FragColor = vec4(color,1.);
    #include <colorspace_fragment>
  }
`;

export function Sky() {
  // Built here and not as JSX: React Three Fiber copies each uniform, and the copies never hear of a change.
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          ...shared,
          grain: { value: noiseTile() },
          skyTint: { value: look.sky },
          corona: { value: look.corona },
          skyDrain: { value: 0 },
          cover: { value: 0 },
          flash: { value: 0 },
          boltSeed: { value: 0 },
          boltDir: { value: bolt.dir },
        },
        vertexShader: `
          varying vec3 ray;
          void main(){
            ray = position;
            gl_Position = (projectionMatrix * vec4(mat3(viewMatrix)*position,1.)).xyww;
          }
        `,
        fragmentShader: sky,
      }),
    [],
  );
  useFrame(() => {
    const u = material.uniforms;
    u.skyDrain.value = look.skyDrain;
    u.cover.value = look.cover;
    u.flash.value = bolt.flash;
    u.boltSeed.value = bolt.seed;
  }, FRAME.visuals);
  useEffect(
    () => () => {
      material.uniforms.grain.value.dispose();
      material.dispose();
    },
    [material],
  );
  return (
    <mesh frustumCulled={false} renderOrder={900} material={material}>
      <boxGeometry />
    </mesh>
  );
}
