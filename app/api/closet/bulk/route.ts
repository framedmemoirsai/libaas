import { createGarment } from "@/lib/closet";
import { ApiError, errorResponse } from "@/lib/claude";

/** Save confirmed drafts from the import preview. */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const list = Array.isArray(body.garments) ? body.garments.slice(0, 150) : [];
    if (!list.length) throw new ApiError(400, "Nothing to save");
    const garments = [];
    for (const g of list) garments.push(await createGarment(g));
    return Response.json({ garments }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
