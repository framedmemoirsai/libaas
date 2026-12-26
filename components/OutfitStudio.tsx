"use client";
// One saved combo, laid flat: tap a piece to swap it, scribble a note, plan the day you'll wear it.

import { useState } from "react";
import { createPortal } from "react-dom";
import { photoUrl } from "@/lib/client";
import { tint } from "@/lib/tints";
import { dayKey, daysPlanned, noteFor, planDay, saveNote } from "@/lib/plan";
import type { Garment, Look, SavedOutfit } from "@/lib/types";
import { Icon } from "./icons";
import { WhyButton } from "./WhyButton";
import { WhyCard } from "./WhyCard";
import { PERSONAS, firstName } from "@/lib/personas";

type Slot = "top" | "bottom" | "layer" | "shoes" | "accessory";
const WORD: Record<Slot, [string, string]> = { top: ["top", "tops"], bottom: ["bottom", "bottoms"], layer: ["layer", "layers"], shoes: ["shoes", "pairs"], accessory: ["accessory", "accessories"] };

// where each piece lies on the board, in percent
const SPOT: Record<Slot, string> = {
  top: "left-[4%] top-[2%] h-[52%] w-[52%]",
  layer: "left-[30%] top-[40%] h-[34%] w-[34%]",
  bottom: "right-[3%] top-[22%] h-[76%] w-[46%]",
  shoes: "left-[6%] bottom-[2%] h-[26%] w-[40%]",
  accessory: "right-[8%] top-[1%] h-[20%] w-[28%]",
};

const idOf = (l: Look, s: Slot) => (s === "accessory" ? l.accessory_ids[0] : l[`${s}_id` as const]) || null;

function Piece({ g }: { g: Garment }) {
  if (g.has_photo) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={photoUrl(g)} alt="" className="h-full w-full object-contain mix-blend-multiply" />;
  }
  return <span className="mx-auto block h-3/4 w-3/4 rounded-[28%]" style={{ backgroundColor: g.color_hex }} />;
}

export function OutfitStudio({ outfit, garments, onClose, onWear, onTakeOut, onSwap }: {
  outfit: SavedOutfit;
  garments: Garment[];
  onClose: () => void;
  onWear: () => void;
  onTakeOut: () => void;
  onSwap: (look: Look) => Promise<void>;
}) {
  const byId = new Map(garments.map((g) => [g.id, g]));
  const look = outfit.look;
  const worn = (Object.keys(SPOT) as Slot[]).filter((s) => byId.has(idOf(look, s) ?? ""));
  const [picked, setPicked] = useState<Slot>("top");
  const slot = worn.includes(picked) ? picked : (worn[0] ?? "top");
  const [menu, setMenu] = useState(false);
  const [why, setWhy] = useState(false);
  const [planning, setPlanning] = useState(false);
  const [planned, setPlanned] = useState(() => daysPlanned(outfit.id));
  const [note, setNote] = useState(() => noteFor(outfit.id));
  const [error, setError] = useState("");
  const options = garments.filter((g) => g.category === slot && (!g.in_laundry || g.id === idOf(look, slot)));
  // a piece that fills the board alone, like a gown, gets the middle
  const gown = worn.includes("top") && !worn.includes("bottom");

  async function swap(id: string) {
    setError("");
    const next: Look = slot === "accessory" ? { ...look, accessory_ids: [id, ...look.accessory_ids.slice(1).filter((a) => a !== id)] } : { ...look, [`${slot}_id`]: id };
    await onSwap(next).catch((e: Error) => setError(e.message));
  }

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    return d;
  });
  const next = days.find((d) => planned.includes(dayKey(d)));
  function plan(d: Date) {
    const key = dayKey(d);
    planDay(key, planned.includes(key) ? null : outfit.id);
    setPlanned(daysPlanned(outfit.id));
    setPlanning(false);
  }

  const round = "flex h-11 w-11 items-center justify-center rounded-full bg-white shadow-[0_6px_16px_-10px_rgba(0,0,0,.45)]";
  return createPortal(
    <div role="dialog" aria-label="Outfit studio" className="fixed inset-0 z-50 mx-auto flex max-w-[520px] flex-col bg-[#f6f6f4]" style={{ backgroundImage: "radial-gradient(rgba(0,0,0,.09) 1px, transparent 1.4px)", backgroundSize: "22px 22px" }}>
      <header className="pt-safe shrink-0">
        <div className="mt-3 flex items-center justify-between px-4">
          <button onClick={onClose} aria-label="Close" className={round}>
            <Icon name="close" size={18} />
          </button>
          <h1 className="ml-11 text-[17px] font-semibold text-black">Outfit studio</h1>
          <span className="flex gap-2">
            <WhyButton photo={PERSONAS.find((p) => p.name === outfit.pick.stylist)?.photo} onClick={() => setWhy(true)} size={44} className="relative" />
            <button onClick={() => setMenu((v) => !v)} aria-label="More" aria-expanded={menu} className={`${round} text-[20px] font-bold leading-none`}>
              ···
            </button>
          </span>
        </div>
        {menu && (
          <ul className="reveal absolute right-4 z-20 mt-2 w-48 overflow-hidden rounded-2xl bg-white text-[14px] shadow-xl">
            <li>
              <button onClick={onWear} className="block w-full px-4 py-3 text-left">Wear it on Home</button>
            </li>
            <li className="border-t border-line">
              <button onClick={onTakeOut} className="block w-full px-4 py-3 text-left">Take out of folder</button>
            </li>
          </ul>
        )}
      </header>

      <WhyCard open={why} onClose={() => setWhy(false)} photo={PERSONAS.find((p) => p.name === outfit.pick.stylist)?.photo} pick={outfit.pick} byline={outfit.pick.stylist ? `in ${firstName(outfit.pick.stylist)}’s style` : "why this works"} />

      <div className="relative mx-2 min-h-0 flex-1">
        {worn.map((s) => (
          <button key={s} onClick={() => setPicked(s)} aria-label={`${byId.get(idOf(look, s)!)!.name}, tap to swap`} aria-pressed={s === slot} className={`absolute ${gown && s === "top" ? "left-[17%] top-[2%] h-[78%] w-[66%]" : SPOT[s]}`}>
            <Piece g={byId.get(idOf(look, s)!)!} />
            <span className={`absolute left-1/2 top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] bg-white shadow ${s === slot ? "border-[#3478f6]" : "border-black/70"}`} />
          </button>
        ))}
        <label className={`absolute flex w-[34%] flex-col items-start text-[#2456c9] ${gown ? "bottom-[2%] right-[3%]" : "left-[8%] top-[56%]"}`} style={{ fontStyle: "italic" }}>
          <textarea value={note} onChange={(e) => (setNote(e.target.value), saveNote(outfit.id, e.target.value))} rows={2} maxLength={40} aria-label="Note on this outfit" placeholder="add a note" className="w-full -rotate-6 resize-none bg-transparent text-[20px] font-semibold leading-5 outline-none placeholder:text-[#2456c9]/55" />
          <svg viewBox="0 0 60 30" className="ml-6 h-6 w-12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
            <path d="M3 4c2 14 14 22 27 17 7-3 6-11 1-10-6 2-2 14 24 13M49 18l7 6-9 3" />
          </svg>
        </label>
      </div>

      <div className="pb-safe shrink-0 px-4">
        {error && <p className="mb-1 text-[13px] text-danger">{error}</p>}
        <div className="flex items-baseline justify-between px-1">
          <h2 className="text-[17px] font-bold text-black">Swap {WORD[slot][0]}</h2>
          <span className="text-[13px] text-ink-soft">{options.length} {options.length === 1 ? WORD[slot][0] : WORD[slot][1]}</span>
        </div>
        <ul className="no-scrollbar mt-2 flex gap-2 overflow-x-auto rounded-[28px] bg-white p-2 shadow-[0_10px_24px_-18px_rgba(0,0,0,.5)]">
          {options.map((g, i) => {
            const on = g.id === idOf(look, slot);
            return (
              <li key={g.id} className="w-[calc(25%-6px)] shrink-0">
                <button onClick={() => !on && swap(g.id)} aria-label={g.name} aria-pressed={on} className={`block aspect-square w-full overflow-hidden rounded-2xl border-2 p-1 ${on ? "border-[#1f1f1f]" : "border-transparent"}`} style={{ background: tint(i) }}>
                  <Piece g={g} />
                </button>
              </li>
            );
          })}
        </ul>
        {planning && (
          <ul className="reveal mt-2 flex gap-1.5">
            {days.map((d) => {
              const on = planned.includes(dayKey(d));
              return (
                <li key={dayKey(d)} className="flex-1">
                  <button onClick={() => plan(d)} aria-pressed={on} aria-label={d.toDateString()} className={`w-full rounded-2xl py-1.5 text-center ${on ? "bg-[#111] text-white" : "bg-white"}`}>
                    <span className="block text-[11px] opacity-60">{d.toLocaleDateString("en-GB", { weekday: "short" })}</span>
                    <span className="block text-[15px] font-semibold">{d.getDate()}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <button onClick={() => setPlanning((v) => !v)} aria-expanded={planning} className="mb-3 mt-2.5 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#111] text-[15px] font-semibold text-white">
          <Icon name="calendar" size={18} />
          {next ? `Planned for ${next.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}` : "Plan outfit"}
        </button>
      </div>
    </div>,
    document.body,
  );
}
