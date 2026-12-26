"use client";
// "Why this": a maroon and gold card that rises from the bottom and gives the reasons, in short
// lines with icons. It shows no clothes: those are already on the figure behind it.

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { OutfitPick, Reason } from "@/lib/types";
import { BrandIcon } from "./BrandIcons";
import { LogoMark } from "./LogoMark";
import { pickVoice, sentences } from "@/lib/speech";

/** Line icons on a 24px grid, one for each kind of reason and action. */
const PATHS = {
  mood: "M12 20S4 15.500 4 9.500A4.200 4.200 0 0 1 12 7.600 4.200 4.200 0 0 1 20 9.500C20 15.500 12 20 12 20Z",
  colour: "M12 3.500C7 9 6 11.500 6 14a6 6 0 0 0 12 0c0-2.500-1-5-6-10.500ZM9 14.500c0 1.500 1.200 2.800 2.800 3",
  time: "M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17ZM12 7.500V12l3.200 2",
  weather: "M8 18h9.500a3.500 3.500 0 0 0 .3-7A5.500 5.500 0 0 0 7.200 9.800 4.100 4.100 0 0 0 8 18Z",
  note: "M11 4c.6 4.500 2.300 6.200 7 7-4.700.8-6.400 2.500-7 7-.6-4.500-2.300-6.200-7-7 4.700-.8 6.400-2.500 7-7ZM18.500 3.500v3M17 5h3",
  opinion: "M4 8.500h13l-3.200-3.200M20 15.500H7l3.200 3.200",
  ask: "M9.500 6a2.500 2.500 0 0 1 5 0v5a2.500 2.500 0 0 1-5 0ZM6 10.500a6 6 0 0 0 12 0M12 16.500v4M9 20.500h6",
  close: "M6.500 6.500l11 11M17.500 6.500l-11 11",
  speaker: "M4 9.500h3.500L12 5.500v13l-4.500-4H4ZM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11",
  stop: "M7.500 7.500h9v9h-9Z",
} as const;

function Glyph({ name, size = 20 }: { name: keyof typeof PATHS; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.500" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={PATHS[name]} />
    </svg>
  );
}

/** A blink of silence, to unlock the player. */
const SILENCE = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";

const round = "flex h-12 w-12 items-center justify-center rounded-full border border-[#c9a45c] text-[#f0d99b] transition-transform active:scale-90";

export function WhyCard({ open, onClose, photo, pick, byline, note, saved, onSave, onOpinion, onAsk, children }: {
  open: boolean;
  onClose: () => void;
  photo?: string;
  pick: OutfitPick;
  byline: string;
  /** A short line on where this came from, when it needs saying. */
  note?: string;
  saved?: boolean;
  onSave?: () => void;
  onOpinion?: () => void;
  onAsk?: () => void;
  children?: React.ReactNode;
}) {
  const [speaking, setSpeaking] = useState(false);
  const [studio, setStudio] = useState(false); // a natural voice is set up on the server
  const player = useRef<HTMLAudioElement | null>(null);
  const turn = useRef(0); // a tap on stop must also cancel audio that is still on its way

  const hush = () => {
    turn.current++;
    window.speechSynthesis?.cancel();
    player.current?.pause();
    setSpeaking(false);
  };

  // hush when the card closes, or a different look takes its place
  useEffect(() => hush, [open, pick]);

  // browsers load their voices late: ask early so the first tap already has them
  useEffect(() => {
    if (!open) return;
    window.speechSynthesis?.getVoices();
    fetch("/api/speak").then((r) => r.json()).then((r) => setStudio(!!r.ready)).catch(() => setStudio(false));
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  // older picks only have a paragraph: give each sentence its own line
  const reasons: Reason[] = pick.reasons?.length ? pick.reasons : pick.why_it_works.split(/(?<=[.!?])\s+/).filter(Boolean).map((text) => ({ kind: "note", title: "", text }));

  /** The device's own voice, sentence by sentence. */
  function sayOnDevice(lines: string[]) {
    const speech = window.speechSynthesis;
    if (!speech) return setSpeaking(false);
    speech.cancel();
    const voice = pickVoice(speech.getVoices());
    lines.forEach((line, i) => {
      const say = new SpeechSynthesisUtterance(line);
      if (voice) say.voice = voice;
      say.lang = voice?.lang ?? "en-IN";
      say.rate = 0.95; // a touch slower than default, like someone talking to you
      if (i === lines.length - 1) say.onend = say.onerror = () => setSpeaking(false);
      speech.speak(say);
    });
    setSpeaking(lines.length > 0);
  }

  /** Reads the card aloud, in the natural voice when there is one; a second tap stops it. */
  async function readAloud() {
    if (speaking) return hush();
    const lines = sentences([pick.opening_line, ...reasons.map((r) => r.text), pick.finish_tip && `And to finish, ${pick.finish_tip[0].toLowerCase()}${pick.finish_tip.slice(1)}`]);
    if (!studio) return sayOnDevice(lines);

    const mine = ++turn.current;
    setSpeaking(true);
    // start the player inside the tap, or phones refuse to play what arrives later
    const audio = (player.current ??= new Audio());
    audio.src = SILENCE;
    audio.play().catch(() => {});
    try {
      const res = await fetch("/api/speak", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: lines.join(" ") }) });
      if (!res.ok) throw new Error(String(res.status));
      const url = URL.createObjectURL(await res.blob());
      if (turn.current !== mine) return URL.revokeObjectURL(url);
      audio.src = url;
      audio.onended = () => {
        setSpeaking(false);
        URL.revokeObjectURL(url);
      };
      await audio.play();
    } catch {
      if (turn.current === mine) sayOnDevice(lines); // the service is down or the key is wrong
    }
  }

  return createPortal(
    <div className="why-back fixed inset-0 z-[55] flex flex-col justify-end bg-[rgba(30,8,12,.5)]" onClick={onClose}>
      <div role="dialog" aria-label="Why this works" className="why-rise relative mx-auto w-full max-w-[520px]" onClick={(e) => e.stopPropagation()}>
        {/* the stylist, crowning the card */}
        <span className="absolute left-1/2 top-0 z-10 flex h-[76px] w-[76px] -translate-x-1/2 -translate-y-1/2 items-center justify-center overflow-hidden rounded-full bg-[#fbf8f1] text-[#5e1f2c] shadow-[0_0_0_2px_#c9a45c,0_0_0_6px_#4a1420,0_0_0_7px_#c9a45c,0_10px_22px_rgba(0,0,0,.35)]">
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt="" className="h-full w-full object-cover object-top" />
          ) : (
            <LogoMark size={58} />
          )}
        </span>

        <div className="max-h-[90dvh] overflow-y-auto rounded-t-[36px] bg-[radial-gradient(120%_70%_at_50%_0%,#7a2a3b,#4d1522_55%,#340b15)] p-2.5 pb-[max(10px,env(safe-area-inset-bottom))] text-[#fbf3e4] shadow-[0_-18px_40px_rgba(0,0,0,.4)]">
          <div className="rounded-t-[28px] rounded-b-[18px] border border-[#c9a45c]/80 p-1">
            <div className="relative rounded-t-[24px] rounded-b-[14px] border border-[#c9a45c]/35 px-3.5 pb-3 pt-11 text-center">
              <button onClick={onClose} aria-label="Close" className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full border border-[#c9a45c]/60 text-[#f0d99b]">
                <Glyph name="close" size={16} />
              </button>
              <button onClick={readAloud} aria-label={speaking ? "Stop reading" : "Read this aloud"} aria-pressed={speaking} className={`absolute left-3 top-3 flex h-8 w-8 items-center justify-center rounded-full border border-[#c9a45c]/60 ${speaking ? "bg-[#f0d99b] text-[#5e1f2c]" : "text-[#f0d99b]"}`}>
                <Glyph name={speaking ? "stop" : "speaker"} size={17} />
              </button>
              <p className="said text-[14px] text-[#f0d99b]">{byline}</p>
              <h2 className="mx-auto mt-1 max-w-[300px] text-[22px] font-semibold leading-[27px]">{pick.opening_line}</h2>
              <div aria-hidden className="mx-auto mt-3 flex max-w-[220px] items-center gap-2 text-[#c9a45c]">
                <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#c9a45c]" />
                <span className="h-2 w-2 rotate-45 bg-[#c9a45c]" />
                <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#c9a45c]" />
              </div>

              <ul className="mt-2.5 space-y-1.5 text-left">
                {reasons.map((r, i) => (
                  <li key={r.kind + i} className="why-line flex items-center gap-3 rounded-2xl border border-[#c9a45c]/30 bg-white/[.06] px-2.5 py-1.5" style={{ animationDelay: `${0.22 + i * 0.09}s` }}>
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(145deg,#f4dfa4,#b98f43)] text-[#4a1420]">
                      <Glyph name={r.kind} />
                    </span>
                    <span className="min-w-0 flex-1">
                      {r.title && <span className="said block text-[12px] leading-4 text-[#f0d99b]">{r.title}</span>}
                      <span className="block text-[14px] leading-[18px]">{r.text}</span>
                    </span>
                  </li>
                ))}
              </ul>

              {pick.finish_tip && (
                <p className="why-line mt-2.5 flex items-center gap-3 rounded-2xl bg-[#fbf3e4] p-2.5 text-left text-[14px] leading-[18px] text-[#3a1119] shadow-[inset_0_0_0_1px_#c9a45c,inset_0_0_0_4px_#fbf3e4,inset_0_0_0_5px_#e2c98d]" style={{ animationDelay: `${0.3 + reasons.length * 0.09}s` }}>
                  <BrandIcon name="why" size={22} className="ml-1 text-[#8c6a2c]" />
                  <span className="min-w-0 flex-1">{pick.finish_tip}</span>
                </p>
              )}
              {children}

              <div className="mt-3 flex justify-center gap-4">
                {onSave && (
                  <button onClick={onSave} aria-label={saved ? "Remove from saved" : "Save this look"} aria-pressed={saved} className={`${round} ${saved ? "bg-[#f0d99b] !text-[#5e1f2c]" : ""}`}>
                    <BrandIcon name="saved" size={23} on={saved} />
                  </button>
                )}
                {onOpinion && (
                  <button onClick={onOpinion} aria-label="Get a second designer’s opinion" title="Second opinion" className={round}>
                    <Glyph name="opinion" size={22} />
                  </button>
                )}
                {onAsk && (
                  <button onClick={onAsk} aria-label="Ask again" title="Ask again" className={round}>
                    <Glyph name="ask" size={22} />
                  </button>
                )}
              </div>
              {note && <p className="said mt-2 text-[11px] leading-4 text-[#fbf3e4]/60">{note}</p>}
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
