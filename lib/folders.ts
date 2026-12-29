// The folders on Saved: what they look like and which looks are in them.

import type { Garment, Look } from "./types";

export type Pattern = "gloss" | "envelope" | "sequins" | "gingham" | "stripes";
export type StickerKind = "heart" | "star" | "sparkle" | "flower" | "bow" | "moon" | "sun" | "bolt" | "crown" | "gem" | "cloud" | "smile" | "cherry" | "butterfly" | "tape" | "pearls" | "disco" | "daisy";

/** Positions are in the folder's own 160 x 140 space. */
export interface Sticker { id: string; kind: StickerKind; x: number; y: number; s: number; r: number }
export interface Stroke { c: string; w: number; p: number[] }

export interface FolderData {
  id: string;
  name: string;
  color: string;
  pattern: Pattern;
  stickers: Sticker[];
  strokes: Stroke[];
  /** looks put in by hand, and looks taken out of a folder that fills itself */
  add: string[];
  drop: string[];
}

type Placed = [StickerKind, number, number, number, number];
export const place = (id: string, list: Placed[]): Sticker[] => list.map(([kind, x, y, s, r], i) => ({ id: `${id}-${i}`, kind, x, y, s, r }));

/** One-tap starting looks for a folder: colour, texture and a few stickers. */
export const VIBES: { name: string; color: string; pattern: Pattern; stickers: Placed[] }[] = [
  { name: "Coquette", color: "#f3b6c6", pattern: "gingham", stickers: [["bow", 126, 62, 2, 8], ["cherry", 134, 112, 1.5, -10], ["pearls", 40, 66, 1.8, -8]] },
  { name: "Midnight", color: "#33415f", pattern: "sequins", stickers: [["moon", 132, 76, 1.8, -8], ["sparkle", 104, 64, 1, 0], ["sparkle", 142, 112, 0.8, 12]] },
  { name: "Garden", color: "#b9ceb0", pattern: "gloss", stickers: [["daisy", 130, 82, 2, 10], ["butterfly", 98, 68, 1.3, -14], ["daisy", 142, 116, 1.1, -6]] },
  { name: "Disco", color: "#c9b6e8", pattern: "stripes", stickers: [["disco", 130, 72, 2, 6], ["heart", 138, 114, 1.2, 14], ["sparkle", 100, 66, 1.1, 0]] },
  { name: "Old money", color: "#e8dcc3", pattern: "envelope", stickers: [["tape", 48, 50, 2.2, -12], ["crown", 132, 82, 1.5, 8]] },
  { name: "Festive", color: "#9d2f45", pattern: "sequins", stickers: [["sun", 130, 74, 1.7, 0], ["sparkle", 104, 66, 1.1, -10], ["gem", 140, 114, 1, 8]] },
];

const plain = (id: string, name: string, color: string): FolderData => ({ id, name, color, pattern: "gloss", stickers: [], strokes: [], add: [], drop: [] });

/** The four to start with: plain washes from the app's own colours, ready to be decorated. */
export const DEFAULT_FOLDERS: FolderData[] = [
  plain("classy", "Classy", "#e8dcc3"),
  plain("fav", "Fav", "#e3a8a4"),
  plain("festive", "Festive", "#8f3646"),
  plain("moody", "Moody", "#6b7185"),
];
export const isDefault = (id: string) => DEFAULT_FOLDERS.some((f) => f.id === id);
export const newFolder = (name: string, color: string): FolderData => plain(`own-${Date.now()}`, name, color);

const DRESSY = /gown|lehenga|saree|sari|sherwani|anarkali|kurta|kurti|embroider|sequin|zari/i;

/** Whether a kept look is in a folder. Fav and Festive also fill themselves. */
export function holds(f: FolderData, o: { id: string; saved: boolean; look: Look }, byId: Map<string, Garment>) {
  const dressy = () =>
    [o.look.top_id, o.look.bottom_id, o.look.layer_id].some((id) => {
      const g = id ? byId.get(id) : null;
      return !!g && DRESSY.test(g.name);
    });
  const fills = f.id === "fav" ? o.saved : f.id === "festive" && dressy();
  return f.add.includes(o.id) || (fills && !f.drop.includes(o.id));
}

/** The folders with a look put into one of them, or taken out of it. */
export function file(folders: FolderData[], folderId: string, lookId: string, on: boolean): FolderData[] {
  const without = (list: string[]) => list.filter((i) => i !== lookId);
  return folders.map((f) => (f.id === folderId ? { ...f, add: on ? [...without(f.add), lookId] : without(f.add), drop: on ? without(f.drop) : [...without(f.drop), lookId] } : f));
}

const KEY = "cs_folders_v3"; // v3: plain starting colours. Older folders are carried over below.

export function loadFolders(): FolderData[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
    const before = localStorage.getItem("cs_folders_v2");
    if (before) return JSON.parse(before);
    // folders made before they could be decorated
    const old = JSON.parse(localStorage.getItem("cs_folders") ?? "[]") as { id: string; name: string; color: string; looks: string[] }[];
    return [...DEFAULT_FOLDERS, ...old.map((f) => ({ id: f.id, name: f.name, color: f.color, pattern: "gloss" as const, stickers: [], strokes: [], add: f.looks, drop: [] }))];
  } catch {
    return DEFAULT_FOLDERS;
  }
}
export function storeFolders(folders: FolderData[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(folders));
  } catch {}
}
