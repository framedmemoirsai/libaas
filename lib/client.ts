"use client";
import { DEMO, demoApi } from "./demo";
import type { Garment } from "./types";

/** Resize + compress a camera photo in the browser before upload (blueprint: 1024px WebP). */
export async function compressImage(file: File, maxSide = 1024, quality = 0.82): Promise<string> {
  const bitmap = await createImageBitmap(file).catch(async () => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  });
  const w = "naturalWidth" in bitmap ? bitmap.naturalWidth : bitmap.width;
  const h = "naturalHeight" in bitmap ? bitmap.naturalHeight : bitmap.height;
  const scale = Math.min(1, maxSide / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const webp = canvas.toDataURL("image/webp", quality);
  // Older iOS Safari can't encode WebP and silently returns PNG; use JPEG there.
  return webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/jpeg", quality);
}

export async function api<T>(url: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  // the frontend-only copy keeps the wardrobe in the browser
  if (DEMO) {
    const local = await demoApi(url, init?.method ?? "GET", init?.json, send);
    if (local !== undefined) return local as T;
  }
  return send<T>(url, init);
}

async function send<T>(url: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: init?.json !== undefined ? { "content-type": "application/json" } : init?.headers,
    body: init?.json !== undefined ? JSON.stringify(init.json) : init?.body,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) {
    window.location.href = "/login";
  }
  if (!res.ok) throw Object.assign(new Error(data.error || `Request failed (${res.status})`), { data, status: res.status });
  return data as T;
}

export function photoUrl(g: Pick<Garment, "id" | "updated_at" | "photo">) {
  return g.photo ?? `/api/closet/${g.id}/photo?v=${encodeURIComponent(g.updated_at)}`;
}

/** Pick dark or light text for a swatch. */
export function inkOn(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 160 ? "#1d1a17" : "#fffcf7";
}
