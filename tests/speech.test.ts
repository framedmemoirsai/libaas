import { test } from "node:test";
import assert from "node:assert/strict";
import { pickVoice, sentences } from "../lib/speech";

const v = (name: string, lang: string) => ({ name, lang });

test("the richest voice wins, then the smoother ones, never a novelty", () => {
  const plain = [v("Albert", "en-US"), v("Rishi", "en-IN"), v("Samantha", "en-US")];
  assert.equal(pickVoice(plain)!.name, "Samantha");
  assert.equal(pickVoice([...plain, v("Rishi (Enhanced)", "en-IN")])!.name, "Rishi (Enhanced)");
  assert.equal(pickVoice([v("Thomas", "fr-FR")]), undefined);
});

test("text is split into sentences and symbols are spoken", () => {
  assert.deepEqual(sentences(["Mild out. It is 22° today.", null, "Ivory — and gold."]), ["Mild out.", "It is 22 degrees today.", "Ivory, and gold."]);
});
