"use client";
// One question at a time: what to wear, where to, what mood. Each tap moves on, and the third
// dresses you. The day, time and weather fill themselves in; you can still just say or type it.

import { useEffect, useState } from "react";
import { MOODS, WEAR, WHERE, briefText, timeAt, type Brief, type Mood, type Wear, type Where } from "@/lib/brief";
import { api } from "@/lib/client";
import type { Garment, Weather } from "@/lib/types";
import { Drawer } from "./Drawer";
import { Icon, MicMark } from "./icons";
import { LogoMark } from "./LogoMark";
import { OptionIcon } from "./OptionIcon";

const QUESTIONS = ["What do you want to wear today?", "Where are you headed?", "How do you want to feel?"];

export function AskPanel({ open, name, garments, badge, listening, heard, problem, onMic, onStop, onAsk, onClose }: {
  open: boolean;
  name: string;
  garments: Garment[];
  /** The stylist's photo, when there is one. */
  badge?: string;
  listening: boolean;
  heard: string;
  problem: string;
  onMic: () => void;
  onStop: () => void;
  onAsk: (text: string, brief?: Brief) => void;
  onClose: () => void;
}) {
  const [typed, setTyped] = useState("");
  const [step, setStep] = useState(0);
  const [wear, setWear] = useState<Wear>("Anything");
  const [where, setWhere] = useState<Where>("Casual day");
  const [day, setDay] = useState("");
  const [weather, setWeather] = useState<Weather | null>(null);

  // start from the first question, and note what the app can tell without asking
  useEffect(() => {
    if (!open) return;
    setStep(0);
    setDay(new Date().toLocaleDateString("en-IN", { weekday: "long" }));
    api<{ weather: Weather | null }>("/api/weather").then((r) => setWeather(r.weather)).catch(() => {});
  }, [open]);

  const send = (text: string, brief?: Brief) => {
    setTyped("");
    onAsk(text, brief);
  };

  // only kinds you actually own are offered
  const owned = (Object.keys(WEAR) as (keyof typeof WEAR)[]).filter((k) => garments.some((g) => !g.in_laundry && g.category === WEAR[k].category && WEAR[k].match.test(g.name)));
  const choices: [string, () => void][] =
    step === 0
      ? [...owned.map((w) => [w, () => (setWear(w), setStep(1))] as [string, () => void]), ["Surprise me", () => (setWear("Anything"), setStep(1))]]
      : step === 1
        ? WHERE.map((w) => [w, () => (setWhere(w), setStep(2))])
        : MOODS.map((mood: Mood) => [
            mood,
            () => {
              const brief: Brief = { wear, where, mood, time: timeAt(new Date().getHours()) };
              send(briefText(brief, day), brief);
            },
          ]);

  return (
    <Drawer open={open} onClose={onClose} title={`Tell ${name}`} textured centred>
      <div className="flex flex-col items-center text-center">
        <span className="flex h-[66px] w-[66px] items-center justify-center overflow-hidden rounded-full bg-[#fbf8f1] text-[#5e1f2c] shadow-[0_0_0_2px_#c9a45c,0_0_0_5px_#fff,0_12px_20px_-8px_rgba(60,30,20,.45)]">
          {badge ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={badge} alt="" className="h-full w-full object-cover object-top" />
          ) : (
            <LogoMark size={50} />
          )}
        </span>
        <p className="said mt-2.5 text-[13px] text-ink-soft">
          {day}
          {weather ? ` · ${weather.temp_c}°, ${weather.summary.toLowerCase()}` : ""}
        </p>
      </div>

      <div key={step} className="page-in text-center" style={{ "--from": "28px" } as React.CSSProperties}>
        <h2 className="mx-auto mt-3 max-w-[280px] text-[24px] font-semibold leading-[29px]">{QUESTIONS[step]}</h2>
        <div className="mt-4 flex flex-wrap justify-center gap-2.5">
          {choices.map(([label, pick]) => (
            <button key={label} onClick={pick} className="relative flex h-[92px] w-[calc((100%-20px)/3)] flex-col items-center justify-center gap-1.5 rounded-[22px] bg-[linear-gradient(180deg,#fffdf8,#f6efe2)] shadow-[0_14px_20px_-14px_rgba(60,30,20,.65)] transition-transform active:scale-95">
              {/* the fine brass line inside the card's edge */}
              <span aria-hidden className="pointer-events-none absolute inset-1 rounded-[18px] border border-[#c9a45c]/55" />
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_28%,#8a3345,#5e1f2c_62%,#43141f)] text-[#f4dfa4] shadow-[0_6px_10px_-5px_rgba(94,31,44,.8),inset_0_1px_0_rgba(255,255,255,.2)]">
                <OptionIcon label={label} />
              </span>
              <span className="text-[13px] leading-4">{label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 flex h-8 items-center justify-center gap-1.5">
        {step > 0 && (
          <button onClick={() => setStep(step - 1)} aria-label="Previous question" className="mr-2 flex h-8 w-8 items-center justify-center rounded-full border border-line bg-white">
            <Icon name="back" size={16} />
          </button>
        )}
        {QUESTIONS.map((q, i) => (
          <span key={q} aria-hidden className={`h-1.5 rounded-full transition-all ${i === step ? "w-5 bg-[#5e1f2c]" : "w-1.5 bg-ink/20"}`} />
        ))}
      </div>

      <form
        className="mt-3 flex items-center gap-2 rounded-full border border-[#e6dfd4] bg-white p-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          if (typed.trim()) send(typed.trim());
        }}
      >
        <button type="button" onClick={listening ? onStop : onMic} aria-label={listening ? "Done speaking" : "Speak"} className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#5e1f2c] text-[#f7f4ef] ${listening ? "listening" : ""}`}>
          {listening ? <Icon name="check" size={20} /> : <MicMark size={24} />}
        </button>
        <input value={typed} onChange={(e) => setTyped(e.target.value)} aria-label="Type your plan" placeholder="Or say it your way" className="h-10 min-w-0 flex-1 bg-transparent px-1 text-[15px] outline-none" />
        <button disabled={!typed.trim()} className="h-10 rounded-full bg-[#5e1f2c] px-5 text-[14px] text-[#f7f4ef] disabled:opacity-40">
          Ask
        </button>
      </form>
      {(listening || heard || problem) && (
        <p className="mt-2 text-center text-[13px] text-ink-soft" aria-live="polite">
          {heard || (listening ? "Listening…" : problem)}
        </p>
      )}
    </Drawer>
  );
}
