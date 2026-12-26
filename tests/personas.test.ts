import { test } from "node:test";
import assert from "node:assert/strict";
import { resolvePersona, PERSONAS } from "../lib/personas";
import { stylistPrompt, mirrorPrompt } from "../lib/persona";

test("defaults to Manish for unknown input", () => {
  assert.equal(resolvePersona(undefined).name, "Manish Malhotra");
  assert.equal(resolvePersona({ id: "nope" }).name, "Manish Malhotra");
});

test("custom names are sanitised", () => {
  const p = resolvePersona({ custom: "Rhea <script>Kapoor</script>!!" });
  assert.equal(p.name, "Rhea scriptKapoorscript");
  assert.ok(!/[<>!]/.test(p.name));
});

test("every persona keeps the closet-only rules and honesty lines", () => {
  for (const p of [...PERSONAS, resolvePersona({ custom: "Rhea Kapoor" })]) {
    const s = stylistPrompt(p);
    assert.match(s, /Use ONLY garment IDs listed under AVAILABLE CLOSET/);
    assert.match(s, /played by an AI/);
    assert.match(s, /Never invent personal anecdotes/);
    assert.match(s, new RegExp(p.name));
    assert.match(mirrorPrompt(p), /MIRROR CHECK MODE/);
  }
});
