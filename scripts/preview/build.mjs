// Builds a single self-contained HTML preview of the app (scripts/preview/out/index.html):
// the real components, compiled styles, inlined fonts and a sample wardrobe.
import { build } from "esbuild";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "../..");
const fixtures = {};
for (const f of await readdir(path.join(root, "scripts/fixtures"))) {
  if (!f.endsWith(".jpg")) continue;
  const buf = await readFile(path.join(root, "scripts/fixtures", f));
  fixtures[f.replace(/\.jpg$/, "")] = `data:image/jpeg;base64,${buf.toString("base64")}`;
}

/** Outside Next: lazy() for next/dynamic, and sample photos instead of the photo route. */
const shims = {
  name: "preview-shims",
  setup(b) {
    b.onResolve({ filter: /^next\/dynamic$/ }, () => ({ path: "dynamic", namespace: "shim" }));
    b.onLoad({ filter: /.*/, namespace: "shim" }, () => ({
      loader: "js",
      resolveDir: root,
      contents: `import { createElement, lazy, Suspense } from "react";
        export default (load) => { const C = lazy(() => load().then((c) => ({ default: c }))); return (p) => createElement(Suspense, { fallback: null }, createElement(C, p)); };`,
    }));
    b.onLoad({ filter: /lib[\\/]client\.ts$/ }, async (args) => {
      const src = await readFile(args.path, "utf8");
      const out = src.replace(/return `\/api\/closet\/\$\{g\.id\}\/photo[^`]*`;/, "return window.__photo(g.id);");
      if (out === src) throw new Error("photoUrl changed: update the preview shim");
      return { contents: out, loader: "ts" };
    });
  },
};

const result = await build({
  entryPoints: [path.join(root, "scripts/preview/entry.tsx")],
  bundle: true,
  minify: true,
  format: "iife",
  target: ["es2020"],
  jsx: "automatic",
  write: false,
  alias: { "@": root },
  plugins: [shims],
  define: { __FIXTURES__: JSON.stringify(fixtures), "process.env.NODE_ENV": '"production"' },
  logLevel: "error",
});
const js = result.outputFiles[0].text;

const cssPath = path.join(root, "app/globals.css");
const source = (await readFile(cssPath, "utf8")).replace(/@import "@fontsource[^;]+;\n/g, "");
const styles = (await postcss([tailwind({ base: root, optimize: { minify: true } })]).process(source, { from: cssPath })).css;

const face = async (family, file, weight, style = "normal") => {
  const buf = await readFile(path.join(root, "node_modules/@fontsource-variable", file));
  return `@font-face{font-family:"${family}";font-weight:${weight};font-style:${style};font-display:swap;src:url(data:font/woff2;base64,${buf.toString("base64")}) format("woff2")}`;
};
const fonts =
  (await face("Bodoni Moda Variable", "bodoni-moda/files/bodoni-moda-latin-opsz-normal.woff2", "400 900")) +
  (await face("Bodoni Moda Variable", "bodoni-moda/files/bodoni-moda-latin-opsz-italic.woff2", "400 900", "italic"));

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
<title>Libaas preview</title>
<meta name="claude:search" content="Phone-first outfit assistant preview in soft studio grey: a 3D figure on a turntable wears an outfit from a sample wardrobe, with floating garment bubbles, zoom buttons, a carousel of looks and a More looks like this button. Manish Malhotra stylist persona, Wardrobe and Saved. Also called the closet stylist or AI stylist." />
<style>${fonts}${styles}</style>
</head>
<body>
<div id="root"></div>
<script>${js.replace(/<\/script/gi, "<\\/script")}</script>
</body>
</html>`;

await mkdir(path.join(root, "scripts/preview/out"), { recursive: true });
await writeFile(path.join(root, "scripts/preview/out/index.html"), html);
console.log(`preview: ${(html.length / 1024).toFixed(0)} kB`);
