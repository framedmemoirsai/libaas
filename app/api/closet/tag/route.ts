import { errorResponse, parseDataUrl } from "@/lib/claude";
import { tagPhoto } from "@/lib/tagging";

export const maxDuration = 30;

/** Photo in, suggested tags out. Nothing is saved until the user confirms. */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const draft = await tagPhoto(parseDataUrl(body.image, 1_500_000), typeof body.hint === "string" ? body.hint.slice(0, 200) : "");
    return Response.json({ draft });
  } catch (err) {
    return errorResponse(err);
  }
}
