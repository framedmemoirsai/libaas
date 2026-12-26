import { archiveGarment, updateGarment } from "@/lib/closet";
import { errorResponse } from "@/lib/claude";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const garment = await updateGarment(id, await req.json());
    if (!garment) return Response.json({ error: "Not found" }, { status: 404 });
    return Response.json({ garment });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    await archiveGarment(id);
    return Response.json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
}
