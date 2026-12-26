import { createGarment, listGarments } from "@/lib/closet";
import { errorResponse, parseDataUrl } from "@/lib/claude";
import { FIT_CUTS } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return Response.json({ garments: await listGarments() });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    let photo: { data: Buffer; type: string } | null = null;
    if (body.photo) {
      const img = parseDataUrl(body.photo, 1_500_000);
      photo = { data: Buffer.from(img.data, "base64"), type: img.media_type };
    }
    // optional: cloth cut from the photo (JPEG), for the mannequin to wear
    let fit = null;
    if (body.fit && FIT_CUTS.includes(body.fit.cut)) {
      const jpeg = (v: unknown) => Buffer.from(parseDataUrl(v, 1_500_000).data, "base64");
      fit = { cut: body.fit.cut, a: jpeg(body.fit.a), b: jpeg(body.fit.b) };
    }
    const garment = await createGarment(body.garment ?? {}, photo, fit);
    return Response.json({ garment }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
