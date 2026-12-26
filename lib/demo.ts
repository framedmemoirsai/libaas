// The frontend-only copy (a deployment with no database): your clothes ship with the site in
// public/demo, and whatever you change is kept in that browser.
import type { Garment, GarmentDraft, Look, OutfitPick, SavedOutfit } from "./types";

export const DEMO = process.env.NEXT_PUBLIC_DEMO === "1";

type Send = <T>(url: string, init?: RequestInit & { json?: unknown }) => Promise<T>;
type Change = Partial<Garment> & { removed?: boolean };
interface Kept {
  changed: Record<string, Change>;
  added: Garment[];
  outfits: SavedOutfit[];
}

const KEY = "cs_demo";

function read(): Kept {
  const empty: Kept = { changed: {}, added: [], outfits: [] };
  try {
    return { ...empty, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    return empty;
  }
}

function write(kept: Kept) {
  try {
    localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    throw new Error("This browser is out of room. Remove a piece you added, then try again.");
  }
}

let shipped: Promise<Garment[]> | null = null;
function wardrobe() {
  if (!shipped) {
    shipped = fetch("/demo/wardrobe.json").then(async (r) => {
      if (!r.ok) throw new Error("The wardrobe didn't load. Refresh to try again.");
      return (await r.json()).garments as Garment[];
    });
    shipped.catch(() => (shipped = null));
  }
  return shipped;
}

async function closet(kept: Kept): Promise<Garment[]> {
  return [...(await wardrobe()), ...kept.added]
    .map((g): Garment & Change => ({ ...g, ...kept.changed[g.id] }))
    .filter((g) => !g.removed)
    .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
}

const newId = (prefix: string) => `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const now = () => new Date().toISOString();

function keepLook(kept: Kept, id: string, pick: OutfitPick) {
  kept.outfits.unshift({ id, occasion: "", vibe: "", look: pick.look, pick, saved: false, worn_on: null, created_at: now() });
  // trial looks pile up quickly: keep the ones that matter and the last few
  kept.outfits = kept.outfits.filter((o, i) => o.saved || o.worn_on || i < 20);
  write(kept);
}

const ownMix = (look: Look): OutfitPick => ({ mode: "outfit_pick", opening_line: "Your own mix.", look, backup_swap: null, why_it_works: "You put this one together yourself.", finish_tip: "", follow_up_question: null, closet_wish: null });

/** Answers what would need a database. `undefined` means the server can take it as usual. */
export async function demoApi(url: string, method: string, json: unknown, send: Send): Promise<unknown> {
  const path = url.split("?")[0];
  const body = (json ?? {}) as Record<string, unknown>;
  const kept = read();

  if (path === "/api/closet" && method === "GET") return { garments: await closet(kept) };

  if (path === "/api/closet" && method === "POST") {
    const photo = typeof body.photo === "string" ? body.photo : undefined;
    const garment: Garment = { ...(body.garment as GarmentDraft), id: newId("g"), in_laundry: false, has_photo: !!photo, photo, updated_at: now() };
    kept.added.push(garment);
    write(kept);
    return { garment };
  }

  if (path === "/api/closet/tag") throw new Error("Photo tagging is off on this copy.");

  const piece = path.match(/^\/api\/closet\/([^/]+)$/)?.[1];
  if (piece && (method === "PATCH" || method === "DELETE")) {
    kept.changed[piece] = { ...kept.changed[piece], ...(method === "DELETE" ? { removed: true } : body), updated_at: now() };
    write(kept);
    return { ok: true };
  }

  if (path === "/api/outfits" && method === "GET") {
    const outfits = kept.outfits.filter((o) => o.saved || o.worn_on).sort((a, b) => (b.worn_on ?? b.created_at).localeCompare(a.worn_on ?? a.created_at));
    return { outfits };
  }

  if (path === "/api/outfits" && method === "POST") {
    const id = newId("o");
    keepLook(kept, id, ownMix(body.look as Look));
    return { id };
  }

  const outfit = path.match(/^\/api\/outfits\/([^/]+)$/)?.[1];
  if (outfit && method === "PATCH") {
    const o = kept.outfits.find((x) => x.id === outfit);
    if (!o) throw new Error("Not found");
    if (typeof body.saved === "boolean") o.saved = body.saved;
    if (body.worn === true) o.worn_on = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
    if (body.look) o.look = body.look as Look;
    write(kept);
    return { outfit: o };
  }

  if (path === "/api/style" && method === "POST") {
    // the stylist still runs on the server; it is just told what hangs in this browser
    const clothes = (await closet(kept)).map((g) => ({ ...g, photo: undefined }));
    const res = await send<{ pick: OutfitPick; outfit_id: string }>(url, { method, json: { ...body, closet: clothes } });
    keepLook(read(), res.outfit_id, res.pick);
    return res;
  }

  return undefined;
}
