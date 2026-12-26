/**
 * The ID guard. Claude is only *offered* garment IDs from the closet (as JSON-schema enums),
 * but we never trust that alone: every ID is re-checked against the live closet before the
 * app shows anything. Pure functions, no server imports, so they're unit-testable.
 */
import { WEAR, type Brief } from "./brief";
import { SLOTS, type Category, type Garment, type Look, type MirrorCheck, type OutfitPick, type Reason, type Slot } from "./types";

export function available(closet: Garment[]) {
  return closet.filter((g) => !g.in_laundry);
}

function idsFor(closet: Garment[], cat: Category) {
  return available(closet)
    .filter((g) => g.category === cat)
    .map((g) => g.id);
}

function enumOrNull(ids: string[]) {
  return ids.length ? { anyOf: [{ type: "string", enum: ids }, { type: "null" }] } : { type: "null" };
}

export class ClosetTooThin extends Error {}

/** JSON schema for present_outfit, with every garment field locked to IDs the user owns and has clean. */
export function outfitToolSchema(closet: Garment[]) {
  const tops = idsFor(closet, "top");
  const bottoms = idsFor(closet, "bottom");
  const layers = idsFor(closet, "layer");
  const shoes = idsFor(closet, "shoes");
  const acc = idsFor(closet, "accessory");
  const all = available(closet).map((g) => g.id);

  if (!tops.length || !bottoms.length) {
    throw new ClosetTooThin("Add at least one clean top and one clean bottom so I can style you.");
  }

  return {
    type: "object",
    properties: {
      opening_line: { type: "string" },
      look: {
        type: "object",
        properties: {
          top_id: { type: "string", enum: tops },
          bottom_id: { type: "string", enum: bottoms },
          layer_id: enumOrNull(layers),
          shoes_id: shoes.length ? { type: "string", enum: shoes } : { type: "null" },
          accessory_ids: acc.length ? { type: "array", items: { type: "string", enum: acc }, maxItems: 3 } : { type: "array", maxItems: 0 },
        },
        required: ["top_id", "bottom_id", "layer_id", "shoes_id", "accessory_ids"],
      },
      why_it_works: { type: "string" },
      backup_swap: {
        anyOf: [
          {
            type: "object",
            properties: { slot: { type: "string", enum: [...SLOTS] }, garment_id: { type: "string", enum: all } },
            required: ["slot", "garment_id"],
          },
          { type: "null" },
        ],
      },
      finish_tip: { type: "string" },
      follow_up_question: { anyOf: [{ type: "string" }, { type: "null" }] },
      closet_wish: { anyOf: [{ type: "string" }, { type: "null" }] },
    },
    required: ["opening_line", "look", "why_it_works", "backup_swap", "finish_tip", "follow_up_question", "closet_wish"],
  };
}

const text = (v: unknown, max = 400) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const textOrNull = (v: unknown, max = 300) => text(v, max) || null;

export type GuardResult = { ok: true; pick: OutfitPick; warnings: string[] } | { ok: false; errors: string[] };

/** Validate a raw tool answer against the closet. Core slots must be valid; optional extras are dropped if not. */
export function validatePick(raw: unknown, closet: Garment[]): GuardResult {
  const byId = new Map(available(closet).map((g) => [g.id, g]));
  const errors: string[] = [];
  const warnings: string[] = [];
  const r = (raw ?? {}) as Record<string, unknown>;
  const look = (r.look ?? {}) as Record<string, unknown>;

  const need = (field: string, cat: Category, value: unknown, optional = false): string | null => {
    if (value === null || value === undefined || value === "") {
      if (!optional) errors.push(`${field} is required`);
      return null;
    }
    const g = typeof value === "string" ? byId.get(value) : undefined;
    if (!g) {
      errors.push(`${field} "${String(value)}" is not an available garment`);
      return null;
    }
    if (g.category !== cat) {
      errors.push(`${field} "${g.id}" is a ${g.category}, not a ${cat}`);
      return null;
    }
    return g.id;
  };

  const top_id = need("top_id", "top", look.top_id);
  const gown = !!top_id && byId.get(top_id)?.fit?.cut === "gown";
  const bottom_id = gown ? "" : need("bottom_id", "bottom", look.bottom_id);
  const layer_id = need("layer_id", "layer", look.layer_id, true);
  const hasShoes = available(closet).some((g) => g.category === "shoes");
  const shoes_id = need("shoes_id", "shoes", look.shoes_id, !hasShoes);

  const accessory_ids: string[] = [];
  for (const a of Array.isArray(look.accessory_ids) ? look.accessory_ids : []) {
    const g = typeof a === "string" ? byId.get(a) : undefined;
    if (g && g.category === "accessory" && !accessory_ids.includes(g.id)) accessory_ids.push(g.id);
    else warnings.push(`dropped accessory ${String(a)}`);
  }

  if (errors.length) return { ok: false, errors };

  const finalLook: Look = { top_id: top_id!, bottom_id: bottom_id!, layer_id, shoes_id, accessory_ids: accessory_ids.slice(0, 3) };

  let backup_swap: OutfitPick["backup_swap"] = null;
  const b = r.backup_swap as Record<string, unknown> | null | undefined;
  if (b && SLOTS.includes(b.slot as Slot)) {
    const g = typeof b.garment_id === "string" ? byId.get(b.garment_id) : undefined;
    const slot = b.slot as Slot;
    const current = finalLook[`${slot}_id` as const];
    if (g && g.category === slot && g.id !== current) backup_swap = { slot, garment_id: g.id };
    else warnings.push("dropped invalid backup swap");
  }

  const opening = text(r.opening_line, 200);
  const why = text(r.why_it_works);
  const finish = text(r.finish_tip, 240);
  if (!opening || !why || !finish) return { ok: false, errors: ["opening_line, why_it_works and finish_tip must be filled"] };

  return {
    ok: true,
    warnings,
    pick: {
      mode: "outfit_pick",
      opening_line: opening,
      look: finalLook,
      backup_swap,
      why_it_works: why,
      finish_tip: finish,
      follow_up_question: textOrNull(r.follow_up_question, 200),
      closet_wish: textOrNull(r.closet_wish, 160),
    },
  };
}

const KINDS: Reason["kind"][] = ["mood", "colour", "time", "weather", "note"];

/** The model's "why this" lines, trimmed to what the card can show. */
export function cleanReasons(input: unknown): Reason[] {
  return (Array.isArray(input) ? input : [])
    .map((r) => {
      const o = (r ?? {}) as Record<string, unknown>;
      return { kind: KINDS.find((k) => k === o.kind) ?? "note", title: text(o.title, 30).toLowerCase(), text: text(o.text, 120) };
    })
    .filter((r) => r.text)
    .slice(0, 3);
}

const UNDER = /\b(jeans|denim|trousers?|pants|bottoms?)\b/i;

/** A gown is a whole outfit: nothing goes under it, and no advice may talk as if something did. */
export function wornAlone(pick: OutfitPick, closet: Garment[]): OutfitPick {
  if (closet.find((g) => g.id === pick.look.top_id)?.fit?.cut !== "gown") return pick;
  return {
    ...pick,
    look: { ...pick.look, bottom_id: "" },
    backup_swap: pick.backup_swap?.slot === "bottom" ? null : pick.backup_swap,
    ...(pick.reasons ? { reasons: pick.reasons.filter((r) => !UNDER.test(`${r.title} ${r.text}`)) } : {}),
    opening_line: UNDER.test(pick.opening_line) ? "Let the gown do all the talking." : pick.opening_line,
    why_it_works: UNDER.test(pick.why_it_works) ? "The gown is a whole outfit on its own." : pick.why_it_works,
    finish_tip: UNDER.test(pick.finish_tip) ? "Keep the jewellery to one piece and let the gown move." : pick.finish_tip,
  };
}

/** Says what was asked for if the look leaves it out, though the wardrobe has one. */
export function ignoredWish(look: Look, brief: Brief | null | undefined, closet: Garment[]): string | null {
  if (!brief?.wear || brief.wear === "Anything") return null;
  const wish = WEAR[brief.wear];
  const fits = (g: Garment) => g.category === wish.category && wish.match.test(g.name);
  if (!available(closet).some(fits)) return null;
  const worn = closet.find((g) => g.id === look[`${wish.category}_id`]);
  const gown = closet.find((g) => g.id === look.top_id)?.fit?.cut === "gown";
  return worn && fits(worn) && !(brief.wear === "Jeans" && gown) ? null : `they asked to wear ${brief.wear.toLowerCase()}, so include one`;
}

/**
 * Last-resort pick if Claude fails twice: a plain, safe look from what's clean,
 * matched to the occasion's formality. Never invents anything.
 */
export function fallbackPick(closet: Garment[], targetFormality = 3): OutfitPick {
  const pool = available(closet);
  const best = (cat: Category) =>
    pool
      .filter((g) => g.category === cat)
      .sort((a, b) => Math.abs(a.formality - targetFormality) - Math.abs(b.formality - targetFormality))[0];
  const top = best("top");
  const bottom = best("bottom");
  if (!top || !bottom) throw new ClosetTooThin("Add at least one clean top and one clean bottom so I can style you.");
  const shoes = best("shoes");
  return {
    mode: "outfit_pick",
    opening_line: "Quick safe pick while the stylist catches its breath.",
    look: { top_id: top.id, bottom_id: bottom.id, layer_id: null, shoes_id: shoes?.id ?? null, accessory_ids: [] },
    backup_swap: null,
    why_it_works: `${top.name} with ${bottom.name} sits closest to the formality you asked for.`,
    finish_tip: "Check the collar sits flat and the hem is even before you step out.",
    follow_up_question: null,
    closet_wish: null,
  };
}

export function mirrorToolSchema(closet: Garment[]) {
  const all = available(closet).map((g) => g.id);
  return {
    type: "object",
    properties: {
      verdict_line: { type: "string" },
      what_works: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 3 },
      adjustments: {
        type: "array",
        maxItems: 2,
        items: {
          type: "object",
          properties: {
            tip: { type: "string" },
            swap_garment_id: all.length ? { anyOf: [{ type: "string", enum: all }, { type: "null" }] } : { type: "null" },
          },
          required: ["tip", "swap_garment_id"],
        },
      },
    },
    required: ["verdict_line", "what_works", "adjustments"],
  };
}

export function validateMirror(raw: unknown, closet: Garment[]): MirrorCheck {
  const ids = new Set(available(closet).map((g) => g.id));
  const r = (raw ?? {}) as Record<string, unknown>;
  const works = (Array.isArray(r.what_works) ? r.what_works : []).map((w) => text(w, 160)).filter(Boolean).slice(0, 3);
  const adjustments = (Array.isArray(r.adjustments) ? r.adjustments : [])
    .map((a) => {
      const o = (a ?? {}) as Record<string, unknown>;
      const id = typeof o.swap_garment_id === "string" && ids.has(o.swap_garment_id) ? o.swap_garment_id : null;
      return { tip: text(o.tip, 200), swap_garment_id: id };
    })
    .filter((a) => a.tip)
    .slice(0, 2);
  return {
    mode: "mirror_check",
    verdict_line: text(r.verdict_line, 160) || "Looking good. Here's the read.",
    what_works: works,
    adjustments,
  };
}
