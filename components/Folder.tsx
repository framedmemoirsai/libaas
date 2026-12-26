// A folder drawn as a woven basket, wearing whatever stickers and doodles you give it.
import { useId } from "react";
import { inkOn } from "@/lib/client";
import type { FolderData, StickerKind } from "@/lib/folders";

const HANDLE = "M36 70C36 2 124 2 124 70";
const BODY = "M13 72H147L137 121Q134 134 119 134H41Q26 134 23 121Z";
const LINER = "M16 68H144V80Q136 92 128 81Q120 93 112 81Q104 93 96 81Q88 93 80 81Q72 93 64 81Q56 93 48 81Q40 93 32 81Q24 92 16 80Z";
const TILT = ["left-[17%] -rotate-[9deg]", "left-[36%] rotate-1", "left-[55%] rotate-[9deg]"];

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

/** A folder is a woven basket: a liner in its colour, saved looks standing in it and a name tag
 *  hanging from the rim. */
export function FolderArt({ folder, count, cards, selected }: { folder: FolderData; count: number; cards: React.ReactNode[]; selected?: string | null }) {
  const id = useId().replace(/:/g, "");
  const { color, pattern, name } = folder;
  const weave = `url(#weave${id})`;
  return (
    <span className="relative block aspect-[8/7] w-full drop-shadow-[0_10px_9px_rgba(70,45,15,.26)]">
      {/* handle, and the dark inside of the basket behind whatever stands in it */}
      <svg viewBox="0 0 160 140" aria-hidden className="absolute inset-0 h-full w-full" fill="none">
        <path d={HANDLE} stroke="#8a6534" strokeWidth="9" strokeLinecap="round" />
        <path d={HANDLE} stroke="#d9b677" strokeWidth="6" strokeLinecap="round" />
        <path d={HANDLE} stroke="#9c7640" strokeWidth="6" strokeDasharray="1.500 5" />
        <ellipse cx="80" cy="71" rx="66" ry="9" fill="#6b4d27" />
      </svg>

      {cards.slice(0, 3).map((c, i) => (
        <span key={i} aria-hidden className={`absolute top-[13%] block h-[52%] w-[29%] overflow-hidden rounded-[9px] border-2 border-white bg-[#f7f4ef] shadow-md ${TILT[cards.length === 1 ? 1 : i]}`}>
          {c}
        </span>
      ))}

      <svg viewBox="0 0 160 140" aria-hidden className="absolute inset-0 h-full w-full">
        <defs>
          {/* two rows of rounded canes, the second offset by half: a basket weave */}
          <linearGradient id={`cane${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f0d9a8" />
            <stop offset=".55" stopColor="#cfa766" />
            <stop offset="1" stopColor="#97713c" />
          </linearGradient>
          <pattern id={`weave${id}`} width="16" height="12" patternUnits="userSpaceOnUse">
            <rect width="16" height="12" fill="#8a6534" />
            <rect x="-7" y=".4" width="14" height="5.300" rx="2.600" fill={`url(#cane${id})`} />
            <rect x="9" y=".4" width="14" height="5.300" rx="2.600" fill={`url(#cane${id})`} />
            <rect x="1" y="6.300" width="14" height="5.300" rx="2.600" fill={`url(#cane${id})`} />
          </pattern>
          <linearGradient id={`round${id}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#3b2709" stopOpacity=".42" />
            <stop offset=".3" stopColor="#3b2709" stopOpacity="0" />
            <stop offset=".72" stopColor="#3b2709" stopOpacity="0" />
            <stop offset="1" stopColor="#3b2709" stopOpacity=".42" />
          </linearGradient>
          <pattern id={`p${id}`} width="10" height="10" patternUnits="userSpaceOnUse">
            {pattern === "sequins" && <g fill="#fff" opacity=".55"><circle cx="2.500" cy="2.500" r="1.200" /><circle cx="7.500" cy="7.500" r="1.200" /></g>}
            {pattern === "gingham" && <g fill="#fff" opacity=".28"><rect width="5" height="10" /><rect width="10" height="5" /></g>}
            {pattern === "stripes" && <rect width="4" height="10" fill="#fff" opacity=".32" />}
          </pattern>
        </defs>
        <path d={BODY} fill={weave} />
        <path d={BODY} fill={`url(#round${id})`} />
        {/* the rolled rim, twisted like rope */}
        <rect x="9" y="64" width="142" height="13" rx="6.500" fill="#c49b5c" stroke="#7d5a2c" strokeWidth="1" />
        {Array.from({ length: 17 }, (_, i) => (
          <path key={i} d={`M${15 + i * 8} 76c1-5 3-9 8-11`} stroke="#8a6534" strokeWidth="1.600" fill="none" strokeLinecap="round" />
        ))}
        {/* the cloth liner, folded over the rim */}
        <path d={LINER} fill={color} />
        <path d={LINER} fill={`url(#p${id})`} />
        {pattern === "envelope" && <path d="M16 74H144" stroke="#fff" strokeOpacity=".7" strokeWidth="1.200" strokeDasharray="4 3" />}
        <path d="M16 69H144" stroke="#fff" strokeOpacity=".5" strokeWidth="1.400" />
        {/* the string the tag hangs on */}
        <path d="M80 82V98" stroke="#5a3d1a" strokeWidth="1.200" />
        <circle cx="80" cy="82" r="2.200" fill="#e9d3a0" stroke="#8a6a34" />
      </svg>

      <span className="absolute bottom-[9%] left-[20%] right-[20%] rounded-[9px] border border-[#c9b08a] bg-[#fbf8f1] px-1 pb-0.5 pt-1 text-center text-ink shadow-[0_4px_7px_-2px_rgba(60,40,15,.5)]">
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
