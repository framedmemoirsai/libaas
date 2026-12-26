import { cleanBrief } from "@/lib/brief";
import { cleanDraft, listGarments, recentlyWorn, recordOutfit } from "@/lib/closet";
import { errorResponse } from "@/lib/claude";
import { ClosetTooThin } from "@/lib/guard";
import { stylePick, type StyleRequest } from "@/lib/stylist";
import { getWeather } from "@/lib/weather";
import { resolvePersona } from "@/lib/personas";
import { FIT_CUTS, type Garment } from "@/lib/types";

export const maxDuration = 60;

const s = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

const demo = process.env.NEXT_PUBLIC_DEMO === "1";

/** The frontend-only copy keeps the wardrobe in the browser, so the screen sends it along. */
function sentCloset(input: unknown): Garment[] {
  return (Array.isArray(input) ? input.slice(0, 60) : []).map((g) => ({
    ...cleanDraft(g ?? {}),
    id: s(g?.id, 40),
    in_laundry: !!g?.in_laundry,
    has_photo: !!g?.has_photo,
    updated_at: s(g?.updated_at, 30),
    ...(FIT_CUTS.includes(g?.fit?.cut) ? { fit: { cut: g.fit.cut, a: "", b: "" } } : {}),
  }));
}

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
    const [closet, weather, worn] = await Promise.all([demo ? sentCloset(body.closet) : listGarments(), getWeather(), demo ? [] : recentlyWorn(7)]);
    const persona = resolvePersona(body.stylist);
    const { pick, guarded, fallback, offline = false } = await stylePick(request, persona, closet, weather, worn);
    const outfit_id = demo ? `o_${Date.now().toString(36)}` : (await recordOutfit({ occasion: request.occasion, vibe: request.vibe, pick })).id;
    return Response.json({ pick, outfit_id, weather, fallback, offline, guarded });
  } catch (err) {
    if (err instanceof ClosetTooThin) return Response.json({ error: err.message, needs_closet: true }, { status: 422 });
    return errorResponse(err);
  }
}
