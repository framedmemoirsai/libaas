// Garment silhouettes: pure data, no DOM. Each shape is an SVG path in a 100-wide box.
// They dress the mannequin before a real cutout exists: a photo is masked into the
// shape, a photo-less garment becomes the shape in its fabric colour.

import type { Garment, Slot } from "../types";

export type Shape = "tee" | "shirt" | "kurta" | "jacket" | "bandi" | "trousers" | "shorts" | "shoes" | "accessory";

export interface Silhouette {
  /** SVG path data, x in 0..100 */
  d: string;
  /** Height of the box the path is drawn in (width is always 100). */
  h: number;
}

export const SILHOUETTES: Record<Shape, Silhouette> = {
  tee: { h: 110, d: "M38 4 Q50 16 62 4 L84 10 L100 34 L86 42 L80 36 L80 106 L20 106 L20 36 L14 42 L0 34 L16 10 Z" },
  shirt: { h: 125, d: "M38 2 L44 10 L50 16 L56 10 L62 2 L80 8 L96 18 L100 86 L86 90 L82 44 L82 122 L18 122 L18 44 L14 90 L0 86 L4 18 L20 8 Z" },
  kurta: { h: 160, d: "M40 0 L40 6 L50 10 L60 6 L60 0 L82 8 L98 18 L100 80 L86 84 L83 44 L83 158 L17 158 L17 44 L14 84 L0 80 L2 18 L18 8 Z" },
  jacket: { h: 130, d: "M36 0 L50 20 L64 0 L84 8 L100 20 L100 90 L86 94 L82 46 L84 128 L52 128 L50 24 L48 128 L16 128 L18 46 L14 94 L0 90 L0 20 L16 8 Z" },
  bandi: { h: 115, d: "M40 0 L40 6 L50 10 L60 6 L60 0 L78 6 Q70 18 82 30 L84 112 L16 112 L18 30 Q30 18 22 6 Z" },
  trousers: { h: 225, d: "M14 0 L86 0 L88 223 L56 223 L50 80 L44 223 L12 223 Z" },
  shorts: { h: 90, d: "M14 0 L86 0 L90 88 L54 88 L50 50 L46 88 L10 88 Z" },
  shoes: { h: 42, d: "M15 0 L35 0 Q37 16 45 24 Q52 34 45 41 Q25 44 5 41 Q0 34 5 24 Q13 16 15 0 Z M65 0 L85 0 Q87 16 95 24 Q100 34 95 41 Q75 44 55 41 Q48 34 55 24 Q63 16 65 0 Z" },
  // accessories hang beside the mannequin as Christmas baubles in their own colour
  accessory: { h: 100, d: "M43 0 L57 0 L57 10 L63 10 L63 21 C81 27 92 42 92 60 C92 82 73 100 50 100 C27 100 8 82 8 60 C8 42 19 27 37 21 L37 10 L43 10 Z" },
};

const has = (s: string, ...words: string[]) => words.some((w) => s.includes(w));

/** Which silhouette stands in for a garment, from its category and name. */
export function shapeFor(g: Pick<Garment, "category" | "name" | "notes">): Shape {
  const s = `${g.name} ${g.notes}`.toLowerCase();
  switch (g.category) {
    case "top":
      if (has(s, "kurta", "kurti", "pathani", "sherwani", "tunic")) return "kurta";
      if (has(s, "tee", "t-shirt", "tshirt", "polo", "vest", "henley", "jersey")) return "tee";
      return "shirt";
    case "layer":
      if (has(s, "bandi", "nehru", "waistcoat", "gilet", "sleeveless")) return "bandi";
      return "jacket";
    case "bottom":
      if (has(s, "short")) return "shorts";
      return "trousers";
    case "shoes":
      return "shoes";
    default:
      return "accessory";
  }
}

/** Height over width of a shape, used to size the layer on the body. */
export function aspectOf(shape: Shape) {
  return SILHOUETTES[shape].h / 100;
}

export const SHAPE_FOR_EMPTY_SLOT: Record<Slot, Shape> = { top: "shirt", bottom: "trousers", layer: "jacket", shoes: "shoes" };
