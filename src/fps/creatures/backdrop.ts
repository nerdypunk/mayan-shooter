export function backdrop() {
  const image = document.createElement("canvas");
  image.width = 960;
  image.height = 420;
  const ctx = image.getContext("2d")!;
  let seed = 4118;
  const random = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
  const dusk = ctx.createLinearGradient(0, 0, 0, 420);
  for (const [index, color] of ["#1a1629", "#683142", "#b44829", "#f8a74e", "#482633", "#151921", "#0b1015"].entries())
    dusk.addColorStop(index / 6, color);
  ctx.fillStyle = dusk;
  ctx.fillRect(0, 0, 960, 420);
  for (let i = 0; i < 800; i++) {
    ctx.fillStyle = random() > .5 ? "#fcbb8112" : "#2116280d";
    ctx.fillRect(random() * 960, random() * 190, random() * 95, random() * 3);
  }
  for (let depth = 0; depth < 3; depth++) {
    ctx.fillStyle = ["#77383567", "#3d2734aa", "#171c24"][depth];
    for (let i = 0; i < 91; i++) {
      const x = random() * 960;
      const edge = Math.min(1, (Math.abs(x - 480) + 24) / 460);
      const y = 229 - (depth === 2 && x >= 483 && x <= 655 ? 9 : edge * 130 + 37) * (.44 + random() * .74);
      const r = 12 + random() * 32;
      ctx.fillRect(x, y, 2 + r * .16, 236 - y);
      for (let leaf = 0; leaf < 140; leaf++) {
        const angle = random() * Math.PI * 2;
        const u = x + Math.cos(angle) * r * random();
        const v = y + Math.sin(angle) * r * random() * .6;
        ctx.fillRect(u, v, random() * 8 + 1, random() * 6 + 1);
        if (leaf % 24 === 0) ctx.fillRect(u, v, .88, random() * 39);
      }
    }
  }
  ctx.fillStyle = "#11151c";
  ctx.fillRect(0, 222, 960, 198);
  for (let i = 0; i < 3500; i++) {
    const x = random() * 960, y = random() * 155;
    ctx.fillStyle = x > 470 && x < 650 ? "#f8905517" : "#ae9aaf0a";
    ctx.fillRect(x, 222 + y, random() * 15, random() * 1.2);
  }
  return `url(${image.toDataURL()})`;
}
