export function paint(canvas: HTMLCanvasElement, day: boolean) {
  const c = canvas.getContext("2d")!;
  const w = (canvas.width = 768),
    h = (canvas.height = 432);
  let seed = 4888;
  const roll = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function rect(x: number, y: number, width: number, height: number, col: string) {
    c.fillStyle = col;
    c.fillRect(x | 0, y | 0, Math.ceil(width), Math.ceil(height));
  }
  function gradient(y: number, end: number, a: string, b: string) {
    const g = c.createLinearGradient(0, y, 0, end);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    c.fillStyle = g;
    c.fillRect(0, y, w, end - y);
  }
  function glow(x: number, y: number, r: number, color: string) {
    const g = c.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + "00");
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function masonry(x: number, y: number, width: number, height: number, size: number, base: string) {
    rect(x, y, width, height, base);
    for (let j = 0; j < height; j += size)
      for (let i = 0; i < width;) {
        const len = Math.min(width - i, Math.round((1.1 + roll() * 2) * size));
        const tall = Math.min(height - j, size);
        rect(x + i, y + j, len - 1, tall - 1, roll() < 0.42 ? "#e8d29c12" : "#00060a21");
        rect(x + i, y + j, len - 1, 1, "#ffffe11e");
        rect(x + i, y + j + 1, 1, tall - 2, "#00050c20");
        for (let n = 0; n < (len * tall) / 16; n++)
          rect(x + i + roll() * (len - 2), y + j + roll() * (tall - 1), 2, 1, roll() < 0.6 ? "#04080b18" : "#ffe2b719");
        i += len;
      }
  }
  gradient(0, 244, day ? "#497776" : "#091322", day ? "#fff0b8" : "#55958b");
  glow(410, 157, 188, day ? "#ffeabcdd" : "#73b39955");
  for (let layer = 0; layer < 3; layer++) {
    for (let x = 0; x < w; x += 3) {
      const y = 104 + layer * 23 + Math.sin(x * 0.024 + layer) * 16 + Math.sin(x * 0.068) * 4 + roll() * 9;
      rect(x, y, 3, 244 - y, (day ? ["#9dafa0", "#7b9481", "#62755e"] : ["#346064", "#295055", "#213e42"])[layer]);
    }
  }
  const rock = day ? "#c39e75" : "#385054",
    shade = day ? "#916f56" : "#233339";
  for (let i = 0; i < 6; i++) {
    const x = 229 + i * 16,
      y = 221 - i * 16;
    masonry(x, y, 768 - 2 * x, 21, 6, rock);
    rect(x, y + 1, 768 - 2 * x, 4, "#130f1a4d");
    rect(x - 3, y, 774 - 2 * x, 1, day ? "#ffdfa0" : "#859684");
  }
  for (let i = 0; i < 26; i++) {
    const x = 331 + i;
    rect(x, 231 - i * 3.5, 768 - 2 * x, 4, shade);
    rect(x, 231 - i * 3.5, 768 - 2 * x, 1, day ? "#efcb92" : "#6a8073");
  }
  masonry(319, 98, 130, 45, 7, rock);
  for (const x of [338, 374, 410]) {
    rect(x, 113, 20, 30, shade);
    rect(x, 113, 15, 30, day ? "#573e31" : "#121922");
  }
  masonry(312, 93, 144, 14, 7, shade);
  masonry(309, 90, 150, 6, 5, rock);
  masonry(333, 76, 102, 14, 5, rock);
  masonry(340, 72, 88, 4, 4, shade);
  for (let i = 0; i < 7; i++) rect(347 + i * 11, 80, 5, 6, shade);
  gradient(241, h, day ? "#d9b17b" : "#3c4a48", day ? "#876045" : "#0d121a");
  for (let i = 0; i < 13; i++) {
    const y = 241 + i * i * 1.24;
    const stride = 12 + i * 9;
    for (let x = -stride / 2; x < w; x += stride) {
      rect(x, y, stride - 1, 1 + i * 2.48, roll() < 0.5 ? "#00001023" : "#ffeac60b");
      rect(x, y, stride, 1, "#0b09152b");
    }
  }
  for (const s of [-1, 1]) {
    const cx = 384 + s * 188;
    const col = day ? "#936948" : "#222830";
    masonry(cx - 41, 34, 82, 222, 13, col);
    for (const y of [36, 66, 91, 215, 242]) {
      masonry(cx - 49, y, 98, 15, 9, day ? "#b78b5e" : "#38373a");
      rect(cx - 41, y + 15, 82, 6, "#06030e4d");
    }
    for (let i = 0; i < 3; i++) {
      const y = 114 + i * 33;
      rect(cx - 13, y, 26, 26, shade);
      rect(cx - 9, y + 4, 18, 18, col);
      rect(cx - 5, y + 8, 10, 10, shade);
    }
    const x = cx - s * 51;
    masonry(x - 14, 178, 28, 78, 7, shade);
    masonry(x - 20, 172, 40, 10, 5, col);
    for (let i = 0; i < 28; i++) rect(x - 9 + roll() * 17, 149 + roll() * 20, 3, 6 + roll() * 9, "#ff8427");
    rect(x - 6, 159, 12, 13, "#fff598");
    glow(x, 164, 69, "#ff6815ce");
    glow(x, 164, 21, "#fff69bb5");
    glow(x, 259, 50, "#ff7e2344");
    for (let i = 0; i < 34; i++) rect(x - 16 + roll() * 32, 125 + roll() * 41, 1, 1, "#ffc55e");
    for (let i = 0; i < 8; i++) masonry(s === 1 ? 610 : 0, 176 - i * 28, 158, 106, 16, col);
  }
  masonry(0, 0, w, 49, 16, day ? "#895d3e" : "#151923");
  masonry(0, 35, w, 16, 10, day ? "#b68e60" : "#282631");
  for (let x = 0; x < w; x += 3) {
    const length = Math.max(0, 40 * Math.cos(x * 0.028) + Math.abs(x - 384) * 0.11 + roll() * 22 - 30);
    for (let y = 0; y < length; y += 3) rect(x, 51 + y, 3, 3, roll() < 0.5 ? "#102326" : "#152526");
  }
  for (let i = 0; i < 7400; i++) rect(roll() * w, roll() * h, 1, 1, "#fff9e911");
  const fog = c.createLinearGradient(0, 0, w, 0);
  fog.addColorStop(0, "#060a12f7");
  fog.addColorStop(0.19, "#080a11cb");
  fog.addColorStop(0.43, "#050a1711");
  fog.addColorStop(1, "#07081833");
  c.fillStyle = fog;
  c.fillRect(0, 0, w, h);
}
