import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanReasons, wornAlone, fallbackPick, outfitToolSchema, validateMirror, validatePick, ClosetTooThin } from "../lib/guard";
import type { Garment } from "../lib/types";

const g = (id: string, category: Garment["category"], extra: Partial<Garment> = {}): Garment => ({
  id, name: id.replace(/^g_/, "").replace(/_/g, " "), category, color_name: "", color_hex: "#FFFFFF", fabric_class: "cotton",
  pattern: "solid", formality: 3, season: "all", notes: "", in_laundry: false, has_photo: false, updated_at: "", ...extra,
});

const closet: Garment[] = [
  g("g_white_shirt", "top", { formality: 4 }),
  g("g_black_tee", "top", { formality: 2 }),
  g("g_olive_linen", "top", { in_laundry: true }),
  g("g_beige_chinos", "bottom", { formality: 3 }),
  g("g_black_trousers", "bottom", { formality: 4 }),
  g("g_cream_bandi", "layer"),
  g("g_tan_loafers", "shoes", { formality: 4 }),
  g("g_white_sneakers", "shoes", { formality: 2 }),
  g("g_silver_watch", "accessory"),
];

const good = {
  opening_line: "Fab!",
  look: { top_id: "g_white_shirt", bottom_id: "g_beige_chinos", layer_id: null, shoes_id: "g_tan_loafers", accessory_ids: ["g_silver_watch"] },
  why_it_works: "Tonal.",
  backup_swap: { slot: "top", garment_id: "g_black_tee" },
  finish_tip: "Full tuck.",
  follow_up_question: null,
  closet_wish: null,
};

test("accepts a valid pick", () => {
  const r = validatePick(good, closet);
  assert.equal(r.ok, true);
  if (r.ok) assert.deepEqual(r.pick.look.accessory_ids, ["g_silver_watch"]);
});

test("rejects an invented garment", () => {
  const r = validatePick({ ...good, look: { ...good.look, top_id: "g_red_silk_kurta" } }, closet);
  assert.equal(r.ok, false);
});

test("rejects a laundry item", () => {
  const r = validatePick({ ...good, look: { ...good.look, top_id: "g_olive_linen" } }, closet);
  assert.equal(r.ok, false);
});

test("rejects a garment in the wrong slot", () => {
  const r = validatePick({ ...good, look: { ...good.look, top_id: "g_beige_chinos" } }, closet);
  assert.equal(r.ok, false);
  if (!r.ok) assert.match(r.errors[0], /bottom, not a top/);
});

test("requires shoes when shoes exist", () => {
  const r = validatePick({ ...good, look: { ...good.look, shoes_id: null } }, closet);
  assert.equal(r.ok, false);
});

test("allows no shoes when none are clean", () => {
  const noShoes = closet.map((x) => (x.category === "shoes" ? { ...x, in_laundry: true } : x));
  const r = validatePick({ ...good, look: { ...good.look, shoes_id: null } }, noShoes);
  assert.equal(r.ok, true);
});

test("drops invented accessories and bad backups instead of failing", () => {
  const r = validatePick({ ...good, look: { ...good.look, accessory_ids: ["g_gold_chain", "g_silver_watch"] }, backup_swap: { slot: "top", garment_id: "g_white_shirt" } }, closet);
  assert.equal(r.ok, true);
  if (r.ok) {
    assert.deepEqual(r.pick.look.accessory_ids, ["g_silver_watch"]);
    assert.equal(r.pick.backup_swap, null); // same as current top
  }
});

test("schema enums contain only clean ids", () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const s = outfitToolSchema(closet) as any;
  const tops = s.properties.look.properties.top_id.enum;
  assert.deepEqual(tops.sort(), ["g_black_tee", "g_white_shirt"]);
  assert.ok(!JSON.stringify(s).includes("g_olive_linen"));
});

test("thin closet throws a friendly error", () => {
  assert.throws(() => outfitToolSchema([g("g_a", "top")]), ClosetTooThin);
});

test("fallback matches formality and never invents", () => {
  const p = fallbackPick(closet, 4);
  assert.equal(p.look.top_id, "g_white_shirt");
  assert.equal(p.look.bottom_id, "g_black_trousers");
  assert.equal(p.look.shoes_id, "g_tan_loafers");
});

test("mirror check strips unknown swap ids", () => {
  const m = validateMirror({ verdict_line: "Sharp", what_works: ["Collar"], adjustments: [{ tip: "Try the bandi", swap_garment_id: "g_cream_bandi" }, { tip: "Gold chain", swap_garment_id: "g_gold_chain" }] }, closet);
  assert.equal(m.adjustments[0].swap_garment_id, "g_cream_bandi");
  assert.equal(m.adjustments[1].swap_garment_id, null);
});

test("reasons are tidied, and a gown is worn alone", () => {
  assert.deepEqual(cleanReasons([{ kind: "colour", title: "Deep Blue", text: "It carries the night." }, { kind: "vibes", text: "Fine." }, { title: "empty" }]), [
    { kind: "colour", title: "deep blue", text: "It carries the night." },
    { kind: "note", title: "", text: "Fine." },
  ]);
  assert.deepEqual(cleanReasons("nope"), []);
});

test("advice about a gown never talks about jeans under it", () => {
  const gown = { id: "g", fit: { cut: "gown" } } as unknown as Garment;
  const out = wornAlone(
    { mode: "outfit_pick", opening_line: "Shine.", look: { top_id: "g", bottom_id: "b", layer_id: null, shoes_id: null, accessory_ids: [] }, backup_swap: null, why_it_works: "Deep blue.", finish_tip: "Tuck the hem into the bootcut jeans.", follow_up_question: null, closet_wish: null, reasons: [{ kind: "note", title: "hero", text: "Gown over jeans." }, { kind: "colour", title: "deep blue", text: "It carries the night." }] },
    [gown],
  );
  assert.equal(out.look.bottom_id, "");
  assert.deepEqual(out.reasons?.map((r) => r.title), ["deep blue"]);
  assert.doesNotMatch(out.finish_tip, /jeans/);
});
