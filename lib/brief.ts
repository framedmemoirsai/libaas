// What the stylist needs to know before dressing you: read from your own description.

export const WHERE = ["Work", "Casual day", "Date", "Party", "Wedding", "Travel"] as const;
export const MOODS = ["Relaxed", "Confident", "Romantic", "Bold", "Elegant"] as const;
export const TIMES = ["Morning", "Afternoon", "Evening", "Night"] as const;

/** What you feel like wearing, and how each choice is recognised in the wardrobe. */
export const WEAR = {
  Kurti: { category: "top", match: /kurta|kurti/i },
  Shirt: { category: "top", match: /shirt/i },
  Gown: { category: "top", match: /gown/i },
  Jeans: { category: "bottom", match: /jeans|denim/i },
} as const;
export type Wear = keyof typeof WEAR | "Anything";

export type Where = (typeof WHERE)[number];
export type Mood = (typeof MOODS)[number];
export type Time = (typeof TIMES)[number];
export interface Brief {
  where: Where;
  mood: Mood;
  time: Time;
  wear?: Wear;
}

export const timeAt = (hour: number): Time => (hour < 5 ? "Night" : hour < 12 ? "Morning" : hour < 17 ? "Afternoon" : hour < 21 ? "Evening" : "Night");

/** Only the listed answers get through; anything else means there is no brief. */
export function cleanBrief(input: unknown): Brief | null {
  const b = (input ?? {}) as Record<string, unknown>;
  const where = WHERE.find((x) => x === b.where), mood = MOODS.find((x) => x === b.mood), time = TIMES.find((x) => x === b.time);
  const wear = typeof b.wear === "string" && (b.wear === "Anything" || Object.hasOwn(WEAR, b.wear)) ? (b.wear as Wear) : undefined;
  return where && mood && time ? { where, mood, time, ...(wear ? { wear } : {}) } : null;
}

/** Your description, read for where you're going, how you want to feel and what you asked for. */
export interface Said {
  brief: Brief;
  text: string;
  /** Words you ruled out: "no jeans", "not black". */
  avoid: string[];
  /** Whether you actually said these, or they were assumed. */
  where: boolean;
  mood: boolean;
}

const PLACES: [Where, RegExp][] = [
  ["Wedding", /\b(wedding|shaadi|sangeet|reception|mehendi|festive|puja|pujo|diwali|eid)/],
  ["Work", /\b(work|office|meeting|client|interview|presentation)\b/],
  ["Date", /\b(date|dinner)\b/],
  ["Party", /\b(party|club|birthday|cocktail)/],
  ["Travel", /\b(travel|flight|trip|airport|journey)/],
  ["Casual day", /\b(casual|brunch|college|market|errands?|coffee|home)\b/],
];
const FEELINGS: [Mood, RegExp][] = [
  ["Relaxed", /\b(relax|comfy|comfort|easy|chill|cosy|cozy|breezy|simple)/],
  ["Confident", /\b(confident|sharp|smart|power|polished)/],
  ["Romantic", /\b(romantic|soft|pretty|dreamy|feminine)/],
  ["Bold", /\b(bold|loud|edgy|stand out|statement|fun\b)/],
  ["Elegant", /\b(elegant|classy|graceful|royal|dressy|formal|festive)/],
];
const PIECES: [keyof typeof WEAR, RegExp][] = [
  ["Kurti", /\bkurt[ai]s?\b/],
  ["Shirt", /\bshirts?\b/],
  ["Gown", /\bgowns?\b|\b(a|the|my) dress\b/],
  ["Jeans", /\b(jeans|denim)\b/],
];
const USUAL: Record<Where, Mood> = { Work: "Confident", "Casual day": "Relaxed", Date: "Romantic", Party: "Bold", Wedding: "Elegant", Travel: "Relaxed" };

export function readBrief(input: string, now: Time): Said {
  const avoid: string[] = [];
  const text = input.toLowerCase().replace(/\b(?:no|not|without|don['’]?t want)\s+(?:(?:a|an|the|any|my)\s+)?([a-z]+)/g, (_, word) => (avoid.push(word), " "));
  const where = PLACES.find(([, re]) => re.test(text))?.[0];
  const mood = FEELINGS.find(([, re]) => re.test(text))?.[0];
  const time: Time = /\b(tonight|night)\b/.test(text) ? "Night" : /\bevening\b/.test(text) ? "Evening" : /\bafternoon\b/.test(text) ? "Afternoon" : /\bmorning\b/.test(text) ? "Morning" : now;
  // the piece named first leads the look
  const wear = PIECES.map(([name, re]) => [name, text.search(re)] as const).filter(([, at]) => at >= 0).sort((a, b) => a[1] - b[1])[0]?.[0] ?? "Anything";
  const place = where ?? "Casual day";
  return { brief: { where: place, mood: mood ?? USUAL[place], time, wear }, text, avoid, where: !!where, mood: !!mood };
}
