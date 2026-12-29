"use client";
// "Why this": a card in the orb's light that rises from the bottom and gives the reasons, in short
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

const round = "flex h-11 w-11 items-center justify-center rounded-full bg-white/80 text-[#3f3470] shadow-[0_0_0_1px_rgba(122,112,235,.2),0_8px_16px_-10px_rgba(84,70,160,.6)] transition-transform active:scale-90";

/** The reasons' icons take turns with the orb's colours. */
const TINTS = ["#2f72e6", "#9a45dd", "#d5368a"];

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
  // three at most: more than that stops reading as a reason and starts reading as a list
  const reasons: Reason[] = (pick.reasons?.length ? pick.reasons : pick.why_it_works.split(/(?<=[.!?])\s+/).filter(Boolean).map((text): Reason => ({ kind: "note", title: "", text }))).slice(0, 3);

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
    <div className="why-back fixed inset-0 z-[55] flex flex-col justify-end bg-[rgba(34,28,66,.32)]" onClick={onClose}>
      <div role="dialog" aria-label="Why this works" className="why-rise relative mx-auto w-full max-w-[520px]" onClick={(e) => e.stopPropagation()}>
        <span aria-hidden className="why-halo" />
        {/* the stylist, crowning the card in a turning ring of the orb's colours */}
        <span className="siri-ring absolute left-1/2 top-0 z-10 h-[76px] w-[76px] -translate-x-1/2 -translate-y-1/2 rounded-full">
          <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-full border-2 border-white bg-white">
            {photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photo} alt="" className="h-full w-full object-cover object-top" />
            ) : (
              <LogoMark size={58} />
            )}
          </span>
        </span>

        <div className="max-h-[90dvh] overflow-y-auto why-siri rounded-t-[36px] px-7 pb-[max(22px,env(safe-area-inset-bottom))] pt-[52px] text-center text-ink shadow-[0_-16px_40px_rgba(70,55,150,.24)]">
          <button onClick={onClose} aria-label="Close" className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full text-[#3f3470]">
            <Glyph name="close" size={18} />
          </button>
          <button onClick={readAloud} aria-label={speaking ? "Stop reading" : "Read this aloud"} aria-pressed={speaking} className={`absolute left-4 top-4 flex h-9 w-9 items-center justify-center rounded-full text-[#3f3470] ${speaking ? "siri-fill !text-white" : ""}`}>
            <Glyph name={speaking ? "stop" : "speaker"} size={19} />
          </button>
          <p className="said mx-auto w-fit bg-[linear-gradient(90deg,#2f6bff,#9a3fe0,#d9348a)] bg-clip-text px-1 text-[14px] text-transparent">{byline}</p>
          <h2 className="mx-auto mt-1.5 max-w-[290px] text-[24px] font-semibold leading-[30px]">{pick.opening_line}</h2>
          <span aria-hidden className="mx-auto mt-4 block h-[3px] w-12 rounded-full bg-[linear-gradient(90deg,#4fdcff,#7690ff,#c583ff,#ff70b4)]" />

          <ul className="mt-2 text-left font-note">
            {reasons.map((r, i) => (
              <li key={r.kind + i} className="why-line flex items-center gap-4 border-b border-[#7a70eb]/15 py-3.5 last:border-b-0" style={{ animationDelay: `${0.22 + i * 0.09}s` }}>
                <span className="shrink-0" style={{ color: TINTS[i % TINTS.length] }}>
                  <Glyph name={r.kind} />
                </span>
                <span className="min-w-0 flex-1 text-pretty text-[15px] leading-[22px]">{r.text}</span>
              </li>
            ))}
          </ul>

          {pick.finish_tip && (
            <p className="why-line mt-2 rounded-2xl border border-white bg-[linear-gradient(100deg,rgba(79,220,255,.2),rgba(197,131,255,.22),rgba(255,112,180,.2))] text-balance px-4 py-2.5 font-hand text-[21px] leading-6 text-ink" style={{ animationDelay: `${0.3 + reasons.length * 0.09}s` }}>
              {pick.finish_tip}
            </p>
          )}
          {children}

          <div className="mt-5 flex justify-center gap-5">
            {onSave && (
              <button onClick={onSave} aria-label={saved ? "Remove from saved" : "Save this look"} aria-pressed={saved} className={`${round} ${saved ? "siri-fill !text-white" : ""}`}>
                <BrandIcon name="saved" size={22} on={saved} />
              </button>
            )}
            {onOpinion && (
              <button onClick={onOpinion} aria-label="Get a second designer’s opinion" title="Second opinion" className={round}>
                <Glyph name="opinion" size={21} />
              </button>
            )}
            {onAsk && (
              <button onClick={onAsk} aria-label="Ask again" title="Ask again" className="flex h-11 w-11 items-center justify-center transition-transform active:scale-90">
                <LogoMark size={52} />
              </button>
            )}
          </div>
          {note && <p className="mt-3 font-body text-[11px] leading-4 text-ink/55">{note}</p>}
        </div>
      </div>
    </div>,
    document.body,
  );
}
