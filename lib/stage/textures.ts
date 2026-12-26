"use client";
// Browser-side texture making for the 3D stage: silhouette masks, fabric swatches,
// photo loading, and an LRU cache that disposes GPU textures when it evicts.

import * as THREE from "three";
import type { Fabric, Garment } from "../types";
import { SILHOUETTES, type Shape } from "./silhouettes";
import { photoUrl } from "../client";

/* ---------- loading ---------- */

const bitmapCache = new Map<string, Promise<ImageBitmap | HTMLImageElement>>();

export function loadBitmap(url: string): Promise<ImageBitmap | HTMLImageElement> {
  let p = bitmapCache.get(url);
  if (!p) {
    p = (async () => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`photo ${res.status}`);
      const blob = await res.blob();
      try {
        return await createImageBitmap(blob);
      } catch {
        const img = new Image();
        img.src = URL.createObjectURL(blob);
        await img.decode();
        return img;
      }
    })();
    p.catch(() => bitmapCache.delete(url));
    bitmapCache.set(url, p);
  }
  return p;
}

/* ---------- drawing ---------- */

type Bitmap = ImageBitmap | HTMLImageElement;

function canvasFor(shape: Shape, size: number) {
  const { h } = SILHOUETTES[shape];
  const aspect = h / 100;
  const w = aspect >= 1 ? Math.round(size / aspect) : size;
  const ht = aspect >= 1 ? size : Math.round(size * aspect);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = ht;
  const ctx = c.getContext("2d")!;
  // Path space is 100 × h; scale it onto the canvas.
  ctx.scale(w / 100, ht / h);
  return { c, ctx, path: new Path2D(SILHOUETTES[shape].d), h };
}

function fabricPattern(ctx: CanvasRenderingContext2D, fabric: Fabric) {
  const tile = document.createElement("canvas");
  tile.width = tile.height = 8;
  const t = tile.getContext("2d")!;
  const light = "rgba(255,255,255,.14)", dark = "rgba(0,0,0,.08)";
  switch (fabric) {
    case "linen":
    case "cotton":
    case "khadi":
      t.fillStyle = light; t.fillRect(0, 0, 8, 1);
      t.fillStyle = dark; t.fillRect(0, 0, 1, 8);
      if (fabric === "khadi") { t.fillStyle = dark; t.fillRect(0, 4, 8, 1); }
      break;
    case "denim":
      t.strokeStyle = light; t.beginPath(); t.moveTo(0, 8); t.lineTo(8, 0); t.stroke();
      t.strokeStyle = dark; t.beginPath(); t.moveTo(0, 4); t.lineTo(4, 0); t.stroke();
      break;
    case "wool":
    case "knit":
      t.strokeStyle = light; t.beginPath(); t.moveTo(0, 0); t.lineTo(8, 8); t.moveTo(0, 8); t.lineTo(8, 0); t.stroke();
      break;
    default:
      return null;
  }
  return ctx.createPattern(tile, "repeat");
}

/** Shading that sells the curve of cloth: darker edges, a little weight at the hem. */
function shade(ctx: CanvasRenderingContext2D, h: number, strength = 1) {
  ctx.globalCompositeOperation = "source-atop";
  const side = ctx.createLinearGradient(0, 0, 100, 0);
  side.addColorStop(0, `rgba(0,0,0,${0.22 * strength})`);
  side.addColorStop(0.18, "rgba(0,0,0,0)");
  side.addColorStop(0.82, "rgba(0,0,0,0)");
  side.addColorStop(1, `rgba(0,0,0,${0.22 * strength})`);
  ctx.fillStyle = side;
  ctx.fillRect(0, 0, 100, h);
  const hem = ctx.createLinearGradient(0, 0, 0, h);
  hem.addColorStop(0, `rgba(255,255,255,${0.08 * strength})`);
  hem.addColorStop(0.7, "rgba(0,0,0,0)");
  hem.addColorStop(1, `rgba(0,0,0,${0.14 * strength})`);
  ctx.fillStyle = hem;
  ctx.fillRect(0, 0, 100, h);
  ctx.globalCompositeOperation = "source-over";
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Where the garment is in a phone photo, cheaply: pixels that differ from the
 * border colour (the bed, floor or wall it was shot on). A poor man's cutout until
 * the real one exists. Works on a ~96px copy, so it costs a few milliseconds.
 */
export function estimateGarmentBox(bmp: Bitmap): Box {
  const bw = "naturalWidth" in bmp ? bmp.naturalWidth : bmp.width;
  const bh = "naturalHeight" in bmp ? bmp.naturalHeight : bmp.height;
  const full = { x: 0, y: 0, w: bw, h: bh };
  const W = 96, H = Math.max(16, Math.round((96 * bh) / bw));
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return full;
  ctx.drawImage(bmp, 0, 0, W, H);
  const d = ctx.getImageData(0, 0, W, H).data;

  // Border colour: median of a 2px ring.
  const ring: number[][] = [[], [], []];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (x > 1 && x < W - 2 && y > 1 && y < H - 2) continue;
      const i = (y * W + x) * 4;
      ring[0].push(d[i]); ring[1].push(d[i + 1]); ring[2].push(d[i + 2]);
    }
  const med = (a: number[]) => a.sort((p, q) => p - q)[a.length >> 1];
  const br = med(ring[0]), bg = med(ring[1]), bb = med(ring[2]);

  // Mask of "not background", then a robust bbox (2nd..98th percentile per axis).
  const cols = new Array<number>(W).fill(0), rows = new Array<number>(H).fill(0);
  let total = 0;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const dist = Math.abs(d[i] - br) + Math.abs(d[i + 1] - bg) + Math.abs(d[i + 2] - bb);
      if (dist > 70) { cols[x]++; rows[y]++; total++; }
    }
  if (total < W * H * 0.04) return full; // nothing distinct from the background: use the whole photo
  const span = (hist: number[]) => {
    let acc = 0, lo = 0, hi = hist.length - 1;
    for (let i = 0; i < hist.length; i++) { acc += hist[i]; if (acc >= total * 0.02) { lo = i; break; } }
    acc = 0;
    for (let i = hist.length - 1; i >= 0; i--) { acc += hist[i]; if (acc >= total * 0.02) { hi = i; break; } }
    return [lo, hi];
  };
  const [x0, x1] = span(cols), [y0, y1] = span(rows);
  const pad = 0.04;
  const x = Math.max(0, (x0 / W - pad) * bw), y = Math.max(0, (y0 / H - pad) * bh);
  const w = Math.min(bw - x, ((x1 + 1) / W + pad) * bw - x), h = Math.min(bh - y, ((y1 + 1) / H + pad) * bh - y);
  if (w < bw * 0.15 || h < bh * 0.15) return full;
  return { x, y, w, h };
}

/** A photo masked into the garment's silhouette, cropped to where the garment is. */
export function drawMaskedPhoto(shape: Shape, size: number, bmp: Bitmap, box: Box = estimateGarmentBox(bmp)): HTMLCanvasElement {
  const { c, ctx, path, h } = canvasFor(shape, size);
  // Cover the path box with the garment's own box, centred.
  const s = Math.max(100 / box.w, h / box.h);
  const dw = box.w * s, dh = box.h * s;
  ctx.save();
  ctx.clip(path);
  ctx.drawImage(bmp, box.x, box.y, box.w, box.h, (100 - dw) / 2, (h - dh) / 2, dw, dh);
  ctx.restore();
  shade(ctx, h, 0.8);
  return c;
}

/** A photo-less garment: its fabric colour and weave in the silhouette. */
export function drawSwatch(shape: Shape, size: number, colorHex: string, fabric: Fabric): HTMLCanvasElement {
  const { c, ctx, path, h } = canvasFor(shape, size);
  ctx.fillStyle = colorHex;
  ctx.fill(path);
  const pat = fabricPattern(ctx, fabric);
  if (pat) {
    ctx.fillStyle = pat;
    ctx.fill(path);
  }
  if (fabric === "silk") {
    const sheen = ctx.createLinearGradient(0, 0, 100, h);
    sheen.addColorStop(0, "rgba(255,255,255,.28)");
    sheen.addColorStop(0.35, "rgba(255,255,255,0)");
    sheen.addColorStop(0.6, "rgba(255,255,255,.18)");
    sheen.addColorStop(0.8, "rgba(255,255,255,0)");
    ctx.fillStyle = sheen;
    ctx.fill(path);
  }
  if (fabric === "leather") {
    const g = ctx.createRadialGradient(50, h * 0.35, 5, 50, h * 0.4, 70);
    g.addColorStop(0, "rgba(255,255,255,.22)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fill(path);
  }
  shade(ctx, h);
  return c;
}

/** An empty slot: a faint dashed silhouette inviting a tap. */
export function drawGhost(shape: Shape, size: number): HTMLCanvasElement {
  const { c, ctx, path } = canvasFor(shape, size);
  ctx.fillStyle = "rgba(255,255,255,.22)";
  ctx.fill(path);
  ctx.setLineDash([3, 3]);
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = "rgba(110,101,91,.55)";
  ctx.stroke(path);
  return c;
}

/* ---------- textures + cache ---------- */

export function toTexture(canvas: HTMLCanvasElement | Bitmap, anisotropy = 4): THREE.Texture {
  const t = new THREE.CanvasTexture(canvas as HTMLCanvasElement);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = anisotropy;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  return t;
}

/** LRU of live GPU textures. Evicted textures are disposed. */
export class TextureCache {
  private map = new Map<string, { tex: Promise<THREE.Texture>; at: number }>();
  constructor(public max = 24) {}

  get(key: string, make: () => Promise<THREE.Texture>): Promise<THREE.Texture> {
    const hit = this.map.get(key);
    if (hit) {
      hit.at = performance.now();
      return hit.tex;
    }
    const tex = make();
    tex.catch(() => this.map.delete(key));
    this.map.set(key, { tex, at: performance.now() });
    this.evict();
    return tex;
  }

  private evict() {
    while (this.map.size > this.max) {
      let oldest: string | null = null, at = Infinity;
      for (const [k, v] of this.map) if (v.at < at) { at = v.at; oldest = k; }
      if (!oldest) break;
      const entry = this.map.get(oldest)!;
      this.map.delete(oldest);
      entry.tex.then((t) => t.dispose()).catch(() => {});
    }
  }

  get size() {
    return this.map.size;
  }

  clear() {
    for (const v of this.map.values()) v.tex.then((t) => t.dispose()).catch(() => {});
    this.map.clear();
  }
}

export function garmentKey(g: Garment, shape: Shape, size: number) {
  return `${g.id}:${g.updated_at}:${g.has_photo ? "p" : g.color_hex + g.fabric_class}:${shape}:${size}`;
}

/** The texture for a garment layer: masked photo, else fabric swatch. */
export async function makeGarmentTexture(g: Garment, shape: Shape, size: number, anisotropy: number): Promise<THREE.Texture> {
  if (g.has_photo) {
    try {
      const bmp = await loadBitmap(photoUrl(g));
      return toTexture(drawMaskedPhoto(shape, size, bmp), anisotropy);
    } catch {
      // fall through to the swatch
    }
  }
  return toTexture(drawSwatch(shape, size, g.color_hex, g.fabric_class), anisotropy);
}
