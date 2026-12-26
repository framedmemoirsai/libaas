// Seeds a running dev server with a small closet for stage work: six garments with
// synthetic photos (scripts/fixtures) and six without. Usage:
//   node scripts/seed-dev-closet.mjs [http://localhost:3000]
// Needs APP_PASSCODE unset (local dev), or pass COOKIE="cs_auth=..." in the env.

import { readFile } from "node:fs/promises";
import path from "node:path";

const base = process.argv[2] ?? "http://localhost:3000";
const headers = { "content-type": "application/json", ...(process.env.COOKIE ? { cookie: process.env.COOKIE } : {}) };

const withPhoto = [
  ["olive-linen-shirt", { name: "olive linen shirt", category: "top", color_name: "olive", color_hex: "#6b7a3a", fabric_class: "linen", formality: 3, season: "hot" }],
  ["white-kurta", { name: "white cotton kurta", category: "top", color_name: "white", color_hex: "#f0ece2", fabric_class: "cotton", formality: 4, season: "hot" }],
  ["ecru-chinos", { name: "ecru chinos", category: "bottom", color_name: "ecru", color_hex: "#d6c6a6", fabric_class: "cotton", formality: 3, season: "all" }],
  ["indigo-jeans", { name: "indigo slim jeans", category: "bottom", color_name: "indigo", color_hex: "#344262", fabric_class: "denim", formality: 2, season: "all" }],
  ["navy-bandi", { name: "navy bandi", category: "layer", color_name: "navy", color_hex: "#222c4e", fabric_class: "silk", formality: 4, season: "mild" }],
  ["tan-loafers", { name: "tan suede loafers", category: "shoes", color_name: "tan", color_hex: "#aa7648", fabric_class: "leather", formality: 3, season: "all" }],
];
const plain = [
  { name: "black crew tee", category: "top", color_name: "black", color_hex: "#1d1a17", fabric_class: "cotton", formality: 2, season: "hot" },
  { name: "charcoal wool trousers", category: "bottom", color_name: "charcoal", color_hex: "#3a3a3c", fabric_class: "wool", formality: 4, season: "cool" },
  { name: "camel blazer", category: "layer", color_name: "camel", color_hex: "#b98b4e", fabric_class: "wool", formality: 4, season: "cool" },
  { name: "white leather sneakers", category: "shoes", color_name: "white", color_hex: "#f4f2ee", fabric_class: "leather", formality: 2, season: "all" },
  { name: "steel watch", category: "accessory", color_name: "steel", color_hex: "#9aa0a6", fabric_class: "other", formality: 3, season: "all" },
  { name: "brown leather belt", category: "accessory", color_name: "brown", color_hex: "#6b4a2b", fabric_class: "leather", formality: 3, season: "all" },
];

async function post(garment, photo) {
  const res = await fetch(`${base}/api/closet`, { method: "POST", headers, body: JSON.stringify({ garment, photo }) });
  if (!res.ok) throw new Error(`${garment.name}: ${res.status} ${await res.text()}`);
  return (await res.json()).garment;
}

const existing = await fetch(`${base}/api/closet`, { headers }).then((r) => r.json());
const have = new Set((existing.garments ?? []).map((g) => g.name));
let n = 0;
for (const [file, g] of withPhoto) {
  if (have.has(g.name)) continue;
  const buf = await readFile(path.join("scripts/fixtures", `${file}.jpg`));
  await post({ pattern: "solid", notes: "", ...g }, `data:image/jpeg;base64,${buf.toString("base64")}`);
  n++;
}
for (const g of plain) {
  if (have.has(g.name)) continue;
  await post({ pattern: "solid", notes: "", ...g });
  n++;
}
console.log(`seeded ${n} garments (${have.size} were already there)`);
