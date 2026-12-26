// Writes the clothes on this Mac into public/demo, for the frontend-only deployment.
// Run `npm run dev` first, then: npx tsx scripts/export-demo.ts
import { mkdir, writeFile } from "node:fs/promises";

const BASE = process.env.BASE_URL || "http://localhost:3000";
const OUT = "public/demo";

async function picture(url: string, name: string) {
  const res = await fetch(BASE + url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const ext = (res.headers.get("content-type") ?? "image/jpeg").split("/")[1].replace("jpeg", "jpg");
  await writeFile(`${OUT}/${name}.${ext}`, Buffer.from(await res.arrayBuffer()));
  return `/demo/${name}.${ext}`;
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const { garments } = await (await fetch(`${BASE}/api/closet`)).json();
  for (const g of garments) {
    if (g.has_photo) g.photo = await picture(`/api/closet/${g.id}/photo?v=${encodeURIComponent(g.updated_at)}`, g.id);
    if (g.fit) {
      g.fit.a = await picture(g.fit.a, `${g.id}-a`);
      g.fit.b = await picture(g.fit.b, `${g.id}-b`);
    }
    g.in_laundry = false;
  }
  await writeFile(`${OUT}/wardrobe.json`, `${JSON.stringify({ garments }, null, 1)}\n`);
  console.log(`${garments.length} pieces written to ${OUT}`);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
