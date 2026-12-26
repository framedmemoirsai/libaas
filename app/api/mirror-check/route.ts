import { listGarments } from "@/lib/closet";
import { errorResponse, parseDataUrl } from "@/lib/claude";
import { mirrorCheck } from "@/lib/stylist";
import { resolvePersona } from "@/lib/personas";

export const maxDuration = 60;

/** The selfie is analysed and discarded. It is never written to the database or to disk. */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const image = parseDataUrl(body.image);
    const closet = await listGarments();
    const result = await mirrorCheck(image, resolvePersona(body.stylist), closet, typeof body.note === "string" ? body.note.slice(0, 300) : "");
    return Response.json({ result });
  } catch (err) {
    return errorResponse(err);
  }
}
