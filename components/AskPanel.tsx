"use client";
// "Describe your look": say or type what you feel like wearing and the stylist suggests it from
// your wardrobe. The little style tokens are shortcuts that write into the same description.

import { useEffect, useState } from "react";
import { WEAR } from "@/lib/brief";
import { api } from "@/lib/client";
import type { Garment, Weather } from "@/lib/types";
import { Drawer } from "./Drawer";
import { LogoMark, VoiceMark } from "./LogoMark";

const PIECE_WORDS: Record<keyof typeof WEAR, string> = { Kurti: "a kurti", Shirt: "a shirt", Gown: "a gown", Jeans: "jeans" };
const TOKENS: [label: string, words: string][] = [
  ["Dinner date", "for a dinner date"],
  ["Office", "for the office"],
  ["Wedding", "for a wedding"],
  ["Casual day", "for a casual day"],
  ["Relaxed", "something relaxed"],
  ["Elegant", "something elegant"],
  ["Bold", "something bold"],
];

export function AskPanel({ open, name, garments, badge, draft, onDraft, listening, heard, problem, onMic, onStop, onAsk, onClose }: {
  open: boolean;
  name: string;
  garments: Garment[];
  /** The stylist's photo, when there is one. */
  badge?: string;
  draft: string;
  onDraft: (text: string) => void;
  listening: boolean;
  heard: string;
  problem: string;
  onMic: () => void;
  onStop: () => void;
  onAsk: (text: string) => void;
  onClose: () => void;
}) {
  const [day, setDay] = useState("");
  const [weather, setWeather] = useState<Weather | null>(null);

  useEffect(() => {
    if (!open) return;
    setDay(new Date().toLocaleDateString("en-IN", { weekday: "long" }));
    api<{ weather: Weather | null }>("/api/weather").then((r) => setWeather(r.weather)).catch(() => {});
  }, [open]);

  // only kinds you actually own are offered
  const owned = (Object.keys(WEAR) as (keyof typeof WEAR)[]).filter((k) => garments.some((g) => !g.in_laundry && g.category === WEAR[k].category && WEAR[k].match.test(g.name)));
  const tokens: [string, string][] = [...owned.map((k): [string, string] => [k, PIECE_WORDS[k]]), ...TOKENS];
  const parts = draft.split(",").map((p) => p.trim()).filter(Boolean);
  const toggle = (words: string) => onDraft((parts.includes(words) ? parts.filter((p) => p !== words) : [...parts, words]).join(", "));
  const status = listening ? "Listening… tap the threads when you’re done." : heard || problem;

  return (
    <Drawer open={open} onClose={onClose} title={`Tell ${name}`} textured centred>
      <div className="flex flex-col items-center text-center">
        <span className="glass flex shrink-0 rounded-full p-[5px]">
          <span className="flex h-[62px] w-[62px] items-center justify-center overflow-hidden rounded-full bg-[#fbf8f1] text-[#5e1f2c]">
            {badge ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={badge} alt="" className="h-full w-full origin-[50%_35%] scale-[1.2] object-cover object-top" />
            ) : (
              <LogoMark size={46} />
            )}
          </span>
        </span>
        <p className="said mt-2 text-[13px] text-ink-soft">
          {day}
          {weather ? ` · ${weather.temp_c}° in ${weather.city}, ${weather.summary.toLowerCase()}` : ""}
        </p>
        <h2 className="mt-2 text-[28px] font-semibold leading-8">Describe your look</h2>
        <p className="mt-1 text-[14px] text-ink-soft">{name} will pick it from your wardrobe.</p>
      </div>

      <form
        className="glass mt-4 rounded-[28px] p-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          if (draft.trim()) onAsk(draft.trim());
        }}
      >
        <textarea
          value={listening && heard ? [draft, heard].filter(Boolean).join(", ") : draft}
          onChange={(e) => onDraft(e.target.value)}
          readOnly={listening}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
          rows={3}
          aria-label="Describe what you want to wear"
          placeholder="A maroon kurti with blue jeans, for dinner tonight…"
          className="said block w-full resize-none bg-transparent px-3 pt-2 text-[19px] leading-7 text-ink outline-none placeholder:text-ink/40"
        />
        <div className="mt-1 flex items-center justify-between gap-3">
          {/* tap the orb to speak; while it listens it opens into the rippling threads, tap them when you're done */}
          <button type="button" onClick={listening ? onStop : onMic} aria-label={listening ? "Done speaking" : "Speak"} className={listening ? "flex h-12 shrink-0 items-center justify-center px-1" : "ml-1 flex h-12 w-12 shrink-0 items-center justify-center transition-transform active:scale-95"}>
            {listening ? <VoiceMark width={130} /> : <LogoMark size={54} />}
          </button>
          <button disabled={!draft.trim() || listening} className="h-12 rounded-full bg-[linear-gradient(180deg,#7a2a3b,#4c1823)] px-7 text-[16px] text-[#f8ead0] shadow-[inset_0_1px_0_rgba(255,255,255,.3),0_12px_20px_-12px_rgba(94,31,44,.9)] disabled:opacity-40">
            Style me
          </button>
        </div>
      </form>
      <p className="mt-2 min-h-5 text-center text-[13px] text-ink-soft" aria-live="polite">
        {status}
      </p>

      <div className="mt-1 flex flex-wrap justify-center gap-2">
        {tokens.map(([label, words]) => {
          const on = parts.includes(words);
          return (
            <button key={label} type="button" aria-pressed={on} onClick={() => toggle(words)} className={`rounded-full px-4 py-2 text-[14px] ${on ? "border border-[#c9a45c] bg-[#5e1f2c] text-[#f4dfa4]" : "glass text-ink"}`}>
              {label}
            </button>
          );
        })}
      </div>
    </Drawer>
  );
}
