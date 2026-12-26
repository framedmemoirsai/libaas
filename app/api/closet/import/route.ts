import { ApiError, errorResponse } from "@/lib/claude";
import { parseClosetText } from "@/lib/tagging";

export const maxDuration = 60;

/** Pasted closet list in, garment drafts out (preview only). */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const text = typeof body.text === "string" ? body.text.trim() : "";
    if (text.length < 3) throw new ApiError(400, "Paste your closet list first");
    return Response.json({ drafts: await parseClosetText(text) });
  } catch (err) {
    return errorResponse(err);
  }
}
