import { useEffect, useRef } from "react";

// Animated 3D-lit orb drawn per pixel on a small canvas and scaled up by CSS.
// The light follows the pointer, and the surface keeps morphing over time.
export default function TaviroOrb({ resolution = 220, className = "" }) {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    const R = resolution;
    canvas.width = R;
    canvas.height = R;
    const ctx = canvas.getContext("2d");
    const img = ctx.createImageData(R, R);
    const d = img.data;
    const ptr = { x: -0.4, y: -0.5 };
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const onMove = (e) => {
      ptr.x = (e.clientX / window.innerWidth - 0.5) * 1.4;
      ptr.y = (e.clientY / window.innerHeight - 0.5) * 1.4;
    };
    window.addEventListener("pointermove", onMove);

    function draw(t) {
      let L = [-0.5 + ptr.x * 0.8, -0.6 + ptr.y * 0.8, 0.75];
      const ll = Math.hypot(...L);
      L = L.map((v) => v / ll);
      const hx = L[0], hy = L[1], hz = L[2] + 1;
      const hn = Math.hypot(hx, hy, hz);
      for (let j = 0; j < R; j++) {
        for (let i = 0; i < R; i++) {
          const X = (i / R) * 2 - 1;
          const Y = (j / R) * 2 - 1;
          const r2 = X * X + Y * Y;
          const k = (j * R + i) * 4;
          if (r2 > 1) { d[k + 3] = 0; continue; }
          const Z = Math.sqrt(1 - r2);
          let nx = X + 0.32 * Math.sin(2.4 * Y + t * 1.1) * Math.cos(1.7 * Z + t * 0.7);
          let ny = Y + 0.32 * Math.sin(2.1 * X + t * 0.9 + 1.3) * Math.cos(1.9 * Z + t * 0.6);
          let nz = Z + 0.22 * Math.sin(2.7 * X + 2.2 * Y + t);
          const n = Math.hypot(nx, ny, nz);
          nx /= n; ny /= n; nz /= n;
          const df = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
          const sp = Math.pow(Math.max(0, (nx * hx + ny * hy + nz * hz) / hn), 48);
          const fr = Math.pow(1 - nz, 2.2);
          const a = nx * 0.55 + ny * 0.35 + t * 0.08;
          const cr = 0.5 + 0.5 * Math.cos(6.283 * a);
          const cg = 0.5 + 0.5 * Math.cos(6.283 * (a + 0.33));
          const cb = 0.5 + 0.5 * Math.cos(6.283 * (a + 0.67));
          const sh = 0.32 + 0.68 * df;
          const sn = Math.pow(Math.sin(ny * 7 + nx * 3 + t * 0.8) * 0.5 + 0.5, 8) * 80;
          d[k] = Math.min(255, (0.45 + 0.35 * cr) * sh * 255 + fr * 70 + sp * 255 + sn);
          d[k + 1] = Math.min(255, (0.3 + 0.4 * cg) * sh * 255 + fr * 90 + sp * 255 + sn);
          d[k + 2] = Math.min(255, (0.75 + 0.25 * cb) * sh * 255 + fr * 130 + sp * 255 + sn);
          d[k + 3] = Math.min(1, (1 - Math.sqrt(r2)) * R * 0.5) * 255;
        }
      }
      ctx.putImageData(img, 0, 0);
      canvas.style.translate = `${ptr.x * 16}px ${ptr.y * 16}px`;
    }

    let raf = 0;
    const loop = (ms) => { draw(ms / 1000); raf = requestAnimationFrame(loop); };
    if (reduce) draw(2); else raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
    };
  }, [resolution]);

  return <canvas ref={ref} className={`taviro-orb ${className}`} aria-hidden="true" />;
}
