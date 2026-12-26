import { getPhoto } from "@/lib/closet";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const part = new URL(req.url).searchParams.get("part");
  const photo = await getPhoto(id, part === "a" || part === "b" ? part : undefined);
  if (!photo) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(photo.data), {
    headers: {
      "content-type": photo.type,
      // URLs carry ?v=updated_at, so a long private cache is safe
      "cache-control": "private, max-age=31536000, immutable",
    },
  });
}
