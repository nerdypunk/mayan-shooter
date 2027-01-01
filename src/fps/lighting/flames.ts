// What burns on the braziers and torches: one standing quad per fire with its tongues, its glow and its thin
// smoke, and one draw call of embers for all of them. The turbulence comes from a small texture made once, so
// a pixel costs four reads instead of a hundred hashes.
import * as THREE from "three";
import { shared } from "../../voxel/material";

export interface Flame {
  position: THREE.Vector3;
  color: THREE.Color;
  torch: boolean;
}

const SIDE = 256;
/** Two different turbulences that repeat without a seam, stretched to the whole 0..1 range. */
function turbulence() {
  const texels = new Uint8Array(SIDE * SIDE * 2);
  const smooth = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  for (let channel = 0; channel < 2; channel++) {
    const sum = new Float32Array(SIDE * SIDE);
    for (const [cells, weight] of [[6, 1], [12, 0.52], [24, 0.27], [48, 0.13]]) {
      const lattice = Float32Array.from({ length: cells * cells }, Math.random);
      for (let y = 0; y < SIDE; y++)
        for (let x = 0; x < SIDE; x++) {
          const u = (x / SIDE) * cells;
          const v = (y / SIDE) * cells;
          const i = Math.floor(u);
          const j = Math.floor(v);
          const i1 = (i + 1) % cells;
          const j1 = ((j + 1) % cells) * cells;
          const a = THREE.MathUtils.lerp(lattice[j * cells + i], lattice[j * cells + i1], smooth(u - i));
          const b = THREE.MathUtils.lerp(lattice[j1 + i], lattice[j1 + i1], smooth(u - i));
          sum[y * SIDE + x] += weight * THREE.MathUtils.lerp(a, b, smooth(v - j));
        }
    }
    const low = sum.reduce((a, b) => Math.min(a, b));
    const high = sum.reduce((a, b) => Math.max(a, b));
    sum.forEach((v, i) => (texels[i * 2 + channel] = ((v - low) / (high - low)) * 255));
  }
  const texture = new THREE.DataTexture(texels, SIDE, SIDE, THREE.RGFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

// Premultiplied: fire adds light and smoke covers, in the same quad.
const premultiplied = {
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
} as const;

/** Half the width and the whole height of the quad, in metres at a brazier's size. */
const WIDE = 1.15;
const TALL = 3.1;

function tongues(fires: Flame[]) {
  const noise = turbulence();
  const material = new THREE.ShaderMaterial({
    ...premultiplied,
    uniforms: { time: shared.time, noise: { value: noise } },
    vertexShader: /* glsl */ `
      varying vec2 q;
      varying vec3 tint;
      varying float seed, near;
      void main() {
        q = vec2(position.x * ${(WIDE * 2).toFixed(2)}, (position.y + .5) * ${TALL.toFixed(2)} - .12);
        tint = instanceColor;
        seed = fract(float(gl_InstanceID) * .618 + .13) * 7.;
        vec3 base = instanceMatrix[3].xyz;
        vec3 to = cameraPosition - base;
        near = smoothstep(.35, 1.1, length(to));
        vec3 side = normalize(vec3(to.z, 0., -to.x));
        // Leans a little to whoever looks from above, or it would be a thin line.
        vec3 up = normalize(vec3(0., 1., 0.) + .4 * vec3(viewMatrix[0].y, viewMatrix[1].y, viewMatrix[2].y));
        gl_Position = projectionMatrix * viewMatrix * vec4(base + side * q.x * instanceMatrix[0].x + up * q.y * instanceMatrix[1].y, 1.);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D noise;
      uniform float time;
      varying vec2 q;
      varying vec3 tint;
      varying float seed, near;
      void main() {
        float h = max(0., q.y), t = time + seed * 11.;
        // The whole flame leans and bends more the higher it gets.
        float big = texture2D(noise, vec2(q.x * .1 + seed * .37, h * .15 - t * .3)).r - .5;
        float x = q.x + big * 1.15 * smoothstep(0., 1.5, h);
        float coarse = texture2D(noise, vec2(x * .36 + seed * .71, h * .17 - t * .43)).g;
        float fine = texture2D(noise, vec2(x * .8 - seed * .23 + coarse * .1, h * .34 - t * .78)).r;
        float n = coarse * .62 + fine * .38 - .5;
        float top = 1.5 + big * .9;
        float k = h / top;
        float wide = .5 * sqrt(max(0., 1. - k)) * (.72 + .28 * smoothstep(0., .3, h));
        float f = (1. - abs(x) / max(.03, wide)) * .82 + .1 + n * 2.2 * (.35 + .65 * smoothstep(0., .5, h)) - k * .34;
        // It never lets go of the wood.
        f += .5 * smoothstep(.55, 0., h) * max(0., 1. - abs(x) * 2.1);
        f *= smoothstep(-.1, .06, q.y);
        float body = smoothstep(.02, .36, f) * smoothstep(1., .8, k);

        // Dark at the torn edge, its own colour inside, pale only low in the heart.
        float jade = step(tint.r, tint.g);
        vec3 edge = mix(vec3(.42, .03, .003), vec3(.003, .07, .06), jade);
        vec3 mid = mix(vec3(1.5, .27, .018), vec3(.02, .38, .29), jade);
        vec3 heart = mix(vec3(3.8, 1.9, .55), vec3(.2, 1.35, 1.), jade);
        float heat = f * (1.1 - .62 * k) + (fine - .5) * .5;
        vec3 fire = mix(edge, mid, smoothstep(.1, .62, heat));
        fire = mix(fire, heart, smoothstep(.55, 1.15, heat));

        // What the flame lets go: thin smoke that opens and drifts.
        float drift = texture2D(noise, vec2(q.x * .22 + seed * .53 + big * .12, h * .13 - t * .13)).r;
        float column = 1. - smoothstep(.2, 1., abs(q.x + big * .9 * h * .5) / (.16 + .24 * h));
        float smoke = column * smoothstep(.25, .72, drift) * smoothstep(.6, 1.4, h) * smoothstep(${(TALL - 0.15).toFixed(2)}, 1.7, h) * .62;
        vec3 soot = vec3(.022, .017, .016) + edge * .3 * smoothstep(1.9, .9, h);

        vec2 away = (q - vec2(0., .55)) / vec2(${WIDE.toFixed(2)}, 1.35);
        float glow = max(0., 1. - dot(away, away));
        vec3 light = fire * body + mid * glow * glow * .085;
        float cover = max(body * .6, smoke * (1. - body));
        gl_FragColor = vec4((light + soot * smoke * (1. - body)) * near, cover * near);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(), material, fires.length);
  const at = new THREE.Vector3();
  fires.forEach(({ position, color, torch }, i) => {
    const size = torch ? 0.72 : 1;
    mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(torch ? 0.6 : 1, size, 1).setPosition(at.copy(position).setY(position.y - 0.19 * size)));
    mesh.setColorAt(i, color);
  });
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  return { mesh, noise };
}

const EMBERS = 13;
/** Specks of burning wood: they swirl up with the heat, blink, and go out at different heights. */
function embers(fires: Flame[], each: number) {
  const plane = new THREE.PlaneGeometry(2, 2);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = plane.index;
  geometry.setAttribute("position", plane.getAttribute("position"));
  const count = fires.length * each;
  const from = new Float32Array(count * 4);
  const seed = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const { position: p, color, torch } = fires[Math.floor(i / each)];
    const size = torch ? 0.65 : 1;
    // The sign says which fire it comes from.
    from.set([p.x, p.y + 0.15 * size, p.z, color.g > color.r ? -size : size], i * 4);
    seed.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
  }
  geometry.setAttribute("from", new THREE.InstancedBufferAttribute(from, 4));
  geometry.setAttribute("seed", new THREE.InstancedBufferAttribute(seed, 4));
  geometry.instanceCount = count;
  const material = new THREE.ShaderMaterial({
    ...premultiplied,
    uniforms: { time: shared.time },
    vertexShader: /* glsl */ `
      attribute vec4 from, seed;
      uniform float time;
      varying vec2 p;
      varying vec3 tone;
      varying float chance;
      void main() {
        p = position.xy;
        float size = abs(from.w);
        float turn = time * (.26 + .3 * seed.x) + seed.y * 9.;
        float life = fract(turn), round = floor(turn);
        chance = fract(seed.w * 31.7 + round * .618);
        float a = chance * 40. + life * (2. + 4. * seed.z);
        float out1 = (.1 + .34 * seed.z) * (.55 + 1.9 * life * life);
        vec3 at = from.xyz + size * vec3(
          sin(a) * out1 + .3 * life * sin(time * .7 + seed.x * 20.),
          (.9 + 2.3 * chance) * (1. - pow(1. - life, 1.5)),
          cos(a) * out1);
        // A spark is a short streak while it is fast and a crumb when it slows down.
        vec3 path = vec3(cos(a) * .5, 1.5 * (1. - life) + .3, -sin(a) * .5);
        vec4 view = viewMatrix * vec4(at, 1.);
        vec2 along = normalize((viewMatrix * vec4(path, 0.)).xy + 1e-4);
        float r = (.008 + .014 * seed.z * seed.z) * sqrt(size);
        // Never thinner than a pixel: a far one gets dimmer instead of blinking.
        float least = -view.z * .0013;
        float dim = min(1., r / least);
        r = max(r, least);
        view.xy += along * p.y * r * (1.2 + 1.8 * (1. - life) * seed.x) + vec2(along.y, -along.x) * p.x * r;
        float blink = .55 + .45 * sin(time * (7. + 9. * seed.x) + seed.y * 60.);
        float heat = smoothstep(0., .06, life) * pow(1. - life, 1.3) * blink * dim * dim;
        vec3 hot = from.w > 0. ? vec3(7., 2.3, .42) : vec3(.6, 4., 2.9);
        vec3 cold = from.w > 0. ? vec3(1.7, .17, .012) : vec3(.02, .6, .42);
        tone = mix(cold, hot, (1. - life) * blink) * heat;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 p;
      varying vec3 tone;
      varying float chance;
      void main() {
        float a = atan(p.y, p.x);
        float rim = .74 + .16 * sin(a * 2. + chance * 50.) + .1 * sin(a * 3. + chance * 90.);
        float body = 1. - smoothstep(rim * .3, rim, length(p));
        gl_FragColor = vec4(tone * body, 0.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 7;
  return mesh;
}

export function createFlames(fires: Flame[], low: boolean) {
  const group = new THREE.Group();
  const { mesh, noise } = tongues(fires);
  const sparks = embers(fires, low ? 5 : EMBERS);
  group.add(mesh, sparks);
  return {
    group,
    dispose() {
      noise.dispose();
      mesh.dispose();
      for (const m of [mesh, sparks]) {
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      }
    },
  };
}
