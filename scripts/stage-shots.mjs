// Screenshots of the stage at a phone viewport, plus a texture-leak check.
// Usage: node scripts/stage-shots.mjs [baseUrl] [outDir]
// Needs a running server with the dev closet seeded (scripts/seed-dev-closet.mjs).

import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";

const base = process.argv[2] ?? "http://localhost:3000";
const out = process.argv[3] ?? "shots";
await mkdir(out, { recursive: true });

const browser = await chromium.launch({
  channel: process.env.PW_CHANNEL || undefined,
  executablePath: process.env.CHROME_PATH || undefined,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
page.on("console", (m) => m.type() === "error" && errors.push(`console: ${m.text()}`));

async function waitReady() {
  await page.waitForFunction(() => window.__stage?.ready || window.__stage?.fallback, null, { timeout: 30000 });
  await page.waitForTimeout(900); // enter animations + texture decode
}

const states = [
  ["empty", "/dev/stage?state=empty"],
  ["look", "/dev/stage?state=look"],
  ["look-2", "/dev/stage?state=look&pick=1"],
  ["loading", "/dev/stage?state=loading"],
  ["2d", "/dev/stage?state=look&mode=2d"],
];
for (const [name, path] of states) {
  await page.goto(base + path, { waitUntil: "networkidle" });
  if (name !== "2d") await waitReady();
  else await page.waitForTimeout(800);
  await page.screenshot({ path: `${out}/${name}.png` });
  const st = await page.evaluate(() => ({ ready: window.__stage?.ready, fallback: window.__stage?.fallback }));
  console.log(name, JSON.stringify(st));
}

// Tap test: top, bottom, shoes regions of the mannequin.
await page.goto(base + "/dev/stage?state=look", { waitUntil: "networkidle" });
await waitReady();
const stage = await page.locator("canvas").boundingBox();
const tapAt = async (fy) => page.mouse.click(stage.x + stage.width / 2, stage.y + stage.height * fy);
await tapAt(0.36); // chest
await tapAt(0.62); // thighs
await tapAt(0.93); // feet
await page.waitForTimeout(200);
const taps = await page.evaluate(() => window.__stage?.taps);
console.log("taps", JSON.stringify(taps));

// Leak check: 60 swaps, then textures in GPU memory must settle under the cache cap + furniture.
const before = await page.evaluate(() => window.__stage?.handle()?.textureCount());
for (let i = 0; i < 60; i++) {
  await page.evaluate((n) => window.__stage?.setPick(n), i + 2);
  await page.waitForTimeout(90);
}
await page.waitForTimeout(1200);
const after = await page.evaluate(() => window.__stage?.handle()?.textureCount());
console.log("textures before/after 60 swaps:", before, after);

if (errors.length) console.log("page errors:\n" + errors.join("\n"));
await browser.close();
if (!after || after > 40) {
  console.error("LEAK: too many live textures");
  process.exit(1);
}
