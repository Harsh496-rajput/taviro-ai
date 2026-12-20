// Draws a flowing, translucent liquid-glass wave into an RGBA buffer.
// Pure function so it can be tested outside the browser.
export function renderGlass(d, W, H, t, px, py) {
  const hgt = (u, v) => {
    const r = Math.hypot(u, v * 1.7);
    const bulge = Math.max(0, 1 - r * r) * 0.9;
    return (
      bulge +
      0.32 * Math.sin(u * 3.2 + t * 0.9) * Math.cos(v * 2.6 - t * 0.7) +
      0.16 * Math.sin(u * 5.3 - v * 2.1 + t * 1.3)
    );
  };
  const e = 0.012;
  let Lx = -0.5 + px * 0.8, Ly = -0.6 + py * 0.8, Lz = 0.7;
  const ll = Math.hypot(Lx, Ly, Lz); Lx /= ll; Ly /= ll; Lz /= ll;
  const hx = Lx, hy = Ly, hz = Lz + 1, hn = Math.hypot(hx, hy, hz);
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const u = (i / W) * 2 - 1, v = (j / H) * 2 - 1, k = (j * W + i) * 4;
      const r = Math.hypot(u, v * 1.7), ang = Math.atan2(v * 1.7, u);
      const edge = 0.88 + 0.1 * Math.sin(ang * 3 + t * 0.8) + 0.05 * Math.sin(ang * 5 - t);
      const mask = Math.min(1, Math.max(0, (edge - r) * 24));
      if (mask <= 0) { d[k + 3] = 0; continue; }
      const dx = (hgt(u + e, v) - hgt(u - e, v)) / (2 * e);
      const dy = (hgt(u, v + e) - hgt(u, v - e)) / (2 * e);
      let nx = -dx * 0.55, ny = -dy * 0.55, nz = 1;
      const n = Math.hypot(nx, ny, nz); nx /= n; ny /= n; nz /= n;
      const df = Math.max(0, nx * Lx + ny * Ly + nz * Lz);
      const sp = Math.pow(Math.max(0, (nx * hx + ny * hy + nz * hz) / hn), 60);
      const fr = Math.pow(1 - nz, 1.6);
      const env = Math.pow(Math.sin(ny * 6 + nx * 2.5 + t * 0.5) * 0.5 + 0.5, 3);
      const a = nx * 0.9 + ny * 0.6 + t * 0.06;
      const cr = 0.5 + 0.5 * Math.cos(6.283 * a);
      const cg = 0.5 + 0.5 * Math.cos(6.283 * (a + 0.33));
      const cb = 0.5 + 0.5 * Math.cos(6.283 * (a + 0.67));
      const base = 0.25 + 0.55 * df;
      d[k] = Math.min(255, (110 + 90 * cr) * base + env * 90 + fr * 110 + sp * 255);
      d[k + 1] = Math.min(255, (90 + 110 * cg) * base + env * 110 + fr * 140 + sp * 255);
      d[k + 2] = Math.min(255, (180 + 70 * cb) * base + env * 140 + fr * 190 + sp * 255);
      const glass = 0.42 + 0.58 * Math.min(1, fr * 1.8 + sp + env * 0.5);
      d[k + 3] = mask * glass * 255;
    }
  }
}
