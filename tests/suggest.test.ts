import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanBrief, MOODS, readBrief, TIMES, WHERE } from "../lib/brief";
import { DOSSIERS } from "../lib/dossiers";
import { PERSONAS } from "../lib/personas";
import { suggest } from "../lib/suggest";
import type { Garment } from "../lib/types";

const g = (id: string, name: string, category: Garment["category"], color_hex: string, formality: number, extra: Partial<Garment> = {}): Garment => ({
  id, name, category, color_name: "", color_hex, fabric_class: "cotton", pattern: "solid", formality,
  season: "all", notes: "", in_laundry: false, has_photo: false, updated_at: "2026-01-01", ...extra,
});
const closet = [
  g("gown", "blue embellished gown", "top", "#12395a", 5, { fit: { cut: "gown", a: "", b: "" } }),
  g("shirt", "brown shirt", "top", "#5c342c", 3),
  g("kurta", "maroon kurta", "top", "#632c32", 3),
  g("jeans", "blue jeans", "bottom", "#26476a", 2),
  g("ripped", "ripped wide jeans", "bottom", "#62707a", 2),
  g("heels", "nude heels", "shoes", "#ac8171", 3),
];

test("every built-in stylist has a full set of notes", () => {
  for (const p of PERSONAS) {
    const d = DOSSIERS[p.id];
    assert.ok(d, p.id);
    for (const w of WHERE) assert.ok(d.where[w], `${p.id} ${w}`);
    for (const m of MOODS) assert.ok(d.mood[m], `${p.id} ${m}`);
  }
});

test("a gown goes to a wedding, alone, and stays home on a work day", () => {
  for (const p of PERSONAS) {
    const wedding = suggest(closet, p, { where: "Wedding", mood: "Elegant", time: "Night" })!;
    assert.equal(wedding.look.top_id, "gown", p.id);
    assert.equal(wedding.look.bottom_id, "", p.id);
    const work = suggest(closet, p, { where: "Work", mood: "Confident", time: "Morning" })!;
    assert.notEqual(work.look.top_id, "gown", p.id);
    assert.equal(work.look.bottom_id, "jeans", p.id);
  }
});

test("what you ask to wear is what you get", () => {
  const ask = (wear: "Kurti" | "Shirt" | "Gown" | "Jeans") => suggest(closet, PERSONAS[0], { where: "Wedding", mood: "Elegant", time: "Night", wear })!;
  assert.equal(ask("Kurti").look.top_id, "kurta");
  assert.equal(ask("Shirt").look.top_id, "shirt");
  assert.equal(ask("Gown").look.top_id, "gown");
  assert.notEqual(ask("Jeans").look.top_id, "gown");
  assert.ok(["jeans", "ripped"].includes(ask("Jeans").look.bottom_id));
});

test("only listed answers make a brief, and laundry is never picked", () => {
  assert.equal(cleanBrief({ where: "Moon", mood: "Bold", time: "Night" }), null);
  assert.ok(cleanBrief({ where: WHERE[0], mood: MOODS[0], time: TIMES[0] }));
  const dirty = closet.map((x) => (x.id === "gown" ? { ...x, in_laundry: true } : x));
  assert.notEqual(suggest(dirty, PERSONAS[0], { where: "Wedding", mood: "Elegant", time: "Night" })!.look.top_id, "gown");
});

test("your own words shape the look", () => {
  const coloured = closet.map((x) => ({ ...x, color_name: x.name.split(" ")[0] }));
  const ask = (words: string) => {
    const said = readBrief(words, "Afternoon");
    return suggest(coloured, PERSONAS[0], said.brief, new Set(), null, said)!;
  };
  assert.equal(ask("a maroon kurta with blue jeans").look.top_id, "kurta");
  assert.equal(ask("a maroon kurta with blue jeans").look.bottom_id, "jeans");
  assert.equal(ask("something brown for the office").look.top_id, "shirt");
  assert.equal(ask("ripped jeans and a shirt").look.bottom_id, "ripped");
  assert.equal(ask("a wedding tonight").look.top_id, "gown");
  assert.notEqual(ask("a wedding tonight, but no gown").look.top_id, "gown");
  assert.match(ask("I want to wear a saree").why_it_works, /No saree/);
});

test("a description is read for place, mood, time and piece", () => {
  const said = readBrief("Something comfy for office this evening, a shirt", "Morning");
  assert.deepEqual(said.brief, { where: "Work", mood: "Relaxed", time: "Evening", wear: "Shirt" });
  assert.equal(readBrief("dress me nicely", "Night").brief.wear, "Anything");
});
