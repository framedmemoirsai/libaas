"use client";
// Ivory linen curtains over the Wardrobe: they part from the middle, the hem trailing the rail,
// and fade away, all in about a second. Drawn on a canvas, purely for show: taps pass through,
// and with reduced motion they never appear.

import { useLayoutEffect, useRef, useState } from "react";

const HOLD = 0.08; // seconds hanging shut
const SWEEP = 0.7; // seconds for any one height to travel
const LAG = 0.18; // how far the hem trails the rail
const FADE_AT = 0.95;
const END = 1.2;

const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** A length of linen: broad soft folds, lit from the front, with the slubs of the weave. */
function linen(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const x = c.getContext("2d")!, img = x.createImageData(w, h);
  let seed = 41;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5);
  const warp = Array.from({ length: w }, rnd), weft = Array.from({ length: h }, rnd);
  for (let j = 0; j < h; j++) {
    const drop = j / h;
    for (let i = 0; i < w; i++) {
      const u = i / w;
      const a = (u + Math.sin(drop * 3 + u * 6) * 0.01 * drop) * Math.PI * 2;
      const fold = Math.sin(a * 5 + Math.sin(a * 2.3) * 1.3) * 0.8 + Math.sin(a * 11 + 1.2) * 0.18 * (0.4 + drop);
      const light = 232 + fold * 17 - 9 * Math.max(0, drop - 0.75) * 4;
      const weave = warp[i] * 9 + weft[j] * 8 + rnd() * 5;
      const n = (j * w + i) * 4;
      img.data[n] = light + weave + 7;
      img.data[n + 1] = light + weave + 1;
      img.data[n + 2] = light + weave - 11;
      img.data[n + 3] = 255;
    }
  }
  x.putImageData(img, 0, 0);
  return c;
}

function brass(x: CanvasRenderingContext2D, from: number, to: number) {
  const g = x.createLinearGradient(0, from, 0, to);
  g.addColorStop(0, "#f3e2b8");
  g.addColorStop(0.55, "#bd9a5c");
  g.addColorStop(1, "#8b6c38");
  return g;
}

function draw(x: CanvasRenderingContext2D, cloth: HTMLCanvasElement, W: number, H: number, t: number) {
  x.clearRect(0, 0, W, H);
  const half = W / 2 + 1, strip = 4, rail = 10, top = 16;

  for (const side of [1, -1]) {
    x.save();
    if (side < 0) {
      x.translate(W, 0);
      x.scale(-1, 1);
    }
    const edge: [number, number][] = [];
    for (let y = top; y < H; y += strip) {
      const d = y / H;
      const open = ease((t - HOLD - LAG * d) / SWEEP);
      const ripple = Math.sin(d * 8 - t * 9) * 4 * open * (1 - open) * 4 * d;
      const wide = Math.max(0, half * (1 - open) + (open < 1 ? ripple : 0));
      x.drawImage(cloth, 0, (y / H) * cloth.height, cloth.width, (strip / H) * cloth.height + 1, 0, y, wide, strip + 0.6);
      edge.push([wide, y]);
    }
    const trace = () => {
      x.beginPath();
      edge.forEach(([ex, ey], i) => x[i ? "lineTo" : "moveTo"](ex, ey));
      x.lineTo(edge[edge.length - 1][0], H);
    };
    // a soft shadow on what is behind, then the narrow maroon edge
    trace();
    x.lineWidth = 16;
    x.strokeStyle = "rgba(70,45,30,.12)";
    x.stroke();
    trace();
    x.lineWidth = 3;
    x.strokeStyle = "#5e1f2c";
    x.stroke();
    // small brass rings, sliding along the rail with the cloth
    const reach = edge[0][0];
    x.strokeStyle = "#a9854a";
    x.lineWidth = 2;
    for (let i = 0; i <= 6; i++) {
      x.beginPath();
      x.arc(6 + ((reach - 8) * i) / 6, rail + 2, 5.5, 0, Math.PI * 2);
      x.stroke();
    }
    x.restore();
  }

  x.fillStyle = brass(x, rail - 6, rail);
  x.fillRect(0, rail - 6, W, 5);
  for (const end of [6, W - 6]) {
    x.beginPath();
    x.arc(end, rail - 4, 6, 0, Math.PI * 2);
    x.fill();
  }
}

export function Curtains() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [gone, setGone] = useState(false);

  useLayoutEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return setGone(true);
    const { width: W, height: H } = canvas.getBoundingClientRect();
    if (!W || !H) return setGone(true);
    const k = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * k;
    canvas.height = H * k;
    const x = canvas.getContext("2d")!;
    x.scale(k, k);
    const cloth = linen(360, 560);
    draw(x, cloth, W, H, 0); // shut before the first paint, so the wardrobe doesn't flash
    let start = 0;
    let frame = requestAnimationFrame(function tick(now) {
      start ||= now;
      const t = (now - start) / 1000;
      draw(x, cloth, W, H, t);
      // fade the finished picture as one; fading strip by strip would show their joins
      canvas.style.opacity = String(Math.min(1, (END - t) / (END - FADE_AT)));
      if (t < END) frame = requestAnimationFrame(tick);
      else setGone(true);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  if (gone) return null;
  return <canvas ref={ref} aria-hidden className="curtains" />;
}
