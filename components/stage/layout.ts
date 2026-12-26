// Body landmarks of the procedural mannequin and where each garment layer sits on it.
// Pure functions, unit-tested. Units are metres, y up, origin at the floor.

import type { Garment, Look, Slot } from "@/lib/types";
import { aspectOf, shapeFor, type Shape } from "@/lib/stage/silhouettes";

export type StageSlot = Slot | "accessory";

export const BODY = {
  height: 1.8,
  headTop: 1.8,
  chin: 1.61,
  neckBase: 1.5,
  shoulderY: 1.46,
  shoulderHalf: 0.22,
  chestY: 1.32,
  chestHalf: 0.175,
  waistY: 1.08,
  waistHalf: 0.145,
  hipY: 0.94,
  hipHalf: 0.175,
  crotchY: 0.84,
  kneeY: 0.48,
  ankleY: 0.08,
  footLength: 0.26,
  /** Torso is elliptical: depth = width × this. */
  depth: 0.62,
} as const;

export interface Placement {
  slot: StageSlot;
  garment: Garment | null;
  shape: Shape;
  /** Centre of the layer. */
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  /** How much the plane wraps around the body (0 flat, 0.3 strongly curved). */
  curve: number;
  renderOrder: number;
  /** Index among accessories, 0 for the body slots. */
  index: number;
}

const ORDER: Record<StageSlot, number> = { bottom: 1, top: 2, layer: 3, shoes: 4, accessory: 5 };

/** Width and top edge of each body slot, with the layer's height following the shape's aspect. */
function slotBox(slot: Slot): { w: number; topY: number; z: number; curve: number } {
  switch (slot) {
    case "layer":
      return { w: BODY.shoulderHalf * 2 * 1.26, topY: BODY.neckBase + 0.03, z: 0.17, curve: 0.22 };
    case "top":
      return { w: BODY.shoulderHalf * 2 * 1.18, topY: BODY.neckBase + 0.02, z: 0.15, curve: 0.25 };
    case "bottom":
      return { w: BODY.hipHalf * 2 * 1.3, topY: BODY.waistY + 0.03, z: 0.13, curve: 0.18 };
    case "shoes":
      return { w: 0.44, topY: 0.2, z: 0.24, curve: 0 };
  }
}

export const ACCESSORY_RAIL = { x: 0.66, topY: 1.52, step: 0.27, size: 0.22, z: 0.1, max: 3 } as const;

export interface LayoutOptions {
  /** Height / width of a garment's cutout, when one exists. */
  aspect?: (g: Garment) => number | undefined;
}

export function placeSlot(slot: Slot, garment: Garment | null, opts: LayoutOptions = {}): Placement {
  const shape = garment ? shapeFor(garment) : ({ top: "shirt", bottom: "trousers", layer: "jacket", shoes: "shoes" } as const)[slot];
  const aspect = (garment && opts.aspect?.(garment)) || aspectOf(shape);
  const box = slotBox(slot);
  const h = box.w * aspect;
  return {
    slot,
    garment,
    shape,
    x: 0,
    y: box.topY - h / 2,
    z: box.z,
    w: box.w,
    h,
    curve: box.curve,
    renderOrder: ORDER[slot],
    index: 0,
  };
}

export function placeAccessory(garment: Garment | null, index: number): Placement {
  const s = ACCESSORY_RAIL.size;
  return {
    slot: "accessory",
    garment,
    shape: "accessory",
    x: ACCESSORY_RAIL.x,
    y: ACCESSORY_RAIL.topY - s / 2 - index * ACCESSORY_RAIL.step,
    z: ACCESSORY_RAIL.z,
    w: s,
    h: s,
    curve: 0,
    renderOrder: ORDER.accessory + index,
    index,
  };
}

/** Every layer to draw for a look. Empty slots come back with `garment: null` (drawn as ghosts). */
export function placements(look: Look | null, byId: Map<string, Garment>, opts: LayoutOptions = {}): Placement[] {
  const g = (id: string | null | undefined) => (id ? byId.get(id) ?? null : null);
  const out: Placement[] = [
    placeSlot("bottom", g(look?.bottom_id), opts),
    placeSlot("top", g(look?.top_id), opts),
    placeSlot("layer", g(look?.layer_id), opts),
    placeSlot("shoes", g(look?.shoes_id), opts),
  ];
  const acc = (look?.accessory_ids ?? []).map(g).filter(Boolean) as Garment[];
  acc.slice(0, ACCESSORY_RAIL.max).forEach((a, i) => out.push(placeAccessory(a, i)));
  if (acc.length < ACCESSORY_RAIL.max) out.push(placeAccessory(null, acc.length));
  return out;
}

/** Which slot a tap on the bare body means, by height. */
export function slotAtHeight(y: number): Slot {
  if (y < 0.22) return "shoes";
  if (y < BODY.waistY + 0.03) return "bottom";
  return "top";
}
