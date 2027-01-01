// Pixel drawings: letters, icons and the screens' backdrops, all drawn here.
import { useMemo } from "react";

/** Our own capitals and digits, 7 pixels tall: the text font's C, 8 and 9 are easy to misread. */
const GLYPHS: Record<string, string> = {
  A: "01110 11011 11011 11111 11011 11011 11011",
  B: "11110 11011 11011 11110 11011 11011 11110",
  C: "01111 11000 11000 11000 11000 11000 01111",
  D: "11110 11011 11011 11011 11011 11011 11110",
  E: "11111 11000 11000 11110 11000 11000 11111",
  F: "11111 11000 11000 11110 11000 11000 11000",
  G: "01111 11000 11000 11011 11011 11011 01111",
  H: "11011 11011 11011 11111 11011 11011 11011",
  I: "11 11 11 11 11 11 11",
  J: "00011 00011 00011 00011 11011 11011 01110",
  K: "11011 11011 11110 11100 11110 11011 11011",
  L: "11000 11000 11000 11000 11000 11000 11111",
  M: "1100011 1110111 1111111 1101011 1100011 1100011 1100011",
  N: "110011 111011 111011 111111 110111 110111 110011",
  O: "01110 11011 11011 11011 11011 11011 01110",
  P: "11110 11011 11011 11110 11000 11000 11000",
  Q: "01110 11011 11011 11011 11011 11010 01101",
  R: "11110 11011 11011 11110 11110 11011 11011",
  S: "01111 11000 11000 01110 00011 00011 11110",
  T: "111111 001100 001100 001100 001100 001100 001100",
  U: "11011 11011 11011 11011 11011 11011 01110",
  V: "11011 11011 11011 11011 11011 01110 00100",
  W: "1100011 1100011 1100011 1101011 1111111 1110111 1100011",
  X: "11011 11011 01110 00100 01110 11011 11011",
  Y: "110011 110011 011110 001100 001100 001100 001100",
  Z: "11111 00011 00110 01100 11000 11000 11111",
  "0": "01110 11011 11011 11011 11011 11011 01110",
  "1": "0110 1110 0110 0110 0110 0110 1111",
  "2": "01110 11011 00011 00110 01100 11000 11111",
  "3": "11110 00011 00011 01110 00011 00011 11110",
  "4": "00011 00111 01111 11011 11111 00011 00011",
  "5": "11111 11000 11110 00011 00011 11011 01110",
  "6": "01110 11000 11110 11011 11011 11011 01110",
  "7": "11111 00011 00011 00110 00110 01100 01100",
  "8": "01110 11011 11011 01110 11011 11011 01110",
  "9": "01110 11011 11011 11011 01111 00011 01110",
  "/": "0001 0011 0010 0110 0100 1100 1000",
  ":": "00 11 11 00 11 11 00",
  " ": "000 000 000 000 000 000 000",
};
const ACUTE = "\u0301";
const TILDE = "\u0303";

function draw(text: string) {
  let d = "";
  let x = 0;
  const pixel = (px: number, py: number) => void (d += `M${px} ${py}h1v1h-1z`);
  for (const c of text.toUpperCase().normalize("NFD")) {
    // Accents belong to the letter just drawn.
    if (c === ACUTE) [[-4, -2], [-3, -2], [-3, -3], [-2, -3]].forEach(([a, b]) => pixel(x + a, b));
    else if (c === TILDE) [-6, -5, -4, -3, -2].forEach((a) => pixel(x + a, -2));
    const rows = GLYPHS[c]?.split(" ");
    if (c === " ") x += 3;
    if (!rows || c === " ") continue;
    rows.forEach((row, y) => [...row].forEach((on, i) => void (on === "1" && pixel(x + i, y))));
    x += rows[0].length + 1;
  }
  return { d, width: Math.max(1, x - 1) };
}

interface PixelProps {
  /** One pixel, in HUD units. */
  px: number;
  className?: string;
}

/** Numbers. */
export function Num({ value, px, className = "" }: PixelProps & { value: number | string }) {
  const { d, width } = useMemo(() => draw(String(value)), [value]);
  return (
    <svg className={`fps-num ${className}`} viewBox={`0 0 ${width} 8`} style={{ width: `calc(${width * px} * var(--u))`, height: `calc(${8 * px} * var(--u))` }} role="img" aria-label={String(value)}>
      <path d={d} transform="translate(0 1)" className="shade" />
      <path d={d} />
    </svg>
  );
}

/** One line of carved capitals. `deep` adds the thick lower edge of the big headings. */
export function Carved({ text, px, deep = false, className = "" }: PixelProps & { text: string; deep?: boolean }) {
  const { d, width } = useMemo(() => draw(text), [text]);
  const top = text.normalize("NFD").match(/[\u0301\u0303]/) ? 3 : 0;
  const height = 7 + top + (deep ? 1 : 0);
  return (
    <svg className={`fps-num ${className}`} viewBox={`0 ${-top} ${width} ${height}`} style={{ width: `calc(${width * px} * var(--u))`, height: `calc(${height * px} * var(--u))`, marginTop: `calc(${-top * px} * var(--u))` }} role="img" aria-label={text}>
      {deep && <path d={d} transform="translate(0 1)" className="deep" />}
      {deep && <path d={d} transform="translate(0 .5)" className="edge" />}
      <path d={d} />
    </svg>
  );
}

const PALETTE: Record<string, string> = {
  r: "#c4472f", R: "#7d2a24", g: "#ffb347", G: "#b8722a", j: "#3fd6a0", J: "#1d7a63", c: "#a8fff0",
  s: "#8d8794", S: "#4a4655", w: "#ffeccb", k: "#14121a", o: "#ff7a2e",
};

const ICONS = {
  jaguar: [
    ".............SsSsSsSsSsSsSs",
    "...RrrrgrrgrrSsSsSsSsSsSsSs",
    "SsrrrrrrrrrrrkkkkkkkkkkkkkS",
    "SsrrwwrrrrrrrSsSsSsSsSsSsSs",
    "SsrwkkwrggggrSsSsSsSsSsSsSs",
    "Ss.rwwr.g..g...............",
    "S..RrR.....................",
  ],
  serpiente: [
    ".......w...w...............",
    "..JjjjjjjjjjjjjJ.sSsSsSsS..",
    "SSjjjjkjkjkjkjjJSsSsSsSsSsS",
    "SSjjcjjjjSSSjjjJ.sSsSsSsS..",
    "SSjjjjjjScccSjJ.SsSsSsSsSsS",
    "SS.jj.j.ScwcS..............",
    "S..JJ....SSS...............",
  ],
  eclipse: [
    ".....GggggggggggggggggggggG",
    "..SSsssssssssssssssssssS...",
    "SSsskkkss..................",
    "SSskogokssGggggggggggggggwg",
    "SSsskkkssssssssssssssssS...",
    "SS.ssss..GgggggggggggggggG.",
    "S...SS.....................",
  ],
  heart: [".rr.rr.", "rwrrrrr", "rrrrrrr", "RrrrrrR", ".RrrrR.", "..RrR..", "...R..."],
  shield: ["JjjjjjJ", "jcjjjjj", "jjjjjjj", "jjjjjjj", "JjjjjjJ", ".JjjjJ.", "..JJJ.."],
  tool: ["..ggg..", "..GkG..", ".jjjjj.", "jcjwjjj", "jjwwwjj", "JjjwjjJ", ".JJJJJ."],
  mark: ["...g...", "..ggg..", ".ggkgg.", "ggkjkgg", ".ggkgg.", "..ggg..", "...g..."],
};
export type IconName = keyof typeof ICONS;
export const isIcon = (name: string): name is IconName => name in ICONS;

/** `px` = one pixel, in HUD units. */
export function Icon({ name, px }: { name: IconName; px: number }) {
  const rows = ICONS[name];
  const paths = useMemo(() => {
    const by: Record<string, string> = {};
    rows.forEach((row, y) => [...row].forEach((c, x) => void (c !== "." && (by[c] = `${by[c] ?? ""}M${x} ${y}h1v1h-1z`))));
    return Object.entries(by);
  }, [rows]);
  return (
    <svg className="fps-icon" viewBox={`0 0 ${rows[0].length} ${rows.length}`} style={{ width: `calc(${rows[0].length * px} * var(--u))`, height: `calc(${rows.length * px} * var(--u))` }} aria-hidden>
      {paths.map(([c, d]) => (
        <path key={c} d={d} fill={PALETTE[c]} />
      ))}
    </svg>
  );
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const dither = (x: number, y: number) => BAYER[(y % 4) * 4 + (x % 4)];

function paint(w: number, h: number, pixel: (x: number, y: number) => [number, number, number, number]) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  const img = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) img.data.set(pixel(x, y), (y * w + x) * 4);
  g.putImageData(img, 0, 0);
  return `url(${c.toDataURL()})`;
}

/** The loading screen: a black sun over a stepped temple. */
export function sceneImage() {
  const W = 256;
  const H = 144;
  const bands = [[22, 12, 32], [52, 24, 52], [98, 38, 58], [154, 60, 50], [206, 96, 52], [240, 146, 74]];
  const SX = 176;
  const SY = 48;
  return paint(W, H, (x, y) => {
    const r = Math.hypot(x - SX, y - SY);
    if (r < 20) return [10, 7, 16, 255];
    if (r < 22) return [255, 236, 190, 255];
    if (r < 24.5) return [255, 179, 71, 255];
    // Temple: nine terraces, a stair and a shrine.
    const level = Math.floor((y - 62) / 7);
    const half = 24 + Math.max(0, level) * 11;
    const shrine = y >= 50 && y < 62 && Math.abs(x - SX) < 15;
    if (shrine && Math.abs(x - SX) < 3 && y > 54) return [63, 214, 160, 255];
    if (y >= 125 || shrine || (y >= 62 && Math.abs(x - SX) < half)) {
      const stair = y >= 62 && y < 125 && Math.abs(x - SX) < 7;
      const lit = stair ? y % 2 === 0 : y < 125 && (y - 62) % 7 === 0;
      const fire = [-34, 34].some((fx) => Math.abs(x - SX - fx) < 2 && y > 118 && y < 125);
      return fire ? [255, 150, 60, 255] : lit ? [70, 34, 48, 255] : [26, 15, 30, 255];
    }
    const cloud = Math.sin(x * 0.045 + Math.sin(y * 0.21) * 2.2) + Math.sin(x * 0.017 + y * 0.33) > 1.05 ? -1.1 : 0;
    const glow = Math.max(0, 1.5 - (r - 24) / 22);
    const t = Math.max(0, Math.min(5, (y / 125) * 5 + cloud + glow + dither(x, y) - 0.5));
    return [...(bands[Math.round(t)] as [number, number, number]), 255];
  });
}
