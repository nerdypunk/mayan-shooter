import {
  DataTexture, MeshStandardMaterial, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping,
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

// One tiling map of flesh. R = relief (ropes of muscle, split by cracks), G = how deep in a crack,
// B = broad stains, A = pores and grit. Smooth on purpose: big square texels are what made them toys.
function flesh() {
  const n = 512;
  const noise = (cx: number, cy: number, seed: number) => {
    const v = new Float32Array(cx * cy);
    let s = seed;
    for (let i = 0; i < v.length; i++) v[i] = (s = Math.imul(s, 16807) >>> 0) / 4294967296;
    return (x: number, y: number) => {
      const fx = (x / n) * cx, fy = (y / n) * cy, ix = Math.floor(fx), iy = Math.floor(fy);
      const u = (fx - ix) ** 2 * (3 - 2 * (fx - ix)), w = (fy - iy) ** 2 * (3 - 2 * (fy - iy));
      const at = (i: number, j: number) => v[(((i % cx) + cx) % cx) + (((j % cy) + cy) % cy) * cx];
      const top = at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * u;
      return top + (at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * u - top) * w;
    };
  };
  const warp = noise(8, 8, 77), broad = noise(5, 5, 1213), mid = noise(14, 14, 909);
  const fibre = noise(56, 7, 4242), strand = noise(120, 18, 31), pore = noise(150, 150, 555), grit = noise(256, 256, 9001);
  const cells = 11;
  const seeds = noise(cells, cells, 60013), seeds2 = noise(cells, cells, 7919);
  const size = n / cells;
  const pixels = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const wx = x + (warp(x, y) - .5) * 70, wy = y + (warp(y, x) - .5) * 70;
      // Distance to the border between two plates of skin.
      let f1 = 9, f2 = 9;
      const ci = Math.floor(wx / size), cj = Math.floor(wy / size);
      for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
        const sx = i + .15 + .7 * seeds(i * size, j * size), sy = j + .15 + .7 * seeds2(i * size, j * size);
        const d = Math.hypot(wx / size - sx, wy / size - sy);
        if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
      }
      const crack = Math.max(0, 1 - (f2 - f1) / (.05 + .13 * mid(x, y)));
      const rope = 1 - Math.abs(fibre(wx, wy) * 2 - 1);
      const fine = strand(wx, wy), p = pore(x, y), g = grit(x, y);
      const height = (.44 * rope + .2 * fine + .2 * mid(wx, wy) + .1 * p + .06 * g) * (1 - .8 * crack);
      pixels.set([height * 255, crack * 255, broad(wx, wy) * 255, (.6 * p + .4 * g) * 255], (x + n * y) * 4);
    }
  }
  const map = new DataTexture(pixels, n, n);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  map.anisotropy = 4;
  map.generateMipmaps = map.needsUpdate = true;
  return map;
}

export const skin = new MeshStandardMaterial();
const grain = flesh();
skin.onBeforeCompile = shader => {
  shader.uniforms.grain = { value: grain };
  const varyings = `
    flat varying vec4 vFinish;
    flat varying vec3 vSeed;
    flat varying vec3 vDim;
    flat varying vec3 vFace;
    flat varying mat3 vFrame;
    varying vec3 vPlace;
  `;
  shader.vertexShader = varyings + "attribute vec4 finish;\n" + shader.vertexShader.replace(
    "#include <begin_vertex>", `#include <begin_vertex>
    vFinish = finish;
    vSeed = fract(float(gl_InstanceID) * vec3(.2847, .1833, .6180));
    vDim = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
    vFace = normal;
    vPlace = position * vDim;
    mat3 turn = mat3(modelViewMatrix) * mat3(instanceMatrix[0].xyz / max(vDim.x, 1e-5), instanceMatrix[1].xyz / max(vDim.y, 1e-5), instanceMatrix[2].xyz / max(vDim.z, 1e-5));
    vFrame = mat3(turn[0] / max(length(turn[0]), 1e-5), turn[1] / max(length(turn[1]), 1e-5), turn[2] / max(length(turn[2]), 1e-5));`,
  );
  shader.fragmentShader = varyings + "uniform sampler2D grain;\n" + shader.fragmentShader
    .replace("#include <color_fragment>", `#include <color_fragment>
      if (vFinish.w > 0. && fract(52.982 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711, .00584)))) < vFinish.w) discard;
      vec3 side = abs(vFace);
      // Muscle runs along the longest side of each piece.
      vec2 cloth = side.x > .5 ? vPlace.zy : side.y > .5 ? vPlace.xz : vPlace.xy;
      vec2 extent = side.x > .5 ? vDim.zy : side.y > .5 ? vDim.xz : vDim.xy;
      if (extent.x > extent.y) cloth = cloth.yx;
      vec2 where = cloth * .95 + vSeed.xy;
      float blur = length(fwidth(where));
      vec4 texel = texture2D(grain, where);
      vec4 close = texture2D(grain, where * 3.7 + vSeed.z);
      float lit = step(.9, vFinish.y);
      float ivory = step(.6, vFinish.x) * (1. - lit);
      float volcanic = 1. - step(.22, vFinish.x);
      vec3 gap = vDim * .5 - abs(vPlace) + side * 9.;
      float border = min(gap.x, min(gap.y, gap.z));
      float thin = max(.004, min(extent.x, extent.y));
      // Ragged outline instead of a clean box edge.
      float bite = (close.a * .5 + texel.r * .5 - .36) * min(.05, thin * .2);
      if (lit < .5 && border < bite) discard;
      float worn = 1. - smoothstep(0., min(.07, thin * .34), border);
      float relief = texel.r * .68 + close.r * .32;
      float crack = clamp(texel.g + close.g * .35 * (1. - ivory), 0., 1.);
      vec3 base = diffuseColor.rgb;
      float tone = dot(base, vec3(.3, .59, .11));
      vec3 meat = mix(vec3(tone), base, 1.12);
      meat *= .34 + 1.15 * relief;
      meat = mix(meat, meat * vec3(.42, .34, .36), smoothstep(.45, .8, texel.b));
      vec3 blood = vec3(.085, .004, .005);
      meat = mix(meat, blood, (1. - volcanic) * (1. - ivory) * (.3 * smoothstep(.55, .3, texel.b) + .42 * worn));
      meat *= 1. - .86 * crack;
      vec3 old = base * mix(vec3(.95, .82, .62), vec3(.3, .17, .1), smoothstep(.35, .75, texel.b * .6 + close.b * .25 + worn * .3));
      old *= (.5 + .6 * close.r) * (1. - .8 * texel.g);
      old = mix(old, blood * 1.3, smoothstep(.56, .78, texel.b) * .7);
      diffuseColor.rgb = mix(meat, old, ivory);
      // What glows is molten, under a broken crust.
      float crust = smoothstep(.52, .22, relief) * .8 + worn * .5;
      vec3 molten = base * mix(1.15, .1, clamp(crust, 0., 1.));
      diffuseColor.rgb = mix(diffuseColor.rgb, molten, lit);
      totalEmissiveRadiance = diffuseColor.rgb * vFinish.y * mix(.4, 1., lit);`)
    .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
      // Edges roll over like flesh, and the relief catches the light.
      vec3 reach = vec3(min(.11, thin * .48));
      vec3 curl = smoothstep(vDim * .5 - reach, vDim * .5, abs(vPlace)) * sign(vPlace) * (1. - side);
      vec3 rolled = vFrame * (vFace + curl * .95);
      if (dot(rolled, rolled) > 1e-6) normal = normalize(rolled);
      float bump = (relief - crack * .55) * .034 * (1. - lit * .7) * (1. - smoothstep(.004, .03, blur));
      vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition);
      vec3 r1 = cross(py, normal), r2 = cross(normal, px);
      float area = dot(px, r1);
      vec3 slope = sign(area) * (dFdx(bump) * r1 + dFdy(bump) * r2);
      slope *= min(1., abs(area) * .9 / max(length(slope), 1e-12));
      vec3 bent = abs(area) * normal - slope;
      if (abs(area) > 1e-12 && dot(bent, bent) > 1e-24 && dot(bent, bent) < 1e6) normal = normalize(bent);
      float rim = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 4.);
      totalEmissiveRadiance += (1. - lit) * rim * vec3(.05, .02, .016);`)
    .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
      float wet = smoothstep(.62, .3, texel.b) * (1. - ivory);
      roughnessFactor = clamp(mix(.74, .3, wet) + (close.a - .5) * .25 + crack * .2 + .3 * smoothstep(.002, .02, blur), .34, .95);`)
    .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>
      metalnessFactor = .02;`)
    // One bad pixel would spread over the whole screen through the bloom.
    .replace("#include <opaque_fragment>", `if (!(dot(outgoingLight, vec3(1.)) < 40.)) outgoingLight = min(diffuseColor.rgb, vec3(1.));
      if (!(dot(outgoingLight, vec3(1.)) < 40.)) outgoingLight = vec3(0.);
      #include <opaque_fragment>`);
};
