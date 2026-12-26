// Original artwork for each stylist card: cloth and garment motifs, no faces and no brand marks.

const n = (v: number) => Math.round(v * 10) / 10;
const many = (count: number, f: (i: number) => string) => Array.from({ length: count }, (_, i) => f(i)).join("");
const ring = (count: number, cx: number, cy: number, f: (i: number) => string) =>
  many(count, (i) => `<g transform="translate(${cx} ${cy}) rotate(${n((i * 360) / count)})">${f(i)}</g>`);
const svg = (from: string, to: string, body: string, defs = "") =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="800" height="800"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>${defs}</defs><rect width="400" height="400" fill="url(#bg)"/>${body}</svg>`;

/** Zardozi-style sequin burst */
function manish() {
  const cx = 262, cy = 140;
  const petals = ring(16, cx, cy, (i) => `<path d="M0-44C13-66 13-92 0-112C-13-92-13-66 0-44Z" fill="${i % 2 ? "#f4cf7a" : "none"}" stroke="#f4cf7a" stroke-width="2"/><circle cy="-126" r="${i % 2 ? 3.5 : 6}" fill="#ffe9b8"/>`);
  const sequins = [156, 178, 204, 236].map((r, k) => ring(30 + k * 8, cx, cy, (i) => `<circle cy="-${r}" r="${(i + k) % 3 ? 2.2 : 4}" fill="#fff0c9" opacity="${n(0.85 - k * 0.17)}"/>`)).join("");
  const heart = ring(8, cx, cy, () => `<path d="M0-8C9-18 9-30 0-40C-9-30-9-18 0-8Z" fill="#ffe9b8"/>`) + `<circle cx="${cx}" cy="${cy}" r="9" fill="#ff8fb1"/>`;
  return svg("#c92a68", "#4a0a26", sequins + petals + heart);
}

/** Woven brocade with paisleys */
function sabyasachi() {
  const paisley = `<path d="M0 34C-26 34-34 4-18-16C-6-32 14-34 22-48C28-30 36-8 26 12C20 26 12 34 0 34Z" fill="none" stroke="#e6b866" stroke-width="2.4"/><path d="M0 22C-14 22-20 4-10-8C-2-18 10-18 14-26C18-12 20 0 14 10C10 18 6 22 0 22Z" fill="#e6b866" opacity=".55"/><circle cy="6" r="5" fill="#f7dca4"/>${many(9, (i) => `<circle cx="${n(Math.cos((i / 9) * 6.28) * 41)}" cy="${n(Math.sin((i / 9) * 6.28) * 46)}" r="2.2" fill="#e6b866"/>`)}`;
  const body = many(20, (i) => {
    const c = i % 4, r = Math.floor(i / 4);
    return `<g transform="translate(${c * 118 + (r % 2 ? 58 : 0)} ${r * 104 - 6}) rotate(${r % 2 ? -24 : 24})">${paisley}</g>`;
  });
  return svg("#8a2330", "#2b070d", body);
}

/** A falling drape, pleat by pleat */
function tarun() {
  const folds = many(15, (i) => {
    const x = 70 + i * 26;
    return `<path d="M${x} -20C${x - 30} 90 ${x + 60} 170 ${x - 20 - i * 9} 420L${x + 6 - i * 9} 420C${x + 84} 180 ${x - 4} 90 ${x + 24} -20Z" fill="url(#silk)" opacity="${i % 2 ? 0.9 : 0.55}"/>`;
  });
  const beads = many(34, (i) => `<circle cx="${n(48 + i * 10.6)}" cy="${n(96 + Math.sin((i / 33) * 3.14) * 76)}" r="${i % 3 ? 2.4 : 4}" fill="#fff6e0"/>`);
  return svg("#a58548", "#3f3018", folds + beads, `<linearGradient id="silk" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6d5427"/><stop offset=".5" stop-color="#f3dfae"/><stop offset="1" stop-color="#8a6d3b"/></linearGradient>`);
}

/** Lotus pond */
function anita() {
  const petal = (len: number, w: number, fill: string) => `<path d="M0 0C${w}-${len * 0.35} ${w * 0.7}-${len * 0.8} 0-${len}C-${w * 0.7}-${len * 0.8}-${w}-${len * 0.35} 0 0Z" fill="${fill}" stroke="#fff" stroke-opacity=".7" stroke-width="1.5"/>`;
  const lotus = (x: number, y: number, s: number) =>
    `<g transform="translate(${x} ${y}) scale(${s})">${[-78, 78, -52, 52].map((a) => `<g transform="rotate(${a})">${petal(96, 30, "#ef8fa9")}</g>`).join("")}${[-27, 27].map((a) => `<g transform="rotate(${a})">${petal(112, 32, "#f6b3c4")}</g>`).join("")}${petal(120, 34, "#fbd6df")}</g>`;
  const pad = (x: number, y: number, r: number) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.36}" fill="#1d5a40"/>${many(7, (i) => `<path d="M${x} ${y}L${n(x + Math.cos(i * 0.9) * r)} ${n(y + Math.sin(i * 0.9) * r * 0.36)}" stroke="#4b9a74" stroke-width="1.5"/>`)}`;
  const ripples = many(9, (i) => `<path d="M-10 ${214 + i * 22}q25-9 50 0t50 0t50 0t50 0t50 0t50 0t50 0t50 0t50 0" fill="none" stroke="#bfe8d4" stroke-opacity=".22" stroke-width="2"/>`);
  return svg("#3f9a74", "#0f3326", ripples + pad(176, 214, 78) + pad(352, 236, 72) + pad(118, 92, 46) + lotus(262, 208, 1.25) + lotus(110, 86, 0.45));
}

/** Big bold block print */
function masaba() {
  const shapes = [
    (c: string) => `<path d="M0 100A100 100 0 0 1 100 0V100Z" fill="${c}"/>`,
    (c: string) => `<circle cx="50" cy="50" r="34" fill="${c}"/><circle cx="50" cy="50" r="12" fill="#1c1210"/>`,
    (c: string) => `${many(4, (i) => `<rect x="${8 + i * 24}" y="6" width="13" height="88" rx="6" fill="${c}"/>`)}`,
    (c: string) => `<path d="M50 4L62 38L96 50L62 62L50 96L38 62L4 50L38 38Z" fill="${c}"/>`,
  ];
  const tiles = ["#e05a1f", "#f7b32b", "#b81d4f", "#f4e6cf"];
  const body = many(16, (i) => {
    const c = i % 4, r = Math.floor(i / 4), k = (i * 3 + r) % 4;
    const bg = tiles[(c + r * 3) % 4], fg = tiles[(c + r * 3 + 2) % 4];
    return `<g transform="translate(${c * 100} ${r * 100})"><rect width="100" height="100" fill="${bg}"/><g transform="rotate(${(i % 3) * 90} 50 50)">${shapes[k](fg)}</g></g>`;
  });
  return svg("#e05a1f", "#8c2f0a", body);
}

/** Magazine cut-outs */
function anaita() {
  const card = (x: number, y: number, w: number, h: number, a: number, fill: string, inner: string) =>
    `<g transform="translate(${x} ${y}) rotate(${a})"><rect x="6" y="9" width="${w}" height="${h}" fill="#000" opacity=".25"/><rect width="${w}" height="${h}" fill="#f6f1e8"/><rect x="8" y="8" width="${w - 16}" height="${h - 26}" fill="${fill}"/>${inner}</g>`;
  const glasses = `<g fill="#17152f" stroke="#17152f" stroke-width="5"><circle cx="46" cy="52" r="23"/><circle cx="104" cy="52" r="23"/><path d="M67 46q8-10 16 0M23 47L8 40M127 47l15-7" fill="none"/></g><path d="M34 44l12-6M92 44l12-6" stroke="#fff" stroke-width="4" stroke-linecap="round"/>`;
  const stripes = many(7, (i) => `<rect x="${8 + i * 18}" y="8" width="9" height="124" fill="#f6f1e8" opacity=".8"/>`);
  const lips = `<path d="M22 56C36 36 50 40 60 48C70 40 84 36 98 56C80 80 40 80 22 56Z" fill="#e8365d"/><path d="M24 56q36 10 72 0" fill="none" stroke="#8d1733" stroke-width="3"/>`;
  return svg("#5550b4", "#1d1b4a", card(66, 14, 144, 158, -9, "#ff7a45", stripes) + card(204, 34, 150, 118, 8, "#f2c14e", glasses) + card(188, 172, 120, 110, -5, "#bfe0ef", lips) + `<path d="M150 4l90 14-6 26-90-14Z" fill="#fff6c9" opacity=".7"/>`);
}

/** Sharp tailoring: lapels and a bow tie */
function tomford() {
  const pin = many(30, (i) => `<path d="M${i * 16 - 40} 0l60 400" stroke="#fff" stroke-opacity=".07" stroke-width="1.5"/>`);
  const shirt = `<path d="M196 0H332L264 250Z" fill="#f2efe8"/><path d="M226 0l38 56 38-56 16 14-30 70-24-28-24 28-30-70Z" fill="#fff"/>`;
  const lapels = `<path d="M110 0H200L264 250L214 420H60L150 130L108 106L140 74Z" fill="#111114" stroke="#6e6e78" stroke-width="2"/><path d="M420 0H328L264 250L314 420H470L378 130L420 106L388 74Z" fill="#111114" stroke="#6e6e78" stroke-width="2"/>`;
  const bow = `<g transform="translate(264 92)" fill="#0b0b0d" stroke="#8a8a94" stroke-width="1.5"><path d="M-8-9C-30-28-56-30-58-18V18C-56 30-30 28-8 9Z"/><path d="M8-9C30-28 56-30 58-18V18C56 30 30 28 8 9Z"/><rect x="-11" y="-12" width="22" height="24" rx="6"/></g>`;
  const studs = many(3, (i) => `<circle cx="264" cy="${138 + i * 30}" r="5" fill="#d8b45a"/>`);
  return svg("#3a3a40", "#0d0d10", pin + shirt + studs + lapels + bow);
}

/** A crisp shirt with a half tuck */
function tanfrance() {
  const dots = many(64, (i) => `<circle cx="${(i % 8) * 54 + (Math.floor(i / 8) % 2) * 27}" cy="${Math.floor(i / 8) * 52 + 12}" r="4" fill="#fff" opacity=".14"/>`);
  const shirt = `<g transform="translate(252 40)"><path d="M-46 0L-104 30L-134 128L-92 142L-74 92L-78 222H78L74 92L92 142L134 128L104 30L46 0Q0 30-46 0Z" fill="#f7f9fc"/><path d="M-46 0L-14 46L0 20L14 46L46 0Q0 30-46 0Z" fill="#fff" stroke="#9db8d6" stroke-width="2.5"/><path d="M0 22V222" stroke="#9db8d6" stroke-width="2.5"/>${many(5, (i) => `<circle cx="0" cy="${62 + i * 34}" r="4.500" fill="#1f6fc4"/>`)}<rect x="24" y="66" width="34" height="36" rx="3" fill="none" stroke="#9db8d6" stroke-width="2.500"/><path d="M-78 222H4L14 204L78 214V246H-78Z" fill="#23304d"/><rect x="-78" y="222" width="86" height="12" fill="#c98a4b"/><rect x="-30" y="219" width="18" height="18" rx="3" fill="none" stroke="#f4d58a" stroke-width="3"/></g>`;
  return svg("#3b92e8", "#0f3d72", dots + shirt);
}

const ART: Record<string, () => string> = { manish, sabyasachi, tarun, anita, masaba, anaita, tomford, tanfrance };

export const stylistSvg = (id: string): string | null => ART[id]?.() ?? null;
export function stylistArt(id: string): string | null {
  const s = stylistSvg(id);
  return s && `data:image/svg+xml,${encodeURIComponent(s)}`;
}
