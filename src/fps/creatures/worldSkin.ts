import { DataTexture, FloatType, RGBAFormat, Vector3 } from "three";
import { enemies } from "../enemies/enemies";
import { createLightProbe, sampleLight } from "../lighting/probe";
import { skin } from "./skin";

const probe = createLightProbe();
const at = new Vector3();
const columns = 10;
const capacity = 128;
const pixels = new Float32Array(columns * 4 * capacity * 2);
const lighting = new DataTexture(pixels, columns, capacity * 2, RGBAFormat, FloatType);

function write(row: number) {
  const p = sampleLight(at, probe);
  const start = row * columns * 4;
  p.sky.toArray(pixels, start);
  p.ground.toArray(pixels, start + 4);
  p.sun.toArray(pixels, start + 8);
  p.sunDirection.toArray(pixels, start + 12);
  p.amber.toArray(pixels, start + 16);
  p.amberDirection.toArray(pixels, start + 20);
  p.jade.toArray(pixels, start + 24);
  p.jadeDirection.toArray(pixels, start + 28);
  p.flash.toArray(pixels, start + 32);
  p.flashDirection.toArray(pixels, start + 36);
}

export const worldSkin = skin.clone();
let lastFrame = -1;
worldSkin.onBeforeRender = renderer => {
  if (lastFrame === renderer.info.render.frame) return;
  lastFrame = renderer.info.render.frame;
  for (let i = 0; i < Math.min(capacity, enemies.length); i++) {
    const e = enemies[i];
    at.copy(e.renderPos);
    at.y += e.def.height * .25;
    write(i * 2);
    at.y += e.def.height * .5;
    write(i * 2 + 1);
  }
  lighting.needsUpdate = true;
};

worldSkin.onBeforeCompile = (shader, renderer) => {
  skin.onBeforeCompile(shader, renderer);
  shader.uniforms.probes = { value: lighting };
  // All creatures share one mesh, so the number of a box changes as others come and go. Its place in its
  // own creature doesn't: it comes in finish.z, over the row of its light.
  shader.vertexShader = shader.vertexShader.replaceAll("gl_InstanceID", "(int(finish.z + .5) / 256)");
  shader.fragmentShader = "uniform highp sampler2D probes;\n" + shader.fragmentShader
    .replace("#include <lights_fragment_begin>", `
      int row = min(int(vFinish.z + .5) % 256, textureSize(probes, 0).y - 1);
      vec3 sky = texelFetch(probes, ivec2(0, row), 0).rgb;
      vec3 ground = texelFetch(probes, ivec2(1, row), 0).rgb;
      vec3 geometryPosition = -vViewPosition;
      vec3 geometryViewDir = normalize(vViewPosition);
      vec3 geometryNormal = normal;
      vec3 geometryClearcoatNormal = vec3(0.);
      vec3 up = viewMatrix[1].xyz;
      vec3 hemi = mix(ground, sky, .5 + .5 * dot(up, normal));
      material.multiScatteringCompensation = vec3(1.);
      IncidentLight source;
      source.visible = true;
      for (int i = 2; i < 10; i += 2) {
        vec3 power = texelFetch(probes, ivec2(i, row), 0).rgb;
        if (dot(power, power) < .000001) continue;
        vec3 direction = texelFetch(probes, ivec2(i + 1, row), 0).rgb;
        source.direction = mat3(viewMatrix) * direction;
        source.color = power * PI * (i == 2 ? 1. : .91);
        if (i != 2) hemi += power * .17;
        RE_Direct(source, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
      }
      reflectedLight.indirectDiffuse = hemi * material.diffuseContribution;
      if (lit < .5) totalEmissiveRadiance *= .24;`)
    .replace("#include <lights_fragment_maps>", "")
    .replace("#include <lights_fragment_end>", "");
};
