import { checkLook, updateOutfit } from "@/lib/closet";
import { errorResponse } from "@/lib/claude";
import type { Look } from "@/lib/types";

/** Save a look, log it as worn today, or store the user's manual swaps. */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = await req.json();
    // Manual swaps still pass the guard.
    let look: Look | undefined;
    if (body.look) {
      const checked = await checkLook(body.look);
      if (!checked) return Response.json({ error: "That look has a piece that isn't in your closet" }, { status: 400 });
      look = checked;
    }
    const outfit = await updateOutfit(id, { saved: body.saved, worn: body.worn === true, look });
    if (!outfit) return Response.json({ error: "Not found" }, { status: 404 });
    return Response.json({ outfit });
  } catch (err) {
    return errorResponse(err);
  }
}
