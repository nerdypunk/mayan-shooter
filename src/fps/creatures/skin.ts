import {
  DataTexture, MeshStandardMaterial, NearestFilter, NearestMipmapLinearFilter, RepeatWrapping,
} from "three";

export const bone = 0xffdfac, shade = 0xaf7959, pit = 0x160f20, gold = 0xe9a347;
export const glass = 0x29243d, slate = 0x46555d, stone = 0x817771, bronze = 0xa25c2d;

export function roughness(color: number) {
  switch (color) {
    case gold: case bronze: return .31;
    case glass: case pit: return .18;
    case shade: case bone: return .63;
    case slate: case stone: case 0x3d3540: case 0x695156: return .39;
    default: return .52;
  }
}

function patina() {
  const n = 128;
  const pixels = new Uint8Array(n * n * 4);
  let seed = 142857;
  const noise = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
  const field = Float32Array.from({ length: n * n }, noise);
  const grain = (x: number, y: number) => field[(x & 127) + (y & 127) * n];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const fleck = grain(x, y);
      const vein = grain(x >> 2, (y + (x >> 1)) >> 1);
      const stain = grain(x >> 3, y >> 3);
      const grit = fleck < .038 ? .2 : fleck > .96 ? .99 : .38 + .24 * fleck + .24 * vein + .14 * stain;
      pixels.set([grit * 255, (fleck * .4 + stain * .6) * 255, vein * 255, 255], (x + n * y) * 4);
    }
  }
  const map = new DataTexture(pixels, n, n);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.magFilter = NearestFilter;
  map.minFilter = NearestMipmapLinearFilter;
  map.generateMipmaps = map.needsUpdate = true;
  return map;
}

export const skin = new MeshStandardMaterial();
const grain = patina();
skin.onBeforeCompile = shader => {
  shader.uniforms.grain = { value: grain };
  const varyings = `
    flat varying vec4 vFinish;
    varying vec4 vTile;
    flat varying vec2 vSeed;
  `;
  shader.vertexShader = varyings + "attribute vec4 finish;\n" + shader.vertexShader.replace(
    "#include <begin_vertex>", `#include <begin_vertex>
    vFinish = finish;
    vSeed = fract(float(gl_InstanceID) * vec2(.2847, .1833));
    vec3 dim = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
    vec2 face = abs(normal.x) > .5 ? dim.zy : abs(normal.y) > .5 ? dim.xz : dim.xy;
    vTile = vec4(uv, max(vec2(3.), floor(face * 86. + .5)));`,
  );
  shader.fragmentShader = varyings + "uniform sampler2D grain;\n" + shader.fragmentShader
    .replace("#include <color_fragment>", `#include <color_fragment>
      if (vFinish.w > 0. && fract(52.982 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711, .00584)))) < vFinish.w) discard;
      vec2 cells = vTile.xy * vTile.zw;
      vec3 texel = texture2D(grain, cells / 128. + vSeed).rgb;
      vec2 border = min(cells, vTile.zw - cells);
      float wear = 1. - smoothstep(.22, 1.4, min(border.x, border.y));
      float lit = step(.9, vFinish.y);
      float beast = 1. - step(.15, vFinish.y);
      float ivory = step(.6, vFinish.x);
      float volcanic = 1. - step(.22, vFinish.x);
      float pigment = .42 + texel.r * .72 + (texel.b - .5) * .14;
      pigment *= 1. - .22 * ivory * step(.74, texel.b) - .23 * volcanic * step(.79, texel.r);
      diffuseColor.rgb *= mix(vec3(1.), vec3(1.,.82,.61), ivory * texel.b * texel.b);
      diffuseColor.rgb *= mix(pigment, 1., lit * .57);
      diffuseColor.rgb += wear * texel.g * (diffuseColor.rgb * .48 + .032) * (1. - lit);
      if (beast > .5) {
        float rind = smoothstep(.44, .88, texel.b + .12 * texel.g);
        float tear = step(.82, texel.r + .18 * texel.b) * step(.52, texel.g);
        diffuseColor.rgb *= .53 + .57 * rind;
        diffuseColor.rgb += (1. - volcanic) * vec3(.038, .001, .002) * tear;
        diffuseColor.rgb *= 1. - ivory * .51 * step(.64, texel.g);
      }
      totalEmissiveRadiance = diffuseColor.rgb * vFinish.y;`)
    .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
      vec3 bevel = vec3(texel.g - .5, texel.r - .67, texel.b - .5);
      normal = normalize(normal + bevel * (.12 + .11 * volcanic + .09 * beast) * (1. - lit));
      float rim = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.);
      totalEmissiveRadiance += beast * rim * vec3(.072, .03, .022);`)
    .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
      roughnessFactor = clamp(vFinish.x + (texel.g - .5) * .34 + wear * .08, .12, .88);`)
    .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>
      metalnessFactor = abs(vFinish.x - .31) < .01 ? .56 : .03;`);
};
