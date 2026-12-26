// A folder drawn as a small wardrobe, wearing whatever stickers and doodles you give it.
import { useId } from "react";
import { inkOn } from "@/lib/client";
import type { FolderData, StickerKind } from "@/lib/folders";

/** One door's carved arch, in the folder's 160 x 140 space; the second is the first moved across. */
const ARCH = "M20 110V56A8 8 0 0 1 24 44A10 10 0 0 1 33 35C40 32 44 29 47 25C50 29 54 32 61 35A10 10 0 0 1 70 44A8 8 0 0 1 74 56V110Z";
/** Where the two doors' arches sit, as percentages, for the looks seen through them. */
const PANES = ["left-[12.5%]", "right-[12.5%]"];

// each drawn in a 24 x 24 box; the white edge makes it read as a sticker
const ART: Record<StickerKind, React.ReactNode> = {
  heart: <path d="M12 21S3 15.5 3 9.2A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 9 2.2C21 15.500 12 21 12 21Z" fill="#ff4d6d" />,
  star: <path d="m12 2.500 2.800 6 6.500.8-4.800 4.500 1.300 6.500-5.800-3.300-5.800 3.300 1.300-6.500L2.700 9.300l6.500-.8Z" fill="#ffc531" />,
  sparkle: <path d="M12 2c1 6 3 8.500 9 10-6 1.500-8 4-9 10-1-6-3-8.500-9-10 6-1.500 8-4 9-10Z" fill="#ffe27a" />,
  flower: (
    <g>
      <g fill="#ff9ecb"><circle cx="12" cy="6.500" r="4.200" /><circle cx="17.200" cy="10.300" r="4.200" /><circle cx="15.200" cy="16.500" r="4.200" /><circle cx="8.800" cy="16.500" r="4.200" /><circle cx="6.800" cy="10.300" r="4.200" /></g>
      <circle cx="12" cy="12" r="3.200" fill="#ffd23f" stroke="none" />
    </g>
  ),
  bow: <path d="M12 10C9 5 3 4 3 8s0 8 4 8c2 0 3.500-1.500 4-2.500L8.500 21l3.500-2 3.500 2-2.500-7.500c.5 1 2 2.500 4 2.500 4 0 4-4 4-8s-6-3-9 2Z" fill="#ff5c8a" />,
  moon: <path d="M20 15.500A9 9 0 0 1 9 3.200a9.500 9.500 0 1 0 11 12.300Z" fill="#ffe9a3" />,
  sun: <path d="m12 1.500 2.200 4 4.400-1.100-.5 4.500 4.400 1.600-3.400 3 2.200 4-4.600.3-.7 4.500L12 19.600l-4 2.700-.7-4.500-4.600-.3 2.200-4-3.400-3 4.400-1.600-.5-4.500 4.400 1.100Z" fill="#ffa02e" />,
  bolt: <path d="M13.500 2 4.500 13.500h6L9.500 22l10-12.500h-6.500Z" fill="#ffd400" />,
  crown: <path d="m3 7 5 4 4-7 4 7 5-4-2 12H5Z" fill="#f7b32b" />,
  gem: <path d="M7 3.500h10l4.500 6L12 21 2.500 9.500Z" fill="#52d6f4" />,
  cloud: <path d="M7 19a5 5 0 0 1-.6-10 6 6 0 0 1 11.500 1.500A4.300 4.300 0 0 1 17 19Z" fill="#cfe8ff" />,
  cherry: (
    <g>
      <path d="M8 15C9 9 13 5 18 3M16 14C16 10 16 6 18 3" fill="none" stroke="#3f7d3a" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="7.500" cy="17" r="4.500" fill="#d3163f" /><circle cx="16.500" cy="16.500" r="4.500" fill="#e8325a" />
    </g>
  ),
  butterfly: <path d="M12 9C10 4 3 2 3 8c0 3 2 4.500 5 4.500-3 .5-4 2.500-3 5 1.500 3.500 6 2 7-2 1 4 5.500 5.500 7 2 1-2.500 0-4.500-3-5 3 0 5-1.500 5-4.500 0-6-7-4-9 1Z" fill="#8fb4ff" />,
  tape: <path d="M1 8.500 3 7l2 1.500L7 7h14l2 2-1.500 2 1.500 2-1.500 2 1.500 2H5l-2-1.500L1 16l1.500-2L1 12l1.500-1.500Z" fill="#f6e3a8" fillOpacity=".92" />,
  pearls: (
    <g fill="#fffaf2">
      {[[2.500, 8], [5.500, 12], [9.500, 14.500], [14.500, 14.500], [18.500, 12], [21.500, 8]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="2.400" stroke="#d9c9b4" strokeWidth=".6" />)}
    </g>
  ),
  disco: (
    <g>
      <circle cx="12" cy="13" r="8.500" fill="#d7dbe8" />
      <path d="M4 10h16M3.600 14h16.800M5 18h14M12 4.500v17M8 5.500C6.500 10 6.500 16 8 20.500M16 5.500c1.500 4.500 1.500 10.500 0 15" fill="none" stroke="#7c84a3" strokeWidth=".8" />
    </g>
  ),
  daisy: (
    <g>
      <g fill="#fffdf6">{[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <ellipse key={a} cx="12" cy="6" rx="2.800" ry="5" transform={`rotate(${a} 12 12)`} />)}</g>
      <circle cx="12" cy="12" r="3.600" fill="#ffc531" stroke="none" />
    </g>
  ),
  smile: (
    <g>
      <circle cx="12" cy="12" r="9.500" fill="#ffd93d" />
      <path d="M8.500 9v1.500M15.500 9v1.500M7.500 14.500q4.500 4 9 0" fill="none" stroke="#5a3d00" strokeWidth="1.600" strokeLinecap="round" />
    </g>
  ),
};
export const STICKERS = Object.keys(ART) as StickerKind[];

export function StickerArt({ kind }: { kind: StickerKind }) {
  return <g stroke="#fff" strokeWidth="2.200" strokeLinejoin="round" style={{ paintOrder: "stroke" }}>{ART[kind]}</g>;
}

/** A folder is a little wardrobe: whitewashed wood washed in its colour, carved doors, brass
 *  handles and a name plate. Saved looks show through the arches. */
export function FolderArt({ folder, count, cards, selected }: { folder: FolderData; count: number; cards: React.ReactNode[]; selected?: string | null }) {
  const id = useId().replace(/:/g, "");
  const { color, pattern, name } = folder;
  const wash = <span aria-hidden className="absolute inset-0 rounded-[inherit] opacity-60 mix-blend-multiply" style={{ background: color }} />;
  const seen = cards.slice(-2).reverse();
  return (
    <span className="relative block aspect-[8/7] w-full drop-shadow-[0_10px_10px_rgba(60,40,25,.24)]">
      {/* cornice, cabinet and feet */}
      <span aria-hidden className="door-wood absolute left-[2%] right-[2%] top-[2%] isolate h-[9%] rounded-[5px] shadow-[inset_0_1px_0_#fff,inset_0_-2px_3px_rgba(60,40,25,.3)]">{wash}</span>
      <span aria-hidden className="door-wood absolute bottom-[6%] left-[5%] right-[5%] top-[11%] isolate rounded-b-[7px] shadow-[inset_0_2px_5px_rgba(60,40,25,.25)]">{wash}</span>
      {["left-[8%]", "right-[8%]"].map((side) => (
        <span key={side} aria-hidden className={`absolute bottom-[1%] h-[5%] w-[9%] rounded-b-[4px] ${side}`} style={{ background: `color-mix(in srgb, ${color} 55%, #6e5638)` }} />
      ))}

      {seen.map((c, i) => (
        <span key={i} aria-hidden className={`absolute top-[21%] block h-[58%] w-[31.5%] overflow-hidden rounded-t-[50%_32%] bg-[#f7f4ef] ${PANES[seen.length === 1 ? 0 : i]}`}>
          {c}
        </span>
      ))}

      {/* the carving, white on the wood */}
      <svg viewBox="0 0 160 140" aria-hidden className="door-carving absolute inset-0 h-full w-full overflow-visible" fill="none" stroke="#fffefb">
        <defs>
          <pattern id={`p${id}`} width="10" height="10" patternUnits="userSpaceOnUse">
            {pattern === "sequins" && <g fill="#fff" stroke="none"><circle cx="2.500" cy="2.500" r="1" /><circle cx="7.500" cy="7.500" r="1" /></g>}
            {pattern === "gingham" && <path d="M0 5H10M5 0V10" strokeWidth=".8" />}
            {pattern === "stripes" && <path d="M5 0V10" strokeWidth="1.400" />}
          </pattern>
        </defs>
        {[0, 66].map((x) => (
          <g key={x} transform={`translate(${x} 0)`}>
            <rect x="13" y="20" width="68" height="104" rx="3" strokeWidth="1.200" />
            {pattern !== "gloss" && pattern !== "envelope" && !seen[x ? 1 : 0] && <path d={ARCH} fill={`url(#p${id})`} stroke="none" opacity=".8" />}
            <path d={ARCH} strokeWidth="1.800" />
          </g>
        ))}
        {pattern === "envelope" && <path d="M13 20 80 70 147 20" strokeWidth="1.200" />}
      </svg>
      <span aria-hidden className="absolute bottom-[6%] left-1/2 top-[11%] w-px -translate-x-1/2 bg-[rgba(60,40,25,.35)] shadow-[1px_0_0_#fff]" />
      {["left-[45.5%]", "right-[45.5%]"].map((side) => (
        <span key={side} aria-hidden className={`absolute top-[46%] h-[15%] w-[3%] rounded-full bg-[linear-gradient(90deg,#8a6a34,#e9d3a0_45%,#8a6a34)] shadow-[2px_3px_3px_rgba(60,40,20,.45)] ${side}`} />
      ))}

      <span className="absolute bottom-[10%] left-[17%] right-[17%] rounded-[7px] border-[1.5px] border-[#b08a4a] bg-[#fbf8f1] px-1 py-0.5 text-center text-ink shadow-[0_3px_6px_-2px_rgba(60,40,20,.4)]">
        <span className="block truncate text-[15px] font-semibold leading-[18px]">{name || "Untitled"}</span>
        <span className="block text-[11px] leading-[13px] text-ink-soft">{count} {count === 1 ? "look" : "looks"}</span>
      </span>

      <svg viewBox="0 0 160 140" aria-hidden className="absolute inset-0 h-full w-full overflow-visible">
        {folder.strokes.map((s, i) => (
          <polyline key={i} points={s.p.length === 2 ? [...s.p, s.p[0] + 0.1, s.p[1]].join(" ") : s.p.join(" ")} fill="none" stroke={s.c} strokeWidth={s.w} strokeLinecap="round" strokeLinejoin="round" />
        ))}
        {folder.stickers.map((s) => (
          <g key={s.id} transform={`translate(${s.x} ${s.y}) rotate(${s.r}) scale(${s.s}) translate(-12 -12)`}>
            <StickerArt kind={s.kind} />
            {selected === s.id && <rect x="-1" y="-1" width="26" height="26" rx="4" fill="none" stroke={inkOn(color)} strokeWidth=".8" strokeDasharray="2.500 2" />}
          </g>
        ))}
      </svg>
    </span>
  );
}
