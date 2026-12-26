import { checkLook, listSavedOutfits, recordOutfit } from "@/lib/closet";
import { errorResponse } from "@/lib/claude";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return Response.json({ outfits: await listSavedOutfits() });
  } catch (err) {
    return errorResponse(err);
  }
}

/** Stores a look you mixed yourself on the dial, so it can be saved or worn. */
export async function POST(req: Request) {
  try {
    const look = await checkLook((await req.json()).look);
    if (!look) return Response.json({ error: "That look has a piece that isn't in your closet" }, { status: 400 });
    const outfit = await recordOutfit({
      occasion: "",
      vibe: "",
      pick: { mode: "outfit_pick", opening_line: "Your own mix.", look, backup_swap: null, why_it_works: "You put this one together yourself.", finish_tip: "", follow_up_question: null, closet_wish: null },
    });
    return Response.json({ id: outfit.id }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
