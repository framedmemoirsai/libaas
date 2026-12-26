// Device tiering for the 3D stage. Pure: pass in what the browser reports.

export type Tier = "low" | "mid" | "high";

export interface DeviceInfo {
  deviceMemory?: number; // GB, Chrome only
  hardwareConcurrency?: number;
  devicePixelRatio?: number;
  reducedMotion?: boolean;
  webgl?: boolean;
}

export interface StageSettings {
  tier: Tier;
  /** Max device pixel ratio the canvas renders at. */
  dpr: number;
  /** Longest side of any garment texture. */
  textureSize: number;
  /** Live texture cap before the LRU evicts. */
  textureCache: number;
  motion: boolean;
}

export function tierOf(d: DeviceInfo): Tier {
  const mem = d.deviceMemory ?? 8; // Safari doesn't report; assume capable
  const cores = d.hardwareConcurrency ?? 8;
  if (mem < 4 || cores <= 4) return "low";
  if (mem < 8 || cores <= 6) return "mid";
  return "high";
}

export function settingsFor(d: DeviceInfo): StageSettings {
  const tier = tierOf(d);
  const nativeDpr = d.devicePixelRatio ?? 1;
  const cap = tier === "low" ? 1.5 : 2;
  return {
    tier,
    dpr: Math.min(cap, Math.max(1, nativeDpr)),
    textureSize: tier === "low" ? 512 : 1024,
    textureCache: tier === "low" ? 16 : 24,
    motion: !d.reducedMotion,
  };
}

/** Read the live browser. Returns null-safe defaults on the server. */
export function readDevice(): DeviceInfo {
  if (typeof window === "undefined") return {};
  const nav = navigator as Navigator & { deviceMemory?: number };
  let webgl = false;
  try {
    const c = document.createElement("canvas");
    webgl = !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    webgl = false;
  }
  return {
    deviceMemory: nav.deviceMemory,
    hardwareConcurrency: nav.hardwareConcurrency,
    devicePixelRatio: window.devicePixelRatio,
    reducedMotion: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false,
    webgl,
  };
}
