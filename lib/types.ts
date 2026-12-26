// Shared between server and client. No server imports here.

export const CATEGORIES = ["top", "bottom", "layer", "shoes", "accessory"] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABEL: Record<Category, string> = {
  top: "Tops",
  bottom: "Bottoms",
  layer: "Layers",
  shoes: "Shoes",
  accessory: "Accessories",
};

export const FABRICS = ["cotton", "linen", "silk", "khadi", "denim", "wool", "leather", "knit", "synthetic", "other"] as const;
export type Fabric = (typeof FABRICS)[number];

export const SEASONS = ["hot", "mild", "cool", "all"] as const;
export type Season = (typeof SEASONS)[number];

export const SLOTS = ["top", "bottom", "layer", "shoes"] as const;
export type Slot = (typeof SLOTS)[number];

export const FIT_CUTS = ["gown", "kurti", "kurta", "shirt", "wide-jeans", "bootcut-jeans", "straight-jeans"] as const;
export type FitCut = (typeof FIT_CUTS)[number];

export interface Garment {
  id: string;
  name: string;
  category: Category;
  color_name: string;
  color_hex: string;
  fabric_class: Fabric;
  pattern: string;
  formality: number; // 1 = loungewear, 5 = black tie / festive
  season: Season;
  notes: string;
  in_laundry: boolean;
  has_photo: boolean;
  /** A ready picture address, when the photo isn't served by the database. */
  photo?: string;
  updated_at: string;
  /** Cloth cut from the garment's photo and the shape it is worn as. `a`/`b` are image
   *  URLs: body and sleeve, or left and right leg for jeans. A long kurta's body image
   *  holds the front on its left half and the back on its right. */
  fit?: { cut: FitCut; a: string; b: string };
}

export type GarmentDraft = Omit<Garment, "id" | "in_laundry" | "has_photo" | "updated_at">;

export interface Look {
  top_id: string;
  bottom_id: string;
  layer_id: string | null;
  shoes_id: string | null;
  accessory_ids: string[];
}

export interface Reason {
  kind: "mood" | "colour" | "time" | "weather" | "note";
  title: string;
  text: string;
}

/** The structured JSON contract from the blueprint, extended with accessories + optional extras. */
export interface OutfitPick {
  mode: "outfit_pick";
  opening_line: string;
  look: Look;
  backup_swap: { slot: Slot; garment_id: string } | null;
  why_it_works: string;
  finish_tip: string;
  follow_up_question: string | null;
  closet_wish: string | null;
  /** The why, one short line at a time, when the app can tell them apart. */
  reasons?: Reason[];
  /** Which designer or stylist persona made this pick. */
  stylist?: string;
}

export interface MirrorCheck {
  mode: "mirror_check";
  verdict_line: string;
  what_works: string[];
  adjustments: { tip: string; swap_garment_id: string | null }[];
  stylist?: string;
}

export interface Weather {
  city: string;
  temp_c: number;
  humidity: number;
  precip_mm: number;
  is_raining: boolean;
  summary: string;
}

export interface SavedOutfit {
  id: string;
  occasion: string;
  vibe: string;
  look: Look;
  pick: OutfitPick;
  saved: boolean;
  worn_on: string | null;
  created_at: string;
}

export const OCCASIONS = ["Client pitch", "Studio day", "Shoot / vlog", "Dinner", "Casual", "Festive night"] as const;
export const VIBES = ["Sharp", "Relaxed", "Bold", "Effortless"] as const;
