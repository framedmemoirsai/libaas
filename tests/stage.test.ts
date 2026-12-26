import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BODY, ACCESSORY_RAIL, placements, placeSlot, slotAtHeight } from "../components/stage/layout";
import { settingsFor, tierOf } from "../lib/stage/device";
import { SILHOUETTES, aspectOf, shapeFor } from "../lib/stage/silhouettes";
import type { Garment, Look } from "../lib/types";

const g = (id: string, category: Garment["category"], name: string, extra: Partial<Garment> = {}): Garment => ({
  id,
  name,
  category,
  color_name: "olive",
  color_hex: "#6b7a3a",
  fabric_class: "linen",
  pattern: "solid",
  formality: 3,
  season: "all",
  notes: "",
  in_laundry: false,
  has_photo: false,
  updated_at: "2026-12-23T00:00:00Z",
  ...extra,
});

const closet = [
  g("t1", "top", "olive linen shirt"),
  g("t2", "top", "white kurta"),
  g("b1", "bottom", "ecru chinos"),
  g("l1", "layer", "navy bandi"),
  g("s1", "shoes", "tan loafers"),
  g("a1", "accessory", "steel watch"),
  g("a2", "accessory", "brown belt"),
];
const byId = new Map(closet.map((x) => [x.id, x]));

describe("silhouettes", () => {
  it("every shape has a closed path in a 100-wide box", () => {
    for (const [name, s] of Object.entries(SILHOUETTES)) {
      assert.ok(s.d.startsWith("M"), `${name} starts with M`);
      assert.ok(/Z\s*$/.test(s.d), `${name} is closed`);
      const xs = [...s.d.matchAll(/(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)/g)].map((m) => Number(m[1]));
      assert.ok(Math.min(...xs) >= 0 && Math.max(...xs) <= 100, `${name} stays in 0..100`);
      assert.ok(s.h > 0);
    }
  });
  it("picks shapes from category and name", () => {
    assert.equal(shapeFor(closet[0]), "shirt");
    assert.equal(shapeFor(closet[1]), "kurta");
    assert.equal(shapeFor(g("x", "top", "black crew tee")), "tee");
    assert.equal(shapeFor(closet[2]), "trousers");
    assert.equal(shapeFor(g("x", "bottom", "linen shorts")), "shorts");
    assert.equal(shapeFor(closet[3]), "bandi");
    assert.equal(shapeFor(g("x", "layer", "camel blazer")), "jacket");
    assert.equal(shapeFor(closet[4]), "shoes");
    assert.equal(shapeFor(closet[5]), "accessory");
  });
  it("aspect is height over width", () => {
    assert.equal(aspectOf("trousers"), 2.25);
    assert.ok(aspectOf("shoes") < 1);
  });
});

describe("device tiering", () => {
  it("low-end phones get a lower pixel ratio and smaller textures", () => {
    const s = settingsFor({ deviceMemory: 2, hardwareConcurrency: 4, devicePixelRatio: 3 });
    assert.equal(s.tier, "low");
    assert.equal(s.dpr, 1.5);
    assert.equal(s.textureSize, 512);
  });
  it("capable phones are capped at dpr 2 and 1024px textures", () => {
    const s = settingsFor({ deviceMemory: 8, hardwareConcurrency: 8, devicePixelRatio: 3 });
    assert.equal(s.tier, "high");
    assert.equal(s.dpr, 2);
    assert.equal(s.textureSize, 1024);
  });
  it("Safari (no deviceMemory) is treated as capable", () => {
    assert.equal(tierOf({ hardwareConcurrency: 8 }), "high");
  });
  it("reduced motion turns animation off", () => {
    assert.equal(settingsFor({ reducedMotion: true }).motion, false);
  });
});

describe("layout", () => {
  const look: Look = { top_id: "t1", bottom_id: "b1", layer_id: "l1", shoes_id: "s1", accessory_ids: ["a1", "a2"] };

  it("places the four body slots plus accessories and one empty accessory ghost", () => {
    const ps = placements(look, byId);
    const slots = ps.map((p) => p.slot);
    assert.deepEqual(slots.slice(0, 4), ["bottom", "top", "layer", "shoes"]);
    assert.equal(ps.filter((p) => p.slot === "accessory").length, 3); // 2 real + 1 ghost
    assert.equal(ps.filter((p) => p.slot === "accessory" && !p.garment).length, 1);
  });

  it("stacks layers front to back: bottom < top < layer, shoes in front of everything on the body", () => {
    const ps = placements(look, byId);
    const z = Object.fromEntries(ps.map((p) => [p.slot, p.z]));
    assert.ok(z.bottom < z.top && z.top < z.layer, "bottom < top < layer");
    assert.ok(z.shoes > z.layer);
    const order = Object.fromEntries(ps.map((p) => [p.slot, p.renderOrder]));
    assert.ok(order.bottom < order.top && order.top < order.layer);
  });

  it("the top hangs from the neck and covers the waistband", () => {
    const top = placeSlot("top", byId.get("t1")!);
    const bottom = placeSlot("bottom", byId.get("b1")!);
    const topEdge = top.y + top.h / 2;
    const topHem = top.y - top.h / 2;
    assert.ok(Math.abs(topEdge - (BODY.neckBase + 0.02)) < 1e-9);
    assert.ok(topHem < bottom.y + bottom.h / 2, "hem overlaps the waistband");
  });

  it("garments stay on the mannequin: wider than the body, not wildly so", () => {
    for (const p of placements(look, byId).filter((p) => p.slot !== "accessory" && p.slot !== "shoes")) {
      assert.ok(p.w > BODY.shoulderHalf * 2 * 0.9 && p.w < BODY.shoulderHalf * 2 * 1.5, `${p.slot} width ${p.w}`);
    }
  });

  it("uses a cutout's aspect when given", () => {
    const p = placeSlot("top", byId.get("t1")!, { aspect: () => 2 });
    assert.ok(Math.abs(p.h / p.w - 2) < 1e-9);
  });

  it("an empty look is all ghosts", () => {
    const ps = placements(null, byId);
    assert.ok(ps.every((p) => p.garment === null));
    assert.equal(ps.length, 5);
  });

  it("accessories run down a rail on the right and never exceed the max", () => {
    const many: Look = { ...look, accessory_ids: ["a1", "a2", "a1", "a2"] };
    const acc = placements(many, byId).filter((p) => p.slot === "accessory");
    assert.equal(acc.length, ACCESSORY_RAIL.max);
    assert.ok(acc.every((p) => p.x === ACCESSORY_RAIL.x));
    assert.ok(acc[0].y > acc[1].y && acc[1].y > acc[2].y);
  });

  it("a tap on the bare body maps to a slot by height", () => {
    assert.equal(slotAtHeight(1.3), "top");
    assert.equal(slotAtHeight(0.6), "bottom");
    assert.equal(slotAtHeight(0.1), "shoes");
  });
});
