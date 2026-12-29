"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";
import type { Garment, SavedOutfit } from "@/lib/types";
import { DEFAULT_PERSONA_ID, resolvePersona, type StylistChoice } from "@/lib/personas";
import { AddTab } from "./AddTab";
import { ClosetTab } from "./ClosetTab";
import { Curtains } from "./Curtains";
import { Greeting } from "./Greeting";
import { dayKey } from "@/lib/plan";
import { NavBar, type Tab } from "./NavBar";
import { SavedTab } from "./SavedTab";
import { Splash } from "./Splash";
import { StylistPicker } from "./StylistPicker";
import { StyleTab, type LoadedOutfit } from "./StyleTab";

const STYLIST_KEY = "cs_stylist";
const GREETED_KEY = "cs_greeted"; // the last day you were said hello to
/** Left to right, as they sit in the navbar. */
const ORDER: Tab[] = ["today", "closet", "add", "looks"];

export function App() {
  const [{ tab, from }, setPage] = useState<{ tab: Tab; from: number }>({ tab: "today", from: 1 });
  const setTab = useCallback((next: Tab) => setPage((p) => (p.tab === next ? p : { tab: next, from: ORDER.indexOf(next) > ORDER.indexOf(p.tab) ? 1 : -1 })), []);
  const [garments, setGarments] = useState<Garment[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [incoming, setIncoming] = useState<LoadedOutfit | null>(null);
  const [stylist, setStylist] = useState<StylistChoice>({ id: DEFAULT_PERSONA_ID });
  const [picker, setPicker] = useState(false);
  const [micTick, setMicTick] = useState(0); // the navbar's orb was pressed
  const [curtain, setCurtain] = useState(0); // counts visits to the Wardrobe, so each one opens afresh
  const persona = resolvePersona(stylist);
  const [greet, setGreet] = useState(false);
  const [askTick, setAskTick] = useState(0); // the greeting's "Explore" was pressed

  // decided before the doors open, so the greeting is already behind them
  useEffect(() => {
    try {
      setGreet(localStorage.getItem(GREETED_KEY) !== dayKey(new Date()));
    } catch {}
  }, []);
  const greeted = () => {
    setGreet(false);
    try {
      localStorage.setItem(GREETED_KEY, dayKey(new Date()));
    } catch {}
  };
  // nothing to ask about until there is something to wear
  const dressable = garments.some((g) => g.category === "top") && garments.some((g) => g.category === "bottom");

  const refresh = useCallback(async () => {
    const res = await api<{ garments: Garment[] }>("/api/closet").catch(() => ({ garments: [] as Garment[] }));
    setGarments(res.garments);
    setLoaded(true);
  }, []);

  useEffect(() => {
    refresh();
    try {
      const raw = localStorage.getItem(STYLIST_KEY);
      if (raw) setStylist(JSON.parse(raw));
    } catch {}
  }, [refresh]);

  // First run with an empty closet: go straight to Add.
  useEffect(() => {
    if (loaded && garments.length === 0) setTab("add");
  }, [loaded, garments.length, setTab]);

  function chooseStylist(c: StylistChoice) {
    setStylist(c);
    try {
      localStorage.setItem(STYLIST_KEY, JSON.stringify(c));
    } catch {}
  }

  function wear(o: SavedOutfit) {
    setIncoming({ outfitId: o.id, pick: { ...o.pick, look: o.look }, look: o.look });
    setTab("today");
  }

  const title = tab === "closet" ? "Wardrobe" : "Add clothes"; // Home and Saved have their own headers

  const page = (id: Tab) => (tab === id ? "page-in h-full" : "hidden");
  const slide = { "--from": `${from * 34}px` } as React.CSSProperties;

  return (
    <div className="relative mx-auto flex h-dvh max-w-[520px] flex-col overflow-clip bg-linen">
      <Splash ready={loaded} />
      {greet && dressable && (
        <Greeting
          photo={persona.photo}
          onDress={() => {
            greeted();
            setTab("today");
            setAskTick((n) => n + 1);
          }}
        />
      )}
      {(tab === "closet" || tab === "add") && (
        <header className={`pt-safe shrink-0 ${tab === "closet" ? "bg-white" : ""}`}>
          <p key={title} style={slide} className="page-in px-5 pb-3 pt-5 text-center text-[17px] font-medium text-ink-soft">{title}</p>
        </header>
      )}

      <main className="relative min-h-0 flex-1">
        <div className={page("today")} style={slide}>
          <StyleTab garments={garments} incoming={incoming} micTick={micTick} askTick={askTick} stylist={stylist} onNeedCloset={() => setTab("add")} />
        </div>
        <div className={page("closet")} style={slide}>
          <ClosetTab garments={garments} onChanged={refresh} onAdd={() => setTab("add")} />
        </div>
        <div className={page("add")} style={slide}>
          <AddTab onChanged={refresh} />
        </div>
        <div className={page("looks")} style={slide}>
          <SavedTab garments={garments} active={tab === "looks"} onWear={wear} />
        </div>
        {/* the stylist floats above the navbar; tap to change who dresses you */}
        <button onClick={() => setPicker(true)} aria-label={`Stylist: ${persona.name}. Tap to change`} className="absolute bottom-3 right-4 z-10 flex h-[52px] w-[52px] items-center justify-center overflow-hidden rounded-full border-2 border-white bg-[#fbf8f1] text-[20px] text-[#5e1f2c] shadow-[0_8px_18px_-8px_rgba(40,20,20,.6)] transition-transform active:scale-95">
          {persona.photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={persona.photo} alt="" className="h-full w-full origin-[50%_35%] scale-[1.2] object-cover object-top" />
          ) : (
            persona.name.charAt(0)
          )}
        </button>
      </main>

      {curtain > 0 && tab === "closet" && <Curtains key={curtain} />}

      <NavBar
        tab={tab}
        stylist={persona.name}
        washing={garments.filter((g) => g.in_laundry).length}
        onTab={(t) => {
          if (t === "closet" && tab !== "closet") setCurtain((n) => n + 1);
          setTab(t);
        }}
        onMic={() => {
          setTab("today");
          setMicTick((n) => n + 1);
        }}
      />

      <StylistPicker
        open={picker}
        title="Who dresses you"
        current={stylist}
        onClose={() => setPicker(false)}
        onPick={(c) => {
          chooseStylist(c);
          setTab("today");
          setPicker(false);
        }}
      />
    </div>
  );
}
