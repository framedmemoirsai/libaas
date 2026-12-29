"use client";
// Today: the stylist dresses the mannequin, says why, and you can ask again.
// Tapping a garment asks for another in that slot; the dial can also pick pieces by hand.

import { useEffect, useMemo, useRef, useState } from "react";
import { api, photoUrl } from "@/lib/client";
import type { Garment, Look, OutfitPick, SavedOutfit } from "@/lib/types";
import { firstName, resolvePersona, type StylistChoice } from "@/lib/personas";
import { LogoHeader } from "./LogoHeader";
import { Icon } from "./icons";
import { WhyButton } from "./WhyButton";
import { BrandIcon } from "./BrandIcons";
import { WhyCard } from "./WhyCard";
import { FigureStage } from "./stage/FigureStage";
import { POSES } from "./stage/pose";
import { PlaylistPicker } from "./PlaylistPicker";
import { DEFAULT_FOLDERS, file, holds, loadFolders, newFolder, storeFolders, VIBES as FOLDER_LOOKS, type FolderData } from "@/lib/folders";
import { LookDial, type CarouselLook } from "./LookDial";
import type { StageSlot } from "./stage/layout";
import { StylistPicker } from "./StylistPicker";
import { AskPanel } from "./AskPanel";
import { useVoice } from "@/lib/voice";
import { dayKey, plannedFor } from "@/lib/plan";

export interface LoadedOutfit {
  outfitId: string;
  pick: OutfitPick;
  look: Look;
}

/** A look mixed by hand that hasn't been stored yet. */
const MIX = "mix";
const DIAL = [["looks", "Looks"], ["top", "Tops"], ["bottom", "Bottoms"], ["shoes", "Shoes"]] as const;

type StyleResponse = { pick: OutfitPick; outfit_id: string; fallback: boolean; offline?: boolean };

const SLOT_WORD: Record<StageSlot, string> = { top: "top", bottom: "bottoms", layer: "layer", shoes: "shoes", accessory: "accessories" };
const OPINION_PROMPT = "Give me your honest opinion of the look on the stage. Keep what you would keep, change only what you would change, and tell me why.";

/** Same outfit id updates in place; new ones go to the end. */
function mergeLooks(now: CarouselLook[], add: CarouselLook[]) {
  const next = [...now];
  for (const l of add) {
    const i = next.findIndex((x) => x.outfitId === l.outfitId);
    if (i >= 0) next[i] = l;
    else next.push(l);
  }
  return next;
}

export function StyleTab({
  garments,
  incoming,
  micTick,
  askTick,
  stylist,
  onNeedCloset,
}: {
  garments: Garment[];
  incoming: LoadedOutfit | null;
  micTick: number;
  /** Opens the questions without listening. */
  askTick: number;
  stylist: StylistChoice;
  onNeedCloset: () => void;
}) {
  const byId = useMemo(() => new Map(garments.map((g) => [g.id, g])), [garments]);
  const persona = resolvePersona(stylist);
  const [pick, setPick] = useState<OutfitPick | null>(null);
  const [look, setLook] = useState<Look | null>(null);
  const [outfitId, setOutfitId] = useState<string | null>(null);
  const [history, setHistory] = useState<{ request: string; pick: OutfitPick }[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const [fallback, setFallback] = useState(false);
  const [offline, setOffline] = useState(false); // no key, so the app matched the pick itself
  const [opinion, setOpinion] = useState(false);
  const autoDressed = useRef(false);
  const [looks, setLooks] = useState<CarouselLook[]>([]);
  const [dial, setDial] = useState<(typeof DIAL)[number][0]>("looks"); // what the dial is turning through
  const [asking, setAsking] = useState(false);
  const [asked, setAsked] = useState(""); // what the person last told the stylist
  const [draft, setDraft] = useState(""); // the description being written
  const [pose, setPose] = useState(0); // how the mannequin stands
  const [picking, setPicking] = useState(false); // the "which playlist?" popup
  const [folders, setFolders] = useState<FolderData[]>(DEFAULT_FOLDERS);
  const [toast, setToast] = useState("");
  // what you say adds to what you've already written or tapped
  const voice = useVoice((said) => ask([draft.trim(), said].filter(Boolean).join(", ")));

  useEffect(() => {
    if (!askTick) return;
    setOpen(false);
    setAsking(true);
  }, [askTick]);

  // the orb in the navbar
  useEffect(() => {
    if (!micTick) return;
    setOpen(false);
    setAsking(true);
    voice.start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [micTick]);

  function ask(text: string) {
    voice.stop(false);
    setAsking(false);
    setDraft("");
    setAsked(text);
    dress(text, stylist, true);
  }

  // A new stylist restyles you their way, and answers in their own voice.
  const dressedBy = useRef(persona.id);
  useEffect(() => {
    if (dressedBy.current === persona.id) return;
    dressedBy.current = persona.id;
    if (!enough) return;
    const text = "Style me your way for today.";
    setAsked(text);
    dress(text);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [persona.id]);

  const enough = garments.filter((g) => !g.in_laundry && g.category === "top").length > 0 && garments.filter((g) => !g.in_laundry && g.category === "bottom").length > 0;

  // Looks from earlier visits fill the dial.
  useEffect(() => {
    api<{ outfits: SavedOutfit[] }>("/api/outfits")
      .then((r) => setLooks((now) => mergeLooks(now, r.outfits.slice(0, 8).map((o) => ({ outfitId: o.id, pick: { ...o.pick, look: o.look }, saved: o.saved })))))
      .catch(() => {});
  }, []);

  // Whatever is on the figure is on the dial, in the order it was first seen.
  useEffect(() => {
    if (pick && look && outfitId) setLooks((now) => mergeLooks(now, [{ outfitId, pick: { ...pick, look }, saved }]));
  }, [pick, look, outfitId, saved]);

  /** The outfit planned for today in the studio, as it stands now. */
  async function showPlanned() {
    const r = await api<{ outfits: SavedOutfit[] }>("/api/outfits").catch(() => null);
    const o = r?.outfits.find((x) => x.id === plannedFor(dayKey(new Date())));
    if (!o) return start();
    show({ outfitId: o.id, pick: { ...o.pick, look: o.look }, saved: o.saved });
  }

  function show(l: CarouselLook) {
    setAsked("");
    setPick(l.pick);
    setLook(l.pick.look);
    setOutfitId(l.outfitId);
    setSaved(l.saved);
    setError("");
  }

  // A look opened from Saved
  useEffect(() => {
    if (!incoming) return;
    setPick(incoming.pick);
    setLook(incoming.look);
    setOutfitId(incoming.outfitId);
    setSaved(true);
    setOpen(false);
  }, [incoming]);

  /** What the figure wears before anyone asks: the gown, the wardrobe's showpiece. Without one,
   *  the stylist picks. */
  function start() {
    const clean = garments.filter((g) => !g.in_laundry);
    const gown = clean.find((g) => g.category === "top" && g.fit?.cut === "gown");
    if (!gown) return void dress();
    const shoes = clean.filter((g) => g.category === "shoes").sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0];
    const next: Look = { top_id: gown.id, bottom_id: "", layer_id: null, shoes_id: shoes?.id ?? null, accessory_ids: [] };
    const opening: OutfitPick = { mode: "outfit_pick", opening_line: `Start with your ${gown.name}.`, look: next, backup_swap: null, why_it_works: "A gown is a whole outfit on its own.", finish_tip: "Keep the jewellery to one piece and let the gown move.", follow_up_question: null, closet_wish: null };
    setPick(opening);
    setLook(next);
    setOutfitId(MIX);
    // first on the dial too, ahead of looks from earlier visits
    setLooks((now) => [{ outfitId: MIX, pick: opening, saved: false }, ...now.filter((l) => l.outfitId !== MIX)]);
  }

  // The app opens on today's plan if there is one, otherwise on the gown. It asks the stylist only
  // when you do.
  useEffect(() => {
    if (autoDressed.current || !enough || pick || incoming) return;
    autoDressed.current = true;
    if (plannedFor(dayKey(new Date()))) void showPlanned();
    else start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enough]);

  const laundryClash = look
    ? [look.top_id, look.bottom_id, look.layer_id, look.shoes_id, ...look.accessory_ids].some((id) => id && (!byId.get(id) || byId.get(id)!.in_laundry))
    : false;

  async function dress(text?: string, who: StylistChoice = stylist, explain = false) {
    const request = (text ?? "").trim();
    setLoading(true);
    setError("");
    try {
      const res = await api<StyleResponse>("/api/style", {
        method: "POST",
        json: { occasion: "", vibe: "", message: request, history, currentLook: look, stylist: who },
      });
      setPick(res.pick);
      setLook(res.pick.look);
      setOutfitId(res.outfit_id);
      setFallback(res.fallback);
      setOffline(!!res.offline);
      if (explain) setOpen(true); // you described it: show what was suggested and why
      setSaved(false);
        setHistory((h) => [...h, { request: request || "Dress me for today.", pick: res.pick }].slice(-4));
    } catch (e) {
      const err = e as Error & { data?: { needs_closet?: boolean } };
      setError(err.message);
      if (err.data?.needs_closet) onNeedCloset();
    } finally {
      setLoading(false);
    }
  }

  function again() {
    dress(pick ? "Dress me again: a different look from the ones you've shown, same day and weather. Tell me what's new about it and which 2026 trend it leans on." : "");
  }

  function another(slot: StageSlot) {
    if (!look) return again();
    dress(`Keep this look but give me different ${SLOT_WORD[slot]}. Change nothing else unless the new piece needs it.`);
  }

  async function persistLook(next: Look, extra: { saved?: boolean } = {}, id = outfitId) {
    if (!id || id === MIX) return; // a mix is stored only once it is saved or worn
    await api(`/api/outfits/${id}`, { method: "PATCH", json: { look: next, ...extra } }).catch((e) => setError(e.message));
  }

  /** The id to save against; a hand-mixed look becomes a new outfit of its own first. */
  async function stored() {
    if (outfitId !== MIX) return outfitId;
    const r = await api<{ id: string }>("/api/outfits", { method: "POST", json: { look } }).catch((e) => (setError(e.message), null));
    if (!r) return null;
    setOutfitId(r.id);
    setLooks((now) => now.filter((l) => l.outfitId !== MIX));
    return r.id;
  }

  /** Puts one piece on the figure. A gown is worn alone, and anything else needs both halves. */
  function wearPiece(pieceId: string) {
    const g = byId.get(pieceId);
    if (!g || !look) return;
    const gown = (id: string) => byId.get(id)?.fit?.cut === "gown";
    const newest = (category: Garment["category"], but: (x: Garment) => boolean = () => false) =>
      garments.filter((x) => x.category === category && !x.in_laundry && !but(x)).sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0]?.id;
    const next: Look = { ...look, [`${g.category}_id`]: g.id };
    if (g.category === "bottom" && gown(next.top_id)) next.top_id = newest("top", (x) => x.fit?.cut === "gown") ?? next.top_id;
    next.bottom_id = gown(next.top_id) ? "" : next.bottom_id || (newest("bottom") ?? "");
    setPick({ mode: "outfit_pick", opening_line: "Your own mix.", look: next, backup_swap: null, why_it_works: "You put this one together yourself.", finish_tip: "Check the hem is even before you step out.", follow_up_question: null, closet_wish: null });
    setLook(next);
    setOutfitId(MIX);
    setSaved(false);
    setFallback(false);
    setError("");
    setAsked("");
  }

  function applyBackup() {
    if (!pick?.backup_swap || !look) return;
    const { slot, garment_id } = pick.backup_swap;
    const prev = look[`${slot}_id` as const];
    const next = { ...look, [`${slot}_id`]: garment_id } as Look;
    setLook(next);
    setPick({ ...pick, backup_swap: prev ? { slot, garment_id: prev } : null });
    persistLook(next);
  }

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  /** The heart asks which playlist, whether or not the look is kept already. */
  function openPlaylists() {
    if (!outfitId || !look) return;
    setFolders(loadFolders());
    setPicking(true);
  }

  function keepFolders(next: FolderData[]) {
    setFolders(next);
    storeFolders(next);
  }

  /** Keeps or lets go of the look on the figure, and says which id it is kept under. */
  async function setKept(v: boolean) {
    if (!look) return null;
    setSaved(v);
    const id = await stored();
    if (id) await persistLook(look, { saved: v }, id);
    return id;
  }

  const inPlaylist = (f: FolderData) => saved && !!outfitId && !!look && holds(f, { id: outfitId, saved, look }, byId);

  function removeSaved() {
    setPicking(false);
    keepFolders(folders.map((f) => ({ ...f, add: f.add.filter((i) => i !== outfitId) })));
    void setKept(false);
    setToast("Removed from saved");
  }

  async function choosePlaylist(f: FolderData) {
    if (inPlaylist(f)) {
      if (f.id === "fav") return removeSaved(); // Fav is every saved look
      return keepFolders(file(folders, f.id, outfitId!, false));
    }
    setPicking(false);
    const id = await setKept(true);
    if (!id) return;
    keepFolders(file(folders, f.id, id, true));
    setToast(`Saved to ${f.name}`);
  }

  async function createPlaylist(name: string) {
    setPicking(false);
    const id = await setKept(true);
    if (!id) return;
    keepFolders([...folders, { ...newFolder(name, FOLDER_LOOKS[folders.length % FOLDER_LOOKS.length].color), add: [id] }]);
    setToast(`Saved to ${name}`);
  }

  const first = firstName(persona.name);
  const caption = loading
    ? "Changing your look"
    : error || (!enough ? "Add a shirt and some trousers to begin." : asked ? `You: “${asked}”` : pick?.opening_line ?? "");

  const backup = pick?.backup_swap ? byId.get(pick.backup_swap.garment_id) : undefined;
  const at = looks.findIndex((l) => l.outfitId === outfitId);
  const square = "glass flex h-11 w-11 items-center justify-center rounded-2xl disabled:opacity-40";
  const layered = look?.layer_id ? true : false;
  const spare = garments.find((g) => g.category === "layer" && !g.in_laundry);

  function toggleLayer() {
    if (!look) return;
    const earlier = looks[at]?.pick.look.layer_id;
    const next = { ...look, layer_id: layered ? null : (earlier ?? spare?.id ?? null) };
    setLook(next);
    persistLook(next);
  }

  // with a category chosen, the dial carries that kind of clothing instead of whole looks
  const pieces: CarouselLook[] =
    dial === "looks" || !pick || !look
      ? []
      : garments
          .filter((g) => g.category === dial && !g.in_laundry)
          .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
          .map((g) => ({ outfitId: g.id, pick, saved: false, label: g.name, image: g.has_photo ? photoUrl(g) : "" }));

  return (
    <div className="pt-safe relative flex h-full flex-col">
      <LogoHeader />
      <p key={caption} className="reveal relative z-10 mx-auto mt-2 line-clamp-2 min-h-[36px] max-w-[270px] shrink-0 text-center text-[13px] leading-[18px] text-ink-soft" aria-live="polite">
        {caption}
      </p>

      <div className="relative min-h-0 flex-1">
        <div className="pointer-events-none absolute inset-x-0 -top-64 bottom-[78px]" aria-hidden>
          <div className="studio-wall absolute inset-0" />
          <div className="studio-light" />
        </div>
        <div className="studio-floor pointer-events-none absolute inset-x-0 -bottom-[270px] h-[350px]" aria-hidden />
        <FigureStage look={look} byId={byId} loading={loading} pose={pose} onSlot={(s) => (loading ? undefined : another(s))} />

        {toast && (
          <p role="status" className="glass reveal absolute left-1/2 top-3 z-10 -translate-x-1/2 whitespace-nowrap rounded-full px-4 py-1.5 text-[14px]">
            {toast}
          </p>
        )}
        <button onClick={() => setPose((p) => (p + 1) % POSES.length)} aria-label={`Pose: ${POSES[pose].name}. Tap for the next one`} className={`${square} absolute right-5 top-[60px]`}>
          <Icon name="pose" size={23} />
        </button>
        <button onClick={openPlaylists} disabled={!outfitId} aria-label={saved ? "Saved. Change playlists" : "Save this look"} aria-pressed={saved} className={`${square} absolute right-5 top-2`}>
          <BrandIcon key={String(saved)} name="saved" size={23} on={saved} className={saved ? "pop text-[#e8494a]" : ""} />
        </button>
        {asked && pick && !loading && !error && (
          <div role="status" className="reveal absolute bottom-2 left-3 right-[84px] rounded-3xl border border-black/5 bg-white/95 p-3 pr-9 shadow-[0_12px_28px_-16px_rgba(10,30,60,.6)]">
            <p className="text-[11px] font-bold" style={{ color: persona.color }}>{offline ? `In ${first}’s style` : `${first}, AI stylist`}</p>
            <p className="mt-0.5 text-[13px] font-medium leading-[17px]">{pick.opening_line}</p>
            <WhyButton onClick={() => setOpen(true)} size={36} className="relative mt-2" />
            <button onClick={() => setAsked("")} aria-label="Close answer" className="absolute right-2 top-2 rounded-full p-1 text-ink-soft">
              <Icon name="close" size={14} />
            </button>
          </div>
        )}
      </div>

      <section className="relative z-10 shrink-0">
        {pick && (
          <div className="relative z-10 flex justify-center gap-1.5 pb-1" role="group" aria-label="What the dial shows">
            {DIAL.map(([id, label]) => (
              <button key={id} onClick={() => setDial(id)} aria-pressed={dial === id} className={`rounded-full px-3 py-1 text-[13px] lowercase ${dial === id ? "bg-[#5e1f2c] text-[#f7f4ef]" : "border border-[#e6dfd4] bg-white/80 text-ink"}`}>
                {label}
              </button>
            ))}
          </div>
        )}
        <div className="looks-row">
        {dial === "looks" ? (
          <LookDial key="looks" looks={looks} current={outfitId} byId={byId} onPick={show} layered={layered} canLayer={layered || !!spare} onToggleLayer={toggleLayer} />
        ) : (
          <LookDial key={dial} looks={pieces} current={look?.[`${dial}_id`] || null} byId={byId} onPick={(l) => wearPiece(l.outfitId)} layered={false} canLayer={false} onToggleLayer={toggleLayer} />
        )}
        </div>
        {!enough ? (
          <div className="flex justify-center px-5 pb-4">
            <button onClick={onNeedCloset} className="glass h-12 rounded-full px-6 text-[16px] font-medium">Add clothes</button>
          </div>
        ) : !pick && !loading && error ? (
          <div className="flex justify-center px-5 pb-4">
            <button onClick={() => again()} className="glass h-12 rounded-full px-6 text-[16px] font-medium">Try again</button>
          </div>
        ) : (
          <div className="h-3" />
        )}
      </section>

      {picking && <PlaylistPicker folders={folders} byId={byId} has={inPlaylist} saved={saved} onPick={choosePlaylist} onCreate={createPlaylist} onRemove={removeSaved} onClose={() => setPicking(false)} />}

      {pick && look && (
        <WhyCard
          open={open}
          onClose={() => setOpen(false)}
          photo={persona.photo}
          pick={pick}
          byline={offline || !pick.stylist ? `in ${first}’s style` : `${first}, AI stylist`}
          note={fallback ? (offline ? `Matched from ${first}’s style notes by the app.` : `${first} couldn’t be reached, so this is a safe pick from your clean clothes.`) : undefined}
          saved={saved}
          onSave={openPlaylists}
          onOpinion={() => {
            setOpen(false);
            setOpinion(true);
          }}
          onAsk={() => {
            setOpen(false);
            setAsking(true);
          }}
        >
          {laundryClash && <p className="mt-2 font-body text-[13px] text-[#b02f6f]">A piece in this look is in the wash.</p>}
          {backup && pick.backup_swap && (
            <button onClick={applyBackup} className="mx-auto mt-3 block max-w-full truncate font-body text-[13px] text-[#4a3fb8] underline decoration-[#7a70eb]/50 underline-offset-4">
              Or try the {backup.name}
            </button>
          )}
        </WhyCard>
      )}

      <AskPanel
        open={asking}
        name={first}
        garments={garments}
        badge={persona.photo}
        draft={draft}
        onDraft={setDraft}
        listening={voice.listening}
        heard={voice.heard}
        problem={voice.problem}
        onMic={voice.start}
        onStop={() => voice.stop(true)}
        onAsk={ask}
        onClose={() => {
          voice.stop(false);
          setAsking(false);
        }}
      />

      <StylistPicker
        open={opinion}
        title="Who should weigh in"
        current={stylist}
        excludeId={"id" in stylist ? stylist.id : undefined}
        onClose={() => setOpinion(false)}
        onPick={(c) => {
          setOpinion(false);
          if (look) dress(OPINION_PROMPT, c);
        }}
      />
    </div>
  );
}
