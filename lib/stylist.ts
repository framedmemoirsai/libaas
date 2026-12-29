import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import { readBrief, timeAt, type Brief } from "./brief";
import { callTool, MODELS, type ImageInput } from "./claude";
import { colourReason, suggest } from "./suggest";
import { callGroq } from "./groq";
import { cleanReasons, fallbackPick, ignoredWish, mirrorToolSchema, outfitToolSchema, validateMirror, validatePick, wornAlone } from "./guard";
import { mirrorPrompt, stylistPrompt } from "./persona";
import { firstName, type Persona } from "./personas";
import type { Garment, Look, MirrorCheck, OutfitPick, Reason, SavedOutfit, Weather } from "./types";
import { kolkataNow } from "./weather";

function garmentLine(g: Garment) {
  return `- ${g.id} | ${g.name} | ${g.color_name || "?"} ${g.color_hex} | ${g.fabric_class} | ${g.pattern} | formality ${g.formality}/5 | ${g.season}${g.notes ? ` | ${g.notes}` : ""}`;
}

export function closetBlock(closet: Garment[]) {
  const clean = closet.filter((g) => !g.in_laundry);
  const dirty = closet.filter((g) => g.in_laundry);
  const sections = (["top", "bottom", "layer", "shoes", "accessory"] as const)
    .map((cat) => {
      const items = clean.filter((g) => g.category === cat);
      return `${cat.toUpperCase()}:\n${items.length ? items.map(garmentLine).join("\n") : "- (none)"}`;
    })
    .join("\n");
  return `AVAILABLE CLOSET (clean; use ONLY these IDs)\n${sections}\n\nIN LAUNDRY (unavailable, never use): ${
    dirty.length ? dirty.map((g) => `${g.id} (${g.name})`).join(", ") : "none"
  }`;
}

function contextBlock(o: { weather: Weather | null; occasion: string; vibe: string; worn: SavedOutfit[]; closet: Garment[] }) {
  const name = (id: string | null) => o.closet.find((g) => g.id === id)?.name ?? id;
  const worn = o.worn
    .map((w) => `${w.worn_on}: ${[w.look.top_id, w.look.bottom_id, w.look.layer_id, w.look.shoes_id].filter(Boolean).map((id) => name(id as string)).join(" + ")}`)
    .join("; ");
  const wx = o.weather
    ? `${o.weather.city} ${o.weather.temp_c}°C, ${o.weather.humidity}% humidity, ${o.weather.summary}${o.weather.is_raining ? " (rain now)" : ""}`
    : "Kolkata (live weather unavailable; assume typical for the season)";
  return [
    `CONTEXT`,
    `- Now: ${kolkataNow()} (Kolkata)`,
    `- Weather: ${wx}`,
    `- Occasion: ${o.occasion || "not given"} | Vibe: ${o.vibe || "not given"}`,
    `- Worn in the last 7 days (avoid repeating these exact combinations): ${worn || "nothing logged"}`,
  ].join("\n");
}

const FORMALITY_HINT: Record<string, number> = {
  "client pitch": 4,
  "studio day": 2,
  "shoot / vlog": 3,
  dinner: 3,
  casual: 2,
  "festive night": 5,
};

export interface StyleRequest {
  occasion: string;
  vibe: string;
  message: string;
  /** Previous turns in this styling session, oldest first. */
  history: { request: string; pick: OutfitPick }[];
  /** Optional: what's currently on the stage, for "tweak this" requests. */
  currentLook?: Look | null;
  /** The answers to the quick questions, when they were asked. */
  brief?: Brief | null;
}

/** Asked of Groq on top of the usual rules: the lines for the "why this" card. */
const WHY_RULES = `# MORE FOR THIS ANSWER
- Be brief. These limits replace the word total above.
- Write the way you would talk to them while helping them dress: warm, whole sentences in plain words. No slogans, no fragments, no lines that are only a list of qualities.
- opening_line: one natural sentence of at most 10 words.
- reasons: exactly 3, telling the user why this look, in your voice. Each has a kind (mood, colour, time, weather or note), a title of 1-2 words and one complete sentence of 9 to 15 words that says what the piece does for them.
- finish_tip: one action only, said as a friendly sentence of at most 14 words.
- When you introduce your pick, say you would choose it for them, as in “Here’s what I’d choose for you.” Never say you would put it on them.
- Call each piece what its name calls it: a kurti is a kurti, never a kurta.
- Stick to the facts given: talk only about pieces in this look, their listed colour and cloth, and the weather in CONTEXT.
- A gown is a whole outfit: if you choose one as the top, set bottom_id to "none" and never mention jeans or any bottom.
- If they asked you something, answer it in opening_line.`;

const REASONS_SCHEMA = {
  type: "array",
  items: {
    type: "object",
    properties: { kind: { type: "string" }, title: { type: "string" }, text: { type: "string" } },
    required: ["title", "text"],
  },
};

/** Lets the answer say "none" under a gown. */
function allowNoBottom<T extends { properties: object }>(schema: T) {
  const properties = schema.properties as ReturnType<typeof outfitToolSchema>["properties"];
  const look = properties.look;
  return { ...schema, properties: { ...properties, look: { ...look, properties: { ...look.properties, bottom_id: { type: "string", enum: [...look.properties.bottom_id.enum, "none"] } } } } };
}

/**
 * Without a key there is no stylist to choose, so take turns through the wardrobe: the newest
 * pieces first, then, each time you ask again, the next one in every slot. A gown is worn alone.
 */
function nextPick(closet: Garment[], current: Look | null | undefined, target: number): OutfitPick {
  const clean = closet.filter((g) => !g.in_laundry).sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  const pool = (["top", "bottom", "shoes"] as const).flatMap((category) => {
    const list = clean.filter((g) => g.category === category);
    const on = list.findIndex((g) => g.id === current?.[`${category}_id`]);
    return list.length ? [list[(on + 1) % list.length]] : [];
  });
  const pick = fallbackPick(pool, target);
  const top = pool.find((g) => g.id === pick.look.top_id);
  if (top?.fit?.cut !== "gown") return pick;
  return { ...pick, look: { ...pick.look, bottom_id: "" }, why_it_works: `The ${top.name} is a whole outfit on its own.` };
}

export async function stylePick(req: StyleRequest, persona: Persona, closet: Garment[], weather: Weather | null, worn: SavedOutfit[]) {
  const schema = outfitToolSchema(closet); // throws ClosetTooThin
  const target = FORMALITY_HINT[req.occasion.toLowerCase()] ?? 3;
  // No key yet: still dress the figure, with the same rule-based pick used when Claude can't answer.
  const lately = new Set(worn.flatMap((o) => [o.look.top_id, o.look.bottom_id, o.look.shoes_id]).filter((id): id is string => !!id));
  const matched = () => {
    if (req.brief) return suggest(closet, persona, req.brief, lately, weather);
    if (!req.message.trim()) return null;
    const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "numeric", hourCycle: "h23" }).format(new Date()));
    const said = readBrief(req.message, timeAt(hour));
    return suggest(closet, persona, said.brief, lately, weather, said);
  };

  // Groq answers when its key is set, otherwise Claude when its key is
  const groq = !!process.env.GROQ_API_KEY;
  if (!groq && !process.env.ANTHROPIC_API_KEY) {
    const answered = matched();
    if (answered) return { pick: { ...answered, stylist: persona.name }, guarded: [], fallback: true, offline: true };
    const pick = nextPick(closet, req.currentLook, target);
    const top = closet.find((g) => g.id === pick.look.top_id);
    const reasons: Reason[] = persona.loves.length
      ? [
          { kind: "note", title: `what ${firstName(persona.name)} reaches for`, text: `${persona.loves.join(", ").toLowerCase().replace(/^./, (c) => c.toUpperCase())}.` },
          ...(top ? [colourReason(top, persona.id, firstName(persona.name))].filter((r): r is Reason => !!r) : []),
        ]
      : [];
    const lean = persona.move ? { opening_line: `In ${firstName(persona.name)}’s spirit: ${persona.loves[0].toLowerCase()}.`, finish_tip: persona.move, reasons } : {};
    return { pick: { ...pick, ...lean, stylist: persona.name }, guarded: [], fallback: true, offline: true };
  }

  const system: Anthropic.TextBlockParam[] = [
    { type: "text", text: stylistPrompt(persona), cache_control: { type: "ephemeral" } },
    { type: "text", text: closetBlock(closet) },
  ];

  const messages: Anthropic.MessageParam[] = [];
  for (const turn of req.history.slice(groq ? -2 : -4)) {
    if (!turn || typeof turn !== "object" || !turn.pick) continue;
    const said = typeof turn.request === "string" && turn.request.trim() ? turn.request.slice(0, 600) : "Style me.";
    messages.push({ role: "user", content: said });
    messages.push({ role: "assistant", content: `Previous pick (JSON): ${JSON.stringify(turn.pick).slice(0, 2000)}` });
  }
  const current = req.currentLook ? `\n- Currently on the stage: ${JSON.stringify(req.currentLook)}` : "";
  messages.push({
    role: "user",
    content: `${contextBlock({ weather, occasion: req.occasion, vibe: req.vibe, worn, closet })}${current}${
      req.brief ? `\n- Their answers: going to ${req.brief.where.toLowerCase()}, this ${req.brief.time.toLowerCase()}, mood ${req.brief.mood.toLowerCase()}${
      req.brief.wear && req.brief.wear !== "Anything" ? `, and they want to wear ${req.brief.wear.toLowerCase()}` : ""
    }. Do not ask these again.` : ""
    }\n\nREQUEST: ${
      req.message || "Style me for this scene."
    }`,
  });

  const tool = {
    name: "present_outfit",
    description: "Present one outfit built only from the user's available closet IDs.",
    input_schema: schema,
  };

  const withReasons = { ...schema, properties: { ...schema.properties, reasons: REASONS_SCHEMA }, required: [...schema.required, "reasons"] };
  let lastErrors: string[] = [];
  for (let attempt = 0; attempt < 2; attempt++) {
    const msgs =
      attempt === 0
        ? messages
        : [
            ...messages,
            { role: "assistant" as const, content: "(previous answer rejected by the closet check)" },
            {
              role: "user" as const,
              content: `Your last answer failed the closet check: ${lastErrors.join("; ")}. Use only IDs from AVAILABLE CLOSET in the right slots and answer again.`,
            },
          ];
    let raw: unknown;
    if (groq) {
      try {
        raw = await callGroq({
          system: `${system.map((b) => b.text).join("\n\n")}\n\n${WHY_RULES}`,
          messages: msgs.map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", content: String(m.content) })),
          tool: { ...tool, input_schema: allowNoBottom(withReasons) },
        });
      } catch (err) {
        console.warn("Groq unavailable", err);
        break; // still dress them, below
      }
    } else {
      raw = await callTool({ model: MODELS.rich, system, messages: msgs, tool });
    }
    const result = validatePick(raw, closet);
    if (!result.ok) {
      lastErrors = result.errors;
    } else {
      const wish = ignoredWish(result.pick.look, req.brief, closet);
      if (!wish) {
        const reasons = cleanReasons((raw as { reasons?: unknown }).reasons);
        const pick = wornAlone({ ...result.pick, ...(reasons.length ? { reasons } : {}) }, closet);
        return { pick: { ...pick, stylist: persona.name }, guarded: result.warnings, fallback: false };
      }
      lastErrors = [wish];
    }
    console.warn("Closet check rejected pick", lastErrors);
  }
  const safe = matched() ?? (req.currentLook ? nextPick(closet, req.currentLook, target) : fallbackPick(closet, target));
  return { pick: { ...wornAlone(safe, closet), stylist: persona.name }, guarded: lastErrors, fallback: true };
}

export async function mirrorCheck(image: ImageInput, persona: Persona, closet: Garment[], note: string): Promise<MirrorCheck> {
  const raw = await callTool({
    model: MODELS.rich,
    system: [
      { type: "text", text: mirrorPrompt(persona), cache_control: { type: "ephemeral" } },
      { type: "text", text: closetBlock(closet) },
    ],
    messages: [
      {
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: image.media_type, data: image.data } },
          { type: "text", text: `Mirror check, please.${note ? ` Context: ${note}` : ""}` },
        ],
      },
    ],
    tool: { name: "mirror_check", description: "Give a quick mirror check of the visible outfit.", input_schema: mirrorToolSchema(closet) },
    maxTokens: 800,
  });
  return { ...validateMirror(raw, closet), stylist: persona.name };
}
