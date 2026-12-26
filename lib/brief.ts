// The quick questions a stylist asks before dressing you. Shared by the screen and the server.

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

export const briefText = (b: Brief, day: string) => `${b.wear && b.wear !== "Anything" ? `${b.wear}, please. ` : ""}${b.where} this ${b.time.toLowerCase()} (${day}). Mood: ${b.mood.toLowerCase()}.`;
