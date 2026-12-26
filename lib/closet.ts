import "server-only";
import { randomBytes } from "node:crypto";
import { db, toBuffer } from "./db";
import {
  CATEGORIES,
  FABRICS,
  SEASONS,
  type Category,
  type FitCut,
  type Garment,
  type GarmentDraft,
  type Look,
  type OutfitPick,
  type SavedOutfit,
} from "./types";

const COLS = `id, name, category, color_name, color_hex, fabric_class, pattern, formality, season, notes,
  in_laundry, (photo IS NOT NULL) AS has_photo, updated_at, fit_cut`;

function rowToGarment(r: Record<string, unknown>): Garment {
  const updated = new Date(r.updated_at as string).toISOString();
  const part = (p: "a" | "b") => `/api/closet/${String(r.id)}/photo?part=${p}&v=${encodeURIComponent(updated)}`;
  return {
    ...(r.fit_cut ? { fit: { cut: r.fit_cut as FitCut, a: part("a"), b: part("b") } } : {}),
    id: String(r.id),
    name: String(r.name),
    category: r.category as Category,
    color_name: String(r.color_name ?? ""),
    color_hex: String(r.color_hex ?? "#9CA3AF"),
    fabric_class: r.fabric_class as Garment["fabric_class"],
    pattern: String(r.pattern ?? "solid"),
    formality: Number(r.formality ?? 3),
    season: r.season as Garment["season"],
    notes: String(r.notes ?? ""),
    in_laundry: Boolean(r.in_laundry),
    has_photo: Boolean(r.has_photo),
    updated_at: updated,
  };
}

/** Clamp anything a model or a form sends into a valid garment. */
export function cleanDraft(input: Partial<GarmentDraft>): GarmentDraft {
  const str = (v: unknown, max = 80) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const category = CATEGORIES.includes(input.category as Category) ? (input.category as Category) : "top";
  const fabric = FABRICS.includes(input.fabric_class as never) ? input.fabric_class! : "other";
  const season = SEASONS.includes(input.season as never) ? input.season! : "all";
  const hex = /^#[0-9a-fA-F]{6}$/.test(String(input.color_hex)) ? String(input.color_hex).toUpperCase() : "#9CA3AF";
  const formality = Math.min(5, Math.max(1, Math.round(Number(input.formality) || 3)));
  return {
    name: str(input.name) || "Untitled piece",
    category,
    color_name: str(input.color_name, 40),
    color_hex: hex,
    fabric_class: fabric,
    pattern: str(input.pattern, 40) || "solid",
    formality,
    season,
    notes: str(input.notes, 200),
  };
}

function slug(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 28) || "piece";
}

export function newGarmentId(name: string) {
  return `g_${slug(name)}_${randomBytes(2).toString("hex")}`;
}

export async function listGarments(opts: { includeArchived?: boolean } = {}): Promise<Garment[]> {
  const d = await db();
  const rows = await d.query(
    `SELECT ${COLS} FROM garments ${opts.includeArchived ? "" : "WHERE NOT archived"} ORDER BY category, name`,
  );
  return rows.map(rowToGarment);
}

export async function createGarment(
  draft: Partial<GarmentDraft>,
  photo?: { data: Buffer; type: string } | null,
  fit?: { cut: FitCut; a: Buffer; b: Buffer } | null,
): Promise<Garment> {
  const g = cleanDraft(draft);
  const d = await db();
  const id = newGarmentId(g.name);
  const rows = await d.query(
    `INSERT INTO garments (id, name, category, color_name, color_hex, fabric_class, pattern, formality, season, notes, photo, photo_type, fit_cut, fit_a, fit_b)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING ${COLS}`,
    [id, g.name, g.category, g.color_name, g.color_hex, g.fabric_class, g.pattern, g.formality, g.season, g.notes,
      photo?.data ?? null, photo?.type ?? null, fit?.cut ?? null, fit?.a ?? null, fit?.b ?? null],
  );
  return rowToGarment(rows[0]);
}

export async function updateGarment(id: string, patch: Partial<GarmentDraft> & { in_laundry?: boolean }) {
  const d = await db();
  const current = (await d.query(`SELECT ${COLS} FROM garments WHERE id = $1`, [id]))[0];
  if (!current) return null;
  const merged = cleanDraft({ ...rowToGarment(current), ...patch });
  const laundry = typeof patch.in_laundry === "boolean" ? patch.in_laundry : Boolean(current.in_laundry);
  const rows = await d.query(
    `UPDATE garments SET name=$2, category=$3, color_name=$4, color_hex=$5, fabric_class=$6, pattern=$7,
       formality=$8, season=$9, notes=$10, in_laundry=$11, updated_at=now()
     WHERE id=$1 RETURNING ${COLS}`,
    [id, merged.name, merged.category, merged.color_name, merged.color_hex, merged.fabric_class, merged.pattern,
      merged.formality, merged.season, merged.notes, laundry],
  );
  return rowToGarment(rows[0]);
}

export async function archiveGarment(id: string) {
  const d = await db();
  await d.query(`UPDATE garments SET archived = TRUE, updated_at = now() WHERE id = $1`, [id]);
}

export async function getPhoto(id: string, part?: "a" | "b") {
  const d = await db();
  if (part) {
    const f = (await d.query(`SELECT ${part === "a" ? "fit_a" : "fit_b"} AS data FROM garments WHERE id = $1`, [id]))[0];
    const cloth = toBuffer(f?.data);
    return cloth ? { data: cloth, type: "image/jpeg" } : null;
  }
  const r = (await d.query(`SELECT photo, photo_type FROM garments WHERE id = $1`, [id]))[0];
  const data = toBuffer(r?.photo);
  return data ? { data, type: String(r.photo_type || "image/jpeg") } : null;
}

// ---------- outfits ----------

function rowToOutfit(r: Record<string, unknown>): SavedOutfit {
  const parse = <T,>(v: unknown) => (typeof v === "string" ? JSON.parse(v) : v) as T;
  return {
    id: String(r.id),
    occasion: String(r.occasion ?? ""),
    vibe: String(r.vibe ?? ""),
    look: parse<Look>(r.look),
    pick: parse<OutfitPick>(r.pick),
    saved: Boolean(r.saved),
    worn_on: r.worn_on ? new Date(r.worn_on as string).toISOString().slice(0, 10) : null,
    created_at: new Date(r.created_at as string).toISOString(),
  };
}

/** Every ID must exist in the closet and sit in the right slot. A gown needs no bottom. Null if not. */
export async function checkLook(input: unknown): Promise<Look | null> {
  const byId = new Map((await listGarments()).map((g) => [g.id, g]));
  const l = (input ?? {}) as Partial<Look>;
  const ok = (v: unknown, cat: Category, nullable = false) => (nullable && v === null) || (typeof v === "string" && byId.get(v)?.category === cat);
  const alone = l.bottom_id === "" && byId.get(l.top_id ?? "")?.fit?.cut === "gown";
  if (!ok(l.top_id, "top") || !(alone || ok(l.bottom_id, "bottom")) || !ok(l.layer_id, "layer", true) || !ok(l.shoes_id, "shoes", true)) return null;
  return {
    top_id: l.top_id!,
    bottom_id: l.bottom_id!,
    layer_id: l.layer_id!,
    shoes_id: l.shoes_id!,
    accessory_ids: (Array.isArray(l.accessory_ids) ? l.accessory_ids : []).filter((a) => ok(a, "accessory")).slice(0, 3),
  };
}

export async function recordOutfit(o: { occasion: string; vibe: string; pick: OutfitPick }) {
  const d = await db();
  const id = `o_${randomBytes(6).toString("hex")}`;
  const rows = await d.query(
    `INSERT INTO outfits (id, occasion, vibe, look, pick) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
    [id, o.occasion, o.vibe, JSON.stringify(o.pick.look), JSON.stringify(o.pick)],
  );
  return rowToOutfit(rows[0]);
}

export async function updateOutfit(id: string, patch: { saved?: boolean; worn?: boolean; look?: Look }) {
  const d = await db();
  const sets: string[] = [];
  const params: unknown[] = [id];
  if (typeof patch.saved === "boolean") {
    params.push(patch.saved);
    sets.push(`saved = $${params.length}`);
  }
  if (patch.worn) sets.push(`worn_on = (now() AT TIME ZONE 'Asia/Kolkata')::date`);
  if (patch.look) {
    params.push(JSON.stringify(patch.look));
    sets.push(`look = $${params.length}`);
  }
  if (!sets.length) return null;
  const rows = await d.query(`UPDATE outfits SET ${sets.join(", ")} WHERE id = $1 RETURNING *`, params);
  return rows[0] ? rowToOutfit(rows[0]) : null;
}

export async function listSavedOutfits() {
  const d = await db();
  const rows = await d.query(
    `SELECT * FROM outfits WHERE saved OR worn_on IS NOT NULL ORDER BY COALESCE(worn_on::timestamptz, created_at) DESC LIMIT 100`,
  );
  return rows.map(rowToOutfit);
}

/** Looks actually worn in the last N days, so the stylist can avoid repeats. */
export async function recentlyWorn(days = 7) {
  const d = await db();
  const rows = await d.query(
    `SELECT * FROM outfits WHERE worn_on >= (now() AT TIME ZONE 'Asia/Kolkata')::date - $1::int ORDER BY worn_on DESC`,
    [days],
  );
  return rows.map(rowToOutfit);
}
