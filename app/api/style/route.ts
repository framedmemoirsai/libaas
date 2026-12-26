import { cleanBrief } from "@/lib/brief";
import { listGarments, recentlyWorn, recordOutfit } from "@/lib/closet";
import { errorResponse } from "@/lib/claude";
import { ClosetTooThin } from "@/lib/guard";
import { stylePick, type StyleRequest } from "@/lib/stylist";
import { getWeather } from "@/lib/weather";
import { resolvePersona } from "@/lib/personas";

export const maxDuration = 60;

const s = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const request: StyleRequest = {
      occasion: s(body.occasion, 40),
      vibe: s(body.vibe, 40),
      message: s(body.message, 600),
      history: Array.isArray(body.history) ? body.history.slice(-4) : [],
      currentLook: body.currentLook ?? null,
      brief: cleanBrief(body.brief),
    };
    const [closet, weather, worn] = await Promise.all([listGarments(), getWeather(), recentlyWorn(7)]);
    const persona = resolvePersona(body.stylist);
    const { pick, guarded, fallback, offline = false } = await stylePick(request, persona, closet, weather, worn);
    const outfit = await recordOutfit({ occasion: request.occasion, vibe: request.vibe, pick });
    return Response.json({ pick, outfit_id: outfit.id, weather, fallback, offline, guarded });
  } catch (err) {
    if (err instanceof ClosetTooThin) return Response.json({ error: err.message, needs_closet: true }, { status: 422 });
    return errorResponse(err);
  }
}
