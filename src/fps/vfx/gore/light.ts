// The light of the world for what the dead leave behind: one row of a small texture per piece, in the same
// layout creatures/worldSkin.ts uses, so torn flesh looks exactly like the body it came from.
import { DataTexture, FloatType, RGBAFormat, type Vector3 } from "three";
import { createLightProbe, sampleLight } from "../../lighting/probe";

/** The first rows belong to the stains, one each. */
export const STAINS = 360;
const PIECES = 480;
const ROWS = STAINS + PIECES;
const COLUMNS = 10;
const pixels = new Float32Array(COLUMNS * 4 * ROWS);
export const lightRows = new DataTexture(pixels, COLUMNS, ROWS, RGBAFormat, FloatType);
const probe = createLightProbe();
let next = 0;

/** Rows are reused in turn: there are more rows than pieces. */
export const lightRow = () => STAINS + (next = (next + 1) % PIECES);

/** `steady` leaves out muzzle flashes and explosions: for what will stay there. */
export function light(row: number, at: Vector3, steady = false) {
  const p = sampleLight(at, probe);
  if (steady) p.flash.setRGB(0, 0, 0);
  const o = row * COLUMNS * 4;
  [p.sky, p.ground, p.sun, p.sunDirection, p.amber, p.amberDirection, p.jade, p.jadeDirection, p.flash, p.flashDirection].forEach(
    (v, i) => v.toArray(pixels, o + i * 4),
  );
  lightRows.needsUpdate = true;
}

/** Reads a row in a shader: `lit(row, normal, view, gloss)` gives light to multiply by the colour, and shine in `shine`. */
export const lightGlsl = /* glsl */ `
  uniform highp sampler2D probes;
  vec3 lit(float at, vec3 n, vec3 v, float gloss, out vec3 shine) {
    int row = int(at + .5);
    vec3 sky = texelFetch(probes, ivec2(0, row), 0).rgb;
    vec3 sum = mix(texelFetch(probes, ivec2(1, row), 0).rgb, sky, .5 + .5 * n.y);
    float rim = pow(1. - max(dot(n, v), 0.), 4.);
    shine = sky * (.05 + .7 * rim);
    for (int i = 2; i < 10; i += 2) {
      vec3 power = texelFetch(probes, ivec2(i, row), 0).rgb;
      vec3 d = texelFetch(probes, ivec2(i + 1, row), 0).rgb;
      sum += power * (max(dot(n, d), 0.) * .9 + (i == 2 ? 0. : .17));
      shine += power / (1. + .7 * max(power.r, max(power.g, power.b))) * pow(max(dot(n, normalize(d + v)), 0.), gloss) * (gloss * .014 + .15);
    }
    shine = min(shine, vec3(.8));
    return sum;
  }`;
