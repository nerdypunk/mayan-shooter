import * as THREE from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { MAX_LIGHTS, shared } from "../../voxel/material";
import { pallor } from "./hurt";
import { noiseTile } from "./Sky";
import { bolt, look } from "./waveMood";

const vertexShader = `
  varying vec2 vUv;
  void main(){
    vUv=uv;
    gl_Position=vec4(position.xy,0.,1.);
  }
`;

function pass(source: THREE.Texture, fragment: string, glow?: THREE.Texture) {
  return new FullScreenQuad(
    new THREE.ShaderMaterial({
      uniforms: { image: { value: source }, glow: { value: glow }, gun: { value: look.gun }, pallor },
      depthWrite: false,
      depthTest: false,
      vertexShader,
      fragmentShader: `
      varying vec2 vUv;
      uniform sampler2D image, glow;
      uniform vec3 gun;
      uniform float pallor;
      ${fragment}
    `,
    }),
  );
}

/** The air of a wave's mood, drawn over the finished world by the hook in LightingRig. */
export const airPass = {
  /** Drawn after the air, so the fog behind a flake doesn't cover it. */
  weather: new THREE.Scene(),
  draw: null as ((gl: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera) => void) | null,
  /** xyz and strength, negative for the jade ones. */
  fires: [] as THREE.Vector4[],
};
const FIRES = 8;

/** Without post-processing there is no air: a mood only colours the world (not the sky, which has its own). */
export const lowTint = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({
    uniforms: { tint: { value: look.ambient } },
    vertexShader: "void main(){gl_Position=vec4(position.xy,.99999,1.);}",
    fragmentShader: "uniform vec3 tint; void main(){gl_FragColor=vec4(pow(tint,vec3(.45)),1.);}",
    transparent: true,
    depthWrite: false,
    depthFunc: THREE.GreaterDepth,
    blending: THREE.CustomBlending,
    blendSrc: THREE.ZeroFactor,
    blendDst: THREE.SrcColorFactor,
  }),
);
lowTint.frustumCulled = false;
lowTint.renderOrder = -1;

function createAir(source: THREE.WebGLRenderTarget) {
  const uniforms = {
    image: { value: source.texture },
    depth: { value: source.depthTexture },
    noise: { value: noiseTile() },
    time: shared.time,
    sunDirection: shared.sunDirection,
    dynPos: shared.dynPos,
    dynColor: shared.dynColor,
    dynCount: shared.dynCount,
    fires: { value: Array.from({ length: FIRES }, () => new THREE.Vector4(0, -999, 0, 0)) },
    lens: { value: new THREE.Vector4() },
    eye: { value: new THREE.Vector3() },
    turn: { value: new THREE.Matrix3() },
    ambient: { value: look.ambient },
    air: { value: look.air },
    sunHaze: { value: look.sunHaze },
    fill: { value: 0 },
    fire: { value: 1 },
    drain: { value: 0 },
    haze: { value: 0 },
    ground: { value: 0 },
    fogHeight: { value: 1 },
    glow: { value: 0 },
    flash: { value: 0 },
    boltDir: { value: bolt.dir },
  };
  const quad = new FullScreenQuad(
    new THREE.ShaderMaterial({
      uniforms,
      defines: { FIRES, MAX_DYNAMIC: MAX_LIGHTS },
      depthFunc: THREE.AlwaysDepth,
      vertexShader,
      fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform sampler2D image, noise;
      uniform highp sampler2D depth;
      uniform vec4 fires[FIRES], dynPos[MAX_DYNAMIC], lens;
      uniform vec3 dynColor[MAX_DYNAMIC], eye, ambient, air, sunHaze, sunDirection, boltDir;
      uniform mat3 turn;
      uniform int dynCount;
      uniform float time, fill, fire, drain, haze, ground, fogHeight, glow, flash;
      float sat(float x){return clamp(x,0.,1.);}
      float sq(float x){return x*x;}
      float billow(vec3 p){
        vec2 q=p.xz*.0011+p.y*vec2(.0017,-.0013);
        vec2 wind=vec2(time*.0011,time*.0004);
        return texture2D(noise,q+wind).r*.62+texture2D(noise,q*2.7-wind*1.6+.37).r*.38;
      }
      // Every point the mist is read at is a place in the world, never "so many metres from the eye": otherwise
      // the banks slide along with whoever runs through them.
      float banks(vec3 p){return smoothstep(.3,.68,billow(p));}
      // A sheet of mist lying this far above the eye: where the ray meets it, and how much it shows. It fades
      // where it meets the eye, the surface behind it, and far away.
      vec2 sheet(float off,float slope,float range){
        float t=off/slope;
        return vec2(t,smoothstep(.05,.35,abs(off))*smoothstep(1.,4.,t)*sat(range-t)/(1.+t*t*.0006));
      }
      // How much mist lies along the ray between a and b, over a floor at this height.
      float layer(float base,vec3 V,float a,float b){
        float e=eye.y-base;
        float t=-e/V.y;
        if(V.y<0.)b=min(b,t);else a=max(a,t);
        if(b<=a)return 0.;
        return (exp(-max(e+V.y*a,0.)/fogHeight)-exp(-max(e+V.y*b,0.)/fogHeight))*fogHeight/V.y;
      }
      // The same, only over this rectangle (west, north, east, south).
      float terrace(vec4 box,vec3 V,float a,float b){
        vec2 p=(box.xy-eye.xz)/V.xz,q=(box.zw-eye.xz)/V.xz;
        vec2 from=min(p,q),to=max(p,q);
        a=max(a,max(from.x,from.y));
        b=min(b,min(to.x,to.y));
        return b>a?layer(12.,V,a,b):0.;
      }
      void main(){
        vec3 c=max(texture2D(image,vUv).rgb,vec3(0.));
        float z=texture2D(depth,vUv).r;
        bool sky=z>=1.;
        vec3 ray=turn*vec3((vUv*2.-1.)*lens.xy,-1.);
        vec3 V=normalize(ray);
        float range=sky?700.:length(ray)*lens.z*lens.w/(lens.w-z*(lens.w-lens.z));
        vec3 P=eye+V*range;
        // Flames, shots, embers and eyes already shine by themselves.
        float hot=smoothstep(sky?1.6:.5,sky?3.5:1.5,max(c.r,max(c.g,c.b)));
        vec3 lit=vec3(0.);
        for(int i=0;i<FIRES;i++){
          float power=abs(fires[i].w);
          vec3 tone=fires[i].w<0.?vec3(.05,.75,.62):vec3(1.,.36,.09);
          vec3 to=fires[i].xyz-eye;
          // Its light scattered along the line of sight, as far as the surface.
          float b=dot(to,V);
          float h=max(dot(to,to)-b*b,0.)+.5;
          if(h>=169.)continue;
          h=sqrt(h);
          lit+=tone*power*atan(range*h,h*h-(range-b)*b)/h*sq(sat(1.-h/13.));
        }
        if(!sky){
          float fires1=0.;
          for(int i=0;i<FIRES;i++){
            vec3 to=fires[i].xyz-P;
            float d2=dot(to,to);
            if(d2<196.)fires1+=abs(fires[i].w)*sq(1.-d2/196.)*(.57/(.89+d2)+.155/(3.9+d2));
          }
          float shots=0.;
          for(int i=0;i<MAX_DYNAMIC;i++){
            if(i>=dynCount)break;
            shots+=dot(dynColor[i],vec3(.5))*sq(sat(1.-distance(dynPos[i].xyz,P)/dynPos[i].w));
          }
          // The world came lit by the plain eclipse: swap that light for the mood's and keep the rest.
          const float plain=.23;
          float was=plain+fires1+shots;
          vec3 light=plain*ambient+fires1*fire+shots+fill*sq(sat(1.-range/38.));
          if(flash>0.){
            vec3 n=cross(dFdx(P),dFdy(P));
            n/=max(length(n),1e-9);
            light+=vec3(.62,.74,1.)*flash*(.1+.85*max(0.,dot(n,boltDir)));
          }
          c=mix(c,vec3(dot(c,vec3(.3,.59,.11))),drain*plain/was*(1.-hot));
          c*=mix(light/was,vec3(1.),hot);
        }
        vec3 W=mix(V,step(0.,V)*.004-.002,lessThan(abs(V),vec3(.002)));
        float reach=max(0.,range-2.5);
        // It lies on the plaza and on the two terraces of the acropolis.
        float low=layer(0.,W,2.5,range);
        if(max(eye.y,P.y)>12.)low+=terrace(vec4(-33.,241.,139.,375.),W,2.5,range)+terrace(vec4(58.,220.,139.,241.),W,2.5,range);
        float base=!sky&&P.y>11.9&&P.z>219.&&P.z<376.&&P.x>-34.&&P.x<140.?12.:0.;
        vec2 knee=sheet(base+.35-eye.y,W.y,range),waist=sheet(base+1.-eye.y,W.y,range);
        float rolls=banks(vec3(eye.x+W.x*knee.x,0.,eye.z+W.z*knee.x));
        float wisps=smoothstep(.2,.8,texture2D(noise,(eye.xz+W.xz*waist.x)*.0017+time*vec2(.0011,.0004)).r);
        float bank=.5+.4*(banks(P)-.5)/(1.+range*range*.0006)+.35*(rolls-.5)*knee.y+.25*(wisps-.5)*waist.y;
        float thick=ground*low*(.3+1.25*bank)+haze*(sky?170.*exp(-max(V.y,0.)*5.5):reach);
        float fog=min(1.-exp(-thick),.95);
        vec3 mist=air*(.72+.5*bank);
        mist+=sunHaze*.16*pow(max(dot(V,sunDirection),0.),7.);
        mist+=vec3(.3,.36,.5)*flash*(.12+.6*pow(max(dot(V,normalize(vec3(boltDir.x,.1,boltDir.z))),0.),5.));
        c=mix(c,mist,fog*(1.-.8*hot));
        c+=lit*glow*(.0011+.0035*min(haze*12.+ground*exp(-1.6/fogHeight)*2.,1.));
        // Alpha stays empty here, so the gun that comes next can be told apart.
        gl_FragColor=vec4(c,0.);
        gl_FragDepth=z;
      }`,
    }),
  );
  const sites = airPass.fires.map((fire) => ({ fire, d: 0 }));
  return {
    render(gl: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera) {
      if (sites.length !== airPass.fires.length) sites.splice(0, Infinity, ...airPass.fires.map((fire) => ({ fire, d: 0 })));
      const u = uniforms;
      const p = camera.projectionMatrix.elements;
      u.lens.value.set(1 / p[0], 1 / p[5], camera.near, camera.far);
      u.eye.value.setFromMatrixPosition(camera.matrixWorld);
      u.turn.value.setFromMatrix4(camera.matrixWorld);
      const { x, y, z } = u.eye.value;
      for (const site of sites) site.d = (site.fire.x - x) ** 2 + (site.fire.y - y) ** 2 + (site.fire.z - z) ** 2;
      sites.sort((a, b) => a.d - b.d);
      for (let i = 0; i < FIRES; i++) if (sites[i]) u.fires.value[i].copy(sites[i].fire);
      for (const key of ["fill", "fire", "drain", "haze", "ground", "fogHeight", "glow"] as const) u[key].value = look[key];
      u.flash.value = bolt.flash;
      quad.render(gl);
    },
    dispose() {
      uniforms.noise.value.dispose();
      quad.material.dispose();
      quad.dispose();
    },
  };
}

export function pipeline() {
  const scene = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(1, 1) });
  const airy = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  const air = createAir(scene);
  let drawn = false;
  function draw(gl: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera) {
    if (!look.active || gl.getRenderTarget() !== scene) return;
    airy.setSize(scene.width, scene.height);
    gl.setRenderTarget(airy);
    air.render(gl, camera);
    gl.render(airPass.weather, camera);
    drawn = true;
  }
  airPass.draw = draw;
  const bright = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  const blur = bright.clone();
  const extract = pass(
    scene.texture,
    `
    void main(){
      vec2 px = 1. / vec2(textureSize(image,0));
      vec3 c = .25 * (texture2D(image,vUv+px).rgb + texture2D(image,vUv-px).rgb
        + texture2D(image,vUv+vec2(px.x,-px.y)).rgb + texture2D(image,vUv+vec2(-px.x,px.y)).rgb);
      gl_FragColor = vec4(min(c,vec3(5.))*smoothstep(.45,1.2,max(max(c.r,c.g),c.b)),1.);
    }
  `,
  );
  const spread = pass(
    bright.texture,
    `
    void main(){
      vec2 px = 1.5/vec2(textureSize(image,0));
      vec3 c = vec3(0.);
      for (int i=-2;i<=2;i++) for (int j=-2;j<=2;j++){
        vec2 p = vec2(i,j);
        c += texture2D(image,vUv+p*px).rgb*(3.-abs(p.x))*(3.-abs(p.y));
      }
      gl_FragColor = vec4(c/81.,1.);
    }
  `,
  );
  const grade = pass(
    scene.texture,
    `
    void main(){
      vec4 world = max(texture2D(image,vUv),vec4(0.));
      vec3 c = world.rgb*mix(vec3(1.),gun,min(1.,world.a)*(1.-.7*smoothstep(2.,4.,max(world.r,max(world.g,world.b)))))+.44*texture2D(glow,vUv).rgb;
      vec2 p = vUv-.5;
      c *= 1.06-.81*dot(p,p);
      c = c*(1.+.17*c)/(1.+c);
      c = pow(c,vec3(1.07,1.05,1.03)) * vec3(1.07,1.01,.98);
      c = mix(c,vec3(dot(c,vec3(.3,.59,.11))),pallor*(.7+min(.3,dot(p,p))));
      gl_FragColor = vec4(c,1.);
      #include <colorspace_fragment>
      float grain = fract(52.982 * fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
      gl_FragColor.rgb = floor(gl_FragColor.rgb*96.+grain)/96.;
    }
  `,
    blur.texture,
  );
  const size = new THREE.Vector2();
  return {
    begin(gl: THREE.WebGLRenderer) {
      gl.getDrawingBufferSize(size);
      scene.setSize(size.x, size.y);
      bright.setSize(Math.ceil(size.x / 4), Math.ceil(size.y / 4));
      blur.setSize(bright.width, bright.height);
      gl.setRenderTarget(scene);
      drawn = false;
    },
    finish(gl: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget | null) {
      const image = drawn ? airy.texture : scene.texture;
      (extract.material as THREE.ShaderMaterial).uniforms.image.value = image;
      (grade.material as THREE.ShaderMaterial).uniforms.image.value = image;
      gl.setRenderTarget(bright);
      extract.render(gl);
      gl.setRenderTarget(blur);
      spread.render(gl);
      gl.setRenderTarget(target);
      grade.render(gl);
    },
    dispose() {
      if (airPass.draw === draw) airPass.draw = null;
      air.dispose();
      scene.depthTexture?.dispose();
      for (const target of [scene, airy, bright, blur]) target.dispose();
      for (const quad of [extract, spread, grade]) {
        quad.material.dispose();
        quad.dispose();
      }
    },
  };
}
