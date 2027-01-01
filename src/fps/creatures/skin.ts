import {
  BufferAttribute, BufferGeometry, DataTexture, MeshStandardMaterial, LinearFilter,
  LinearMipmapLinearFilter, RepeatWrapping,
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

/** How a piece departs from a plain block. The shader shapes it along its longest side. */
export enum Form { flesh, shaft, spikeUp, spikeDown }

/** A rounded length of meat or bone, one metre each way like a box. The shader turns its y along the longest side. */
function buildLength(rings: number[][], around: number[][], round: number) {
  const at: number[] = [], faces: number[] = [], n = around.length, top = rings.length - 1;
  for (const [y, r] of rings) for (const [x, z] of around) at.push(x * r * .5, y, z * r * .5);
  at.push(0, -.5, 0, 0, .5, 0);
  const low = n * rings.length;
  for (let j = 0; j < n; j++) {
    const k = (j + 1) % n;
    for (let i = 0; i < top; i++) {
      const a = i * n + j, b = i * n + k;
      faces.push(a, a + n, b, b, a + n, b + n);
    }
    faces.push(low, j, k, low + 1, top * n + k, top * n + j);
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
  shape.setIndex(faces);
  shape.computeVertexNormals();
  shape.setAttribute("round", new BufferAttribute(new Float32Array(low + 2).fill(round), 1));
  return shape;
}
export const limb = buildLength([[-.5, .62], [-.37, .98], [0, 1.04], [.37, .98], [.5, .62]],
  [[1, .5], [.5, 1], [-.5, 1], [-1, .5], [-1, -.5], [-.5, -1], [.5, -1], [1, -.5]], 1);
const ring = (n: number, r: number) => Array.from({ length: n }, (_, i) => [Math.cos(i / n * Math.PI * 2) * r, Math.sin(i / n * Math.PI * 2) * r]);
/** The same piece when it is not that large on screen: under half the triangles. */
export const bough = buildLength([[-.45, .84], [0, 1.04], [.45, .84]], ring(6, 1.08), 1);
/** And when it is only a few pixels thick: a quarter. */
export const twig = buildLength([[-.41, 1.04], [.41, 1.04]], ring(5, 1.06), .75);

const SIZE = 512;
type Noise = (x: number, y: number) => number;
function noise(cx: number, cy: number, seed: number): Noise {
  const v = new Float32Array(cx * cy);
  let s = seed;
  for (let i = 0; i < v.length; i++) v[i] = (s = Math.imul(s, 16807) >>> 0) / 4294967296;
  return (x, y) => {
    const fx = (x / SIZE) * cx, fy = (y / SIZE) * cy, ix = Math.floor(fx), iy = Math.floor(fy);
    const u = (fx - ix) ** 2 * (3 - 2 * (fx - ix)), w = (fy - iy) ** 2 * (3 - 2 * (fy - iy));
    const x0 = ((ix % cx) + cx) % cx, x1 = (x0 + 1) % cx;
    const y0 = (((iy % cy) + cy) % cy) * cx, y1 = ((((iy + 1) % cy) + cy) % cy) * cx;
    const top = v[x0 + y0] + (v[x1 + y0] - v[x0 + y0]) * u;
    return top + (v[x0 + y1] + (v[x1 + y1] - v[x0 + y1]) * u - top) * w;
  };
}

// A tiling map. R = height, G = how deep in a wound or crack, BA = slope of the height across and along.
// The slopes are stored so that they fade with distance instead of sparkling.
function relief(steep: number, paint: (x: number, y: number) => [height: number, crack: number]) {
  const n = SIZE;
  const height = new Float32Array(n * n), pixels = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const [h, crack] = paint(x, y);
    height[x + y * n] = h;
    pixels[(x + y * n) * 4] = Math.max(0, Math.min(1, h)) * 255;
    pixels[(x + y * n) * 4 + 1] = Math.max(0, Math.min(1, crack)) * 255;
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const across = height[(x + 1) % n + y * n] - height[(x + n - 1) % n + y * n];
    const along = height[x + ((y + 1) % n) * n] - height[x + ((y + n - 1) % n) * n];
    pixels[(x + y * n) * 4 + 2] = Math.max(0, Math.min(255, 127.5 + across * steep * 127.5));
    pixels[(x + y * n) * 4 + 3] = Math.max(0, Math.min(255, 127.5 + along * steep * 127.5));
  }
  const map = new DataTexture(pixels, n, n);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  map.anisotropy = 4;
  map.generateMipmaps = map.needsUpdate = true;
  return map;
}

// Flayed muscle: long bundles of fibre that cross and split, tendon over them, torn places.
function flesh() {
  const warp = noise(7, 7, 77), broad = noise(5, 4, 1213), bundle = noise(15, 6, 4242), fibre = noise(66, 15, 31);
  const thread = noise(170, 40, 909), pore = noise(150, 150, 555), tear = noise(14, 12, 60013), lump = noise(19, 17, 733);
  return relief(5, (x, y) => {
    const wx = x + (warp(x, y) - .5) * 105, wy = y + (warp(y, x) - .5) * 70;
    const rope = 1 - Math.abs(bundle(wx, wy) * 2 - 1);
    const split = Math.max(0, 1 - Math.abs(tear(wx, wy) - .5) * 11) * Math.max(0, broad(x, y) * 2.6 - .8);
    const h = .3 * rope ** .6 + .22 * lump(wy, wx) + .2 * fibre(wx, wy) + .12 * thread(wx, wy) + .16 * pore(x, y);
    return [h * (1 - .75 * Math.min(1, split)), Math.min(1, split + Math.max(0, .2 - rope) * 1.6)];
  });
}

// Old bone: fine grain along its length, hairline cracks, pits, and flakes broken off the surface.
function ossein() {
  const warp = noise(5, 4, 313), grain = noise(150, 9, 8081), coarse = noise(40, 5, 271), pit = noise(64, 64, 1999);
  const grit = noise(200, 200, 4801), crack = noise(13, 4, 6007), fork = noise(8, 11, 911), flake = noise(9, 7, 1471);
  return relief(5, (x, y) => {
    const wx = x + (warp(x, y) - .5) * 70, wy = y + (warp(y, x) - .5) * 60;
    const line = Math.max(0, 1 - Math.abs(crack(wx, wy) - .5) * 34, 1 - Math.abs(fork(wx, wy) - .5) * 42 - .3);
    const hole = Math.max(0, pit(x, y) - .8) * 5;
    const chip = Math.max(0, Math.min(1, (flake(wx, wy) - .69) * 14));
    const h = .62 + .14 * grain(wx, wy) + .1 * coarse(wx, wy) + .07 * grit(x, y) - .26 * chip * (.7 + .6 * grit(y, x)) - .3 * hole - .45 * line;
    return [h, Math.min(1, line + hole * .8 + chip * .45)];
  });
}

export const skin = new MeshStandardMaterial();
const maps = { fleshMap: { value: flesh() }, boneMap: { value: ossein() } };
skin.onBeforeCompile = shader => {
  Object.assign(shader.uniforms, maps);
  const varyings = `
    flat varying vec4 vFinish;
    flat varying vec3 vSeed;
    flat varying vec3 vDim;
    flat varying vec2 vMake;
    flat varying mat3 vFrame;
    varying vec3 vPlace;
    varying vec3 vOut;
  `;
  // Everything below works with the piece lying along y, whichever way its longest side pointed.
  shader.vertexShader = `${varyings}
    attribute vec4 finish;
    attribute float round;
    vec3 upright(vec3 v, float way) { return way < .5 ? v : way < 1.5 ? v.yzx : v.zxy; }
  ` + shader.vertexShader
    .replace("#include <beginnormal_vertex>", `
    vec3 dims = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
    float way = dims.y >= max(dims.x, dims.z) ? 0. : dims.x >= dims.z ? 1. : 2.;
    vec3 objectNormal = upright(normal, way);`)
    .replace("#include <begin_vertex>", `
    float tag = floor(finish.x);
    vFinish = vec4(finish.x - tag, finish.yzw);
    float piece = tag > .5 ? floor(tag * .25) : float(gl_InstanceID);
    float form = tag > .5 ? mod(tag, 4.) : 0.;
    vMake = vec2(form, round);
    vSeed = fract(piece * vec3(.2847, .1833, .6180));
    vec3 own = position;
    // The sides of the piece in its own order: the inverse of upright().
    vec3 size = way < .5 ? dims : way < 1.5 ? vec3(dims.z, dims.x, dims.y) : vec3(dims.y, dims.z, dims.x);
    float slender = size.y / max(max(size.x, size.z), 1e-5);
    float a = own.y * 2.;
    if (round > .5) {
      vec3 hash = fract(sin(vec3(dot(own, vec3(127.1, 311.7, 74.7)), dot(own, vec3(269.5, 183.3, 246.1)), dot(own, vec3(113.5, 271.9, 124.6))) + vSeed * 40.) * 43.758);
      float girth = 1.05 + (hash.x - .5) * .2;
      if (form < .5) girth *= mix(1.04, .84, a * a * smoothstep(1.2, 2.6, slender));
      else if (form < 1.5) girth *= round > .9 ? mix(.7, 1.1, smoothstep(.3, .8, abs(a))) : .84;
      else {
        float tip = form < 2.5 ? a * .5 + .5 : .5 - a * .5;
        girth *= mix(1.12, .12, pow(tip, 1.35));
        own.x += (tip * tip - .2) * .34 * sign(vSeed.y - .5);
      }
      own.xz *= girth;
      own.xz += (hash.yz - .5) * .07;
      own.y += (hash.y - .5) * .09;
    }
    vec3 transformed = upright(own, way);
    vOut = normalize(normal / max(size, vec3(1e-4)));
    vPlace = own * size;
    vDim = size;
    mat3 turn = mat3(modelViewMatrix) * mat3(instanceMatrix[0].xyz / max(dims.x, 1e-5), instanceMatrix[1].xyz / max(dims.y, 1e-5), instanceMatrix[2].xyz / max(dims.z, 1e-5));
    vFrame = turn * mat3(upright(vec3(1., 0., 0.), way), upright(vec3(0., 1., 0.), way), upright(vec3(0., 0., 1.), way));
    vFrame = mat3(normalize(vFrame[0] + 1e-9), normalize(vFrame[1] + 1e-9), normalize(vFrame[2] + 1e-9));`);
  shader.fragmentShader = varyings + `
    uniform sampler2D fleshMap, boneMap;
    vec4 tissue(vec2 at, bool dry) { return dry ? texture2D(boneMap, at) : texture2D(fleshMap, at); }
  ` + shader.fragmentShader
    .replace("#include <color_fragment>", `#include <color_fragment>
      if (vFinish.w > 0. && fract(52.982 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711, .00584)))) < vFinish.w) discard;
      float lit = step(.9, vFinish.y);
      float gore = clamp(-vFinish.y, 0., 1.);
      float ivory = step(.6, vFinish.x) * (1. - lit);
      float charred = 1. - step(.22, vFinish.x);
      bool dry = ivory > .5;
      vec3 face = normalize(vOut);
      vec3 halfway = vDim * .5;
      // A box stands in for the round piece far away: its edges roll over.
      if (vMake.y < .5) {
        vec3 reach = vec3(min(.11, max(.004, min(vDim.x, vDim.z)) * .48));
        face = normalize(face + smoothstep(halfway - reach, halfway, abs(vPlace)) * sign(vPlace) * (1. - abs(face)) * .95);
      }
      // The grain runs along the piece and wraps around it; the ends show it cut across.
      vec3 wrap = pow(abs(face), vec3(5.));
      wrap /= wrap.x + wrap.y + wrap.z;
      vec2 seat = vSeed.xy * 7.;
      vec2 uvX = vPlace.zy * .95 + seat, uvY = vPlace.xz * 1.3 + seat, uvZ = vPlace.xy * .95 + seat.yx;
      vec4 tx = tissue(uvX, dry), ty = tissue(uvY, dry), tz = tissue(uvZ, dry);
      vec4 texel = tx * wrap.x + ty * wrap.y + tz * wrap.z;
      vec2 nearUv = (wrap.x > wrap.z ? uvX : uvZ) * vec2(3.1, 2.7) + vSeed.z;
      vec4 close = tissue(nearUv, dry);
      float stain = tissue((wrap.x > wrap.z ? uvX : uvZ).yx * .31 + vSeed.zx, false).r;
      vec3 slope = vec3(0., tx.a - .5, tx.b - .5) * wrap.x + vec3(ty.b - .5, 0., ty.a - .5) * wrap.y + vec3(tz.b - .5, tz.a - .5, 0.) * wrap.z;
      vec2 fine = close.ba - .5;
      slope += (wrap.x > wrap.z ? vec3(0., fine.y, fine.x) : vec3(fine.x, fine.y, 0.)) * .55 * (1. - wrap.y);
      face = normalize(face - slope * (dry ? 1.5 : 2.) * (1. - .5 * lit));
      float crack = clamp(texel.g + close.g * .4, 0., 1.);
      float height = texel.r * .65 + close.r * .35;
      float end = smoothstep(.34, .5, abs(vPlace.y) / max(vDim.y, 1e-4)) * smoothstep(1.3, 2.4, vDim.y / max(max(vDim.x, vDim.z), 1e-4));
      float upward = dot(normalize(vFrame * face), viewMatrix[1].xyz);
      vec3 base = diffuseColor.rgb;
      vec3 dried = vec3(.05, .0055, .004), fresh = vec3(.1, .0035, .0045);
      // Meat: dark between the fibres, pale where tendon shows, blood dried in every fold.
      vec3 meat = max(mix(vec3(dot(base, vec3(.3, .59, .11))), base, 1.12), 0.) * (.34 + 1.6 * height * height + .25 * height);
      float red = clamp((base.r - max(base.g, base.b)) * 9., 0., 1.) * (1. - charred);
      meat = mix(meat, vec3(.3, .17, .12) * (.35 + height), red * smoothstep(.62, .82, texel.r) * .4);
      meat = mix(meat, dried, (.25 + .45 * smoothstep(.5, .36, stain)) * (1. - .8 * charred) * smoothstep(.7, .4, height));
      meat *= 1. - .8 * crack;
      // Bone: yellow to brown, black in its cracks, soaked dark where it goes into the flesh.
      float age = smoothstep(.42, .78, stain * .75 + close.r * .25 + end * .2);
      vec3 old = base * mix(vec3(.98, .9, .74), vec3(.42, .27, .17), age) * (.68 + .9 * height);
      old = mix(old, dried * 1.7, .8 * smoothstep(.47, .37, stain + .12 * (close.r - .5)));
      old = mix(old, vec3(.012, .007, .005), clamp(crack * 1.05, 0., .94));
      diffuseColor.rgb = mix(meat, old, ivory);
      // Ash settles on whatever faces the sky.
      float ash = smoothstep(.35, 1., upward + (stain - .5) * .9 + (close.r - .5) * .5) * (1. - lit) * (1. - gore);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.12, .112, .108) * (.5 + .7 * height), ash * .34);
      float soaked = gore * smoothstep(1. - gore * 1.15, 1.25 - gore * .8, height * .5 + stain * .6 + crack * .3);
      soaked = max(soaked, gore * gore * .4) * (1. - lit);
      diffuseColor.rgb = mix(diffuseColor.rgb, fresh * (.2 + 1.5 * height * height), soaked);
      // What glows is molten, under a broken crust.
      float crust = clamp(smoothstep(.6, .34, height) * .75 + crack * .5 + end * .3, 0., 1.);
      diffuseColor.rgb = mix(diffuseColor.rgb, base * mix(1.2, .1, crust), lit);
      totalEmissiveRadiance = diffuseColor.rgb * max(0., vFinish.y) * mix(.4, 1., lit);`)
    .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
      normal = normalize(vFrame * face);
      float rim = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 4.);
      totalEmissiveRadiance += (1. - lit) * rim * vec3(.05, .02, .016);`)
    .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
      float wet = (1. - ivory) * (1. - .55 * charred) * smoothstep(.34, .6, stain) * (1. - ash);
      roughnessFactor = mix(mix(.84, .7, ivory), .36, wet);
      roughnessFactor = clamp(mix(roughnessFactor, .27, soaked) + (close.r - .5) * .22 + crack * .2, .25, .97);`)
    .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>
      metalnessFactor = .02;`)
    // One bad pixel would spread over the whole screen through the bloom.
    .replace("#include <opaque_fragment>", `if (!(dot(outgoingLight, vec3(1.)) < 40.)) outgoingLight = min(diffuseColor.rgb, vec3(1.));
      if (!(dot(outgoingLight, vec3(1.)) < 40.)) outgoingLight = vec3(0.);
      #include <opaque_fragment>`);
};
