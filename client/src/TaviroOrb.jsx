import { useEffect, useRef } from "react";
import { renderGlass } from "./glassRender";

// Floating liquid-glass wave drawn per pixel on a small canvas and scaled up by CSS.
// The light follows the pointer and the surface keeps flowing over time.
const W = 300;
const H = 170;

export default function TaviroOrb({ className = "" }) {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    const img = ctx.createImageData(W, H);
    const ptr = { x: -0.4, y: -0.5 };
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const onMove = (e) => {
      ptr.x = (e.clientX / window.innerWidth - 0.5) * 1.4;
      ptr.y = (e.clientY / window.innerHeight - 0.5) * 1.4;
    };
    window.addEventListener("pointermove", onMove);
    const draw = (t) => {
      renderGlass(img.data, W, H, t, ptr.x, ptr.y);
      ctx.putImageData(img, 0, 0);
      canvas.style.translate = `${ptr.x * 18}px ${ptr.y * 12}px`;
    };
    let raf = 0;
    const loop = (ms) => { draw(ms / 1000); raf = requestAnimationFrame(loop); };
    if (reduce) draw(2); else raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  return <canvas ref={ref} className={`taviro-orb ${className}`} aria-hidden="true" />;
}
