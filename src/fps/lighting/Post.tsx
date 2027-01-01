import * as THREE from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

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
      uniforms: { image: { value: source }, glow: { value: glow } },
      depthWrite: false,
      depthTest: false,
      vertexShader,
      fragmentShader: `
      varying vec2 vUv;
      uniform sampler2D image, glow;
      ${fragment}
    `,
    }),
  );
}

export function pipeline() {
  const scene = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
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
      vec3 c = max(texture2D(image,vUv).rgb,vec3(0.))+.44*texture2D(glow,vUv).rgb;
      vec2 p = vUv-.5;
      c *= 1.06-.81*dot(p,p);
      c = c*(1.+.17*c)/(1.+c);
      c = pow(c,vec3(1.07,1.05,1.03)) * vec3(1.07,1.01,.98);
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
    },
    finish(gl: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget | null) {
      gl.setRenderTarget(bright);
      extract.render(gl);
      gl.setRenderTarget(blur);
      spread.render(gl);
      gl.setRenderTarget(target);
      grade.render(gl);
    },
    dispose() {
      for (const target of [scene, bright, blur]) target.dispose();
      for (const quad of [extract, spread, grade]) {
        quad.material.dispose();
        quad.dispose();
      }
    },
  };
}
