import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { shared } from "../../voxel/material";

function noiseTile() {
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
  uniform float time;
  uniform bool lowCost;
  varying vec3 ray;

  float noise(vec2 uv) {
    return texture2D(grain, uv / 256.).r;
  }
  float clouds(vec2 p) {
    float billow = noise(p) * .5 + noise(p*2.14) * .28 + noise(p*4.8)*.15 + noise(p*10.)*.07;
    return floor(billow*18.)/18.;
  }
  void main(){
    vec3 d = normalize(ray);
    float h = max(d.y,0.);
    vec3 v = normalize(floor(d*445.)/445.);
    float r = length(d - sunDirection);
    float rim = abs(r - .091);
    float glow = exp(-3.2*r);
    vec3 horizon = mix(fogColor, sunHaze, pow(max(dot(d,sunDirection),0.),6.)*.65);
    vec3 color = mix(vec3(.92,.147,.058),vec3(.14,.022,.069),smoothstep(.06,.38,h));
    color = mix(color,vec3(.011,.008,.038),smoothstep(.31,.68,h));
    color += vec3(1.,.38,.09)*glow;
    vec2 uv = v.xz / max(.1,v.y+.12);
    vec2 wind = vec2(time*.032,0.);
    float a = clouds(uv*3.+wind);
    float b = lowCost ? .5 : clouds(uv*6.4+wind*1.75);
    float storm = smoothstep(.31,.68,a + .24*(b-.5));
    float lining = smoothstep(.3,.46,a)*(1.-smoothstep(.46,.54,a));
    vec3 smoke = mix(vec3(.16,.027,.054),vec3(.019,.009,.036),smoothstep(.04,.39,h));
    color = mix(color,smoke,storm*.94);
    color += vec3(1.,.19,.05)*lining*(.05+.6*glow)*b;
    float star = step(.995, noise(floor(uv*212.)+.5));
    color += vec3(1.,.64,.32)*star*smoothstep(.36,.72,h)*(1.-storm);
    color += vec3(1.,.21,.015)*exp(-rim*35.)*(1.2-.68*storm);
    color = mix(vec3(.008,.003,.012),color,smoothstep(.084,.092,r));
    float corona = exp(-rim*290.) * (2.2+2.*b);
    color += vec3(1.,.65,.19)*corona;
    color += vec3(1.,.16,.01)*(.55+.45*b)*exp(-abs(r-.131)*690.);
    color = mix(horizon,color,smoothstep(.0,.094,h));
    gl_FragColor = vec4(color,1.);
    #include <colorspace_fragment>
  }
`;

export function Sky() {
  const uniforms = useMemo(() => ({ ...shared, grain: { value: noiseTile() } }), []);
  useEffect(() => () => uniforms.grain.value.dispose(), [uniforms]);
  return (
    <mesh frustumCulled={false} renderOrder={900}>
      <boxGeometry />
      <shaderMaterial
        side={THREE.BackSide}
        depthWrite={false}
        uniforms={uniforms}
        vertexShader={`
          varying vec3 ray;
          void main(){
            ray = position;
            gl_Position = (projectionMatrix * vec4(mat3(viewMatrix)*position,1.)).xyww;
          }
        `}
        fragmentShader={sky}
      />
    </mesh>
  );
}
