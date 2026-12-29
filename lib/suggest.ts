// Picks an outfit from your own clothes for a stylist's taste and your answers, with no model:
// what the app uses when there is no API key.
import { WEAR, type Brief, type Said, type Where } from "./brief";
import { DOSSIERS } from "./dossiers";
import { firstName, type Persona } from "./personas";
import type { Garment, Look, OutfitPick, Reason, Weather } from "./types";

const DRESSINESS: Record<Where, number> = { Work: 3, "Casual day": 2, Date: 3.5, Party: 4, Wedding: 5, Travel: 2 };

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) || 0);

// words people use for a shade, and what the wardrobe calls it
const ALSO: Record<string, string> = { navy: "blue", red: "maroon", beige: "nude", tan: "nude" };
const SKIP = new Set(["and", "the", "for", "with", "work"]);
/** Pieces people ask for that may not be in the wardrobe at all. */
const MISSING = /\b(sare?e|lehenga|skirt|blazer|suit|trousers|shorts|sneakers|loafers|jacket)\b/;

const stems = (text: string) => new Set((text.toLowerCase().match(/[a-z]{3,}/g) ?? []).filter((w) => !SKIP.has(w)).map((w) => (ALSO[w] ?? w).replace(/s$/, "")));
const about = (g: Garment) => stems(`${g.name} ${g.color_name} ${g.notes} ${g.pattern}`);

/** How much of your description this piece answers: its colour, cut and name, less what you ruled out. */
function fits(g: Garment, said: Said) {
  const own = about(g);
  const count = (words: Set<string>) => [...words].filter((w) => own.has(w)).length;
  return 2.5 * count(stems(said.text)) - 8 * count(stems(said.avoid.join(" ")));
}

function score(g: Garment, personaId: string, brief: Brief, worn: Set<string>, weather: Weather | null) {
  const d = DOSSIERS[personaId];
  const [r, gr, b] = rgb(g.color_hex);
  const light = (0.299 * r + 0.587 * gr + 0.114 * b) / 255;
  const vivid = (Math.max(r, gr, b) - Math.min(r, gr, b)) / (Math.max(r, gr, b) || 1);
  const words = `${g.name} ${g.notes} ${g.pattern}`.toLowerCase();
  const has = (re: RegExp) => (re.test(words) ? 1 : 0);

  let s = -2 * Math.abs(g.formality - (DRESSINESS[brief.where] + (d?.dressy ?? 0) * 0.5));
  if (d) {
    const near = Math.min(...d.palette.map(([, hex]) => Math.hypot(...rgb(hex).map((v, i) => v - [r, gr, b][i]))));
    s += Math.max(0, 2 - near / 90) + (d.fabrics.includes(g.fabric_class) ? 0.8 : 0) + 1.5 * has(d.likes);
  }
  if (brief.mood === "Relaxed") s += (["denim", "cotton", "linen"].includes(g.fabric_class) ? 1 : 0) + 0.6 * has(/wide|straight|loose/);
  if (brief.mood === "Confident") s += 0.9 * has(/shirt|blazer|bootcut|heel/) + (light < 0.45 ? 0.4 : 0);
  if (brief.mood === "Romantic") s += (r > gr * 1.15 && r > b ? 0.9 : 0) + 0.8 * has(/gown|floral|drawstring|ruffle/);
  if (brief.mood === "Bold") s += (vivid > 0.45 ? 1.1 : 0) + 0.6 * has(/ripped|print|bead/);
  if (brief.mood === "Elegant") s += (light < 0.35 ? 0.6 : 0) + 0.9 * has(/gown|silk|bead|kurta/);
  if (brief.time === "Night" || brief.time === "Evening") s += light < 0.45 ? 0.4 : 0;
  else s += light > 0.45 ? 0.4 : 0;
  // the city's weather: cool cloth in the heat, warmth in the cold, short hems in the rain
  if (weather && weather.temp_c >= 28) s += ["cotton", "linen", "khadi"].includes(g.fabric_class) ? 0.8 : ["wool", "knit", "leather"].includes(g.fabric_class) ? -1.2 : 0;
  if (weather && weather.temp_c <= 18) s += ["wool", "knit", "denim"].includes(g.fabric_class) ? 0.8 : g.fabric_class === "linen" ? -0.8 : 0;
  if (weather?.is_raining) s -= has(/gown|wide/);
  // some things simply do not go to some places
  if (has(/ripped/) && (brief.where === "Work" || brief.where === "Wedding" || brief.where === "Date")) s -= 3;
  if (has(/gown/) && !["Wedding", "Party", "Date"].includes(brief.where)) s -= 5;
  return worn.has(g.id) ? s - 1.2 : s;
}

/** How the top's colour sits against what the stylist reaches for. */
export function colourReason(top: Garment, personaId: string, first: string): Reason | null {
  const palette = DOSSIERS[personaId]?.palette;
  if (!palette) return null;
  const [name, away] = palette.map(([name, hex]) => [name, Math.hypot(...rgb(hex).map((v, i) => v - rgb(top.color_hex)[i]))] as const).sort((a, b) => a[1] - b[1])[0];
  const colour = top.color_name || "This colour";
  const text = away < 95 ? `${colour[0].toUpperCase()}${colour.slice(1)} sits right by ${name.toLowerCase()}, one of ${first}’s shades.` : `${colour[0].toUpperCase()}${colour.slice(1)} adds its own note beside ${first}’s usual ${palette[0][0].toLowerCase()}.`;
  return { kind: "colour", title: "colour", text };
}

function weatherReason(weather: Weather): Reason {
  const text = weather.is_raining
    ? "It may rain, so I chose with that in mind."
    : weather.temp_c >= 28
      ? "It’s warm out, so I kept the cloth light for you."
      : weather.temp_c <= 18
        ? "It’s cool today, so this will keep you warmer."
        : "The weather is mild, so you’ll be comfortable all day.";
  return { kind: "weather", title: `${weather.city}, ${weather.temp_c}°`, text };
}

/** Null if there is nothing clean to build an outfit from. */
export function suggest(closet: Garment[], persona: Persona, brief: Brief, worn: Set<string> = new Set(), weather: Weather | null = null, said: Said | null = null): OutfitPick | null {
  const wanted = brief.wear && brief.wear !== "Anything" ? WEAR[brief.wear] : null;
  const best = (category: Garment["category"]) => {
    let pool = closet.filter((g) => g.category === category && !g.in_laundry);
    // what you asked for comes first; asking for jeans also rules out wearing a gown
    const asked = wanted?.category === category ? pool.filter((g) => wanted.match.test(g.name)) : [];
    if (asked.length) pool = asked;
    else if (brief.wear === "Jeans" && category === "top") pool = pool.filter((g) => g.fit?.cut !== "gown");
    return pool
      .map((g) => [score(g, persona.id, brief, worn, weather) + (said ? fits(g, said) : 0), g] as const)
      .sort((a, b) => b[0] - a[0] || b[1].updated_at.localeCompare(a[1].updated_at))[0]?.[1];
  };

  const top = best("top");
  const alone = top?.fit?.cut === "gown";
  const bottom = alone ? undefined : best("bottom");
  if (!top || (!alone && !bottom)) return null;
  const shoes = best("shoes");
  const look: Look = { top_id: top.id, bottom_id: bottom?.id ?? "", layer_id: null, shoes_id: shoes?.id ?? null, accessory_ids: [] };

  const d = DOSSIERS[persona.id];
  const chosen = [top, bottom, shoes].filter((g): g is Garment => !!g);
  const gotIt = !!wanted && chosen.some((g) => wanted.match.test(g.name));
  const absent = said?.text.match(MISSING)?.[0];
  const lacking = absent && !closet.some((g) => !g.in_laundry && about(g).has(absent.replace(/s$/, ""))) ? absent : null;
  const late = brief.time === "Night" || brief.time === "Evening";
  const reasons: Reason[] = d
    ? [
        lacking && ({ kind: "note", title: "not in your wardrobe", text: `No ${lacking} there yet, so this is the closest.` } as Reason),
        gotIt && ({ kind: "note", title: "your pick", text: `You wanted ${brief.wear === "Jeans" ? "jeans" : `a ${brief.wear!.toLowerCase()}`}, so it leads.` } as Reason),
        (!said || said.mood) && ({ kind: "mood", title: `feeling ${brief.mood.toLowerCase()}`, text: d.mood[brief.mood] } as Reason),
        colourReason(top, persona.id, firstName(persona.name)),
        { kind: "time", title: brief.time.toLowerCase(), text: late ? d.night : d.day },
        weather && weatherReason(weather),
      ].filter((r): r is Reason => !!r)
    : [];
  return {
    mode: "outfit_pick",
    opening_line: said && !said.where ? "Here’s what I’d choose for you." : d ? d.where[brief.where] : `A ${brief.mood.toLowerCase()} look for ${brief.where.toLowerCase()}.`,
    look,
    reasons,
    why_it_works: reasons.map((r) => r.text).join(" "),
    backup_swap: null,
    finish_tip: persona.move || "Check the collar sits flat and the hem is even before you step out.",
    follow_up_question: null,
    closet_wish: null,
  };
}
