import "server-only";
import { callTool, MODELS, type ImageInput } from "./claude";
import { cleanDraft } from "./closet";
import { CATEGORIES, FABRICS, SEASONS, type GarmentDraft } from "./types";

const garmentProps = {
  name: { type: "string", description: "Short everyday name, e.g. 'olive linen shirt', 'tan loafers'" },
  category: { type: "string", enum: [...CATEGORIES], description: "kurta/shirt/tee/polo = top; jacket/bandi/hoodie/blazer/nehru = layer" },
  color_name: { type: "string" },
  color_hex: { type: "string", description: "Dominant colour as #RRGGBB" },
  fabric_class: { type: "string", enum: [...FABRICS] },
  pattern: { type: "string", description: "solid, stripe, check, print, textured, embroidered..." },
  formality: { type: "integer", minimum: 1, maximum: 5, description: "1 loungewear, 2 casual, 3 smart casual, 4 business / formal, 5 festive or black tie" },
  season: { type: "string", enum: [...SEASONS], description: "hot = breathable summer wear, cool = winter weight" },
  notes: { type: "string", description: "Fit or detail worth knowing (oversized, slim, mandarin collar). Empty if none." },
};
const required = Object.keys(garmentProps);

const TAGGER_SYSTEM = `You catalogue a person's own clothes for their wardrobe app. Describe only what you can see. Be concise and practical. Indian wardrobe vocabulary is welcome (kurta, bandi, nehru jacket, juttis, kolhapuris).`;

export async function tagPhoto(image: ImageInput, hint: string): Promise<GarmentDraft> {
  const raw = await callTool<Partial<GarmentDraft>>({
    model: MODELS.fast,
    system: [{ type: "text", text: TAGGER_SYSTEM }],
    messages: [
      {
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: image.media_type, data: image.data } },
          { type: "text", text: `Tag the main garment in this photo.${hint ? ` Owner's note: ${hint}` : ""}` },
        ],
      },
    ],
    tool: { name: "tag_garment", description: "Record one garment.", input_schema: { type: "object", properties: garmentProps, required } },
    maxTokens: 500,
  });
  return cleanDraft(raw);
}

/** Mode C: parse a pasted "MY CLOSET" card or any free-text list into garments. */
export async function parseClosetText(textInput: string): Promise<GarmentDraft[]> {
  const raw = await callTool<{ garments: Partial<GarmentDraft>[] }>({
    model: MODELS.fast,
    system: [{ type: "text", text: `${TAGGER_SYSTEM}\nFrom a text list, create one garment per piece the owner lists. Do not add anything they didn't list. Skip non-clothing lines (city, hair, grooming). Infer colour hex from the colour words.` }],
    messages: [{ role: "user", content: textInput.slice(0, 6000) }],
    tool: {
      name: "record_closet",
      description: "Record every garment from the owner's list.",
      input_schema: {
        type: "object",
        properties: { garments: { type: "array", maxItems: 120, items: { type: "object", properties: garmentProps, required } } },
        required: ["garments"],
      },
    },
    maxTokens: 6000,
  });
  return (raw.garments ?? []).map(cleanDraft);
}
