"use client";
// Decorate a folder: stick things on it, draw on it, rename and recolour it.

import { createPortal } from "react-dom";
import { useRef, useState } from "react";
import { place, VIBES, type FolderData, type Pattern, type Sticker } from "@/lib/folders";
import { FolderArt, StickerArt, STICKERS } from "./Folder";
import { inkOn } from "@/lib/client";
import { Icon } from "./icons";

const COLORS = ["#f3b6c6", "#f6d8a8", "#f5e6a3", "#b9ceb0", "#b8d8ea", "#c9b6e8", "#d23c68", "#9d2f45", "#c4643f", "#4f7a5a", "#33415f", "#e8dcc3"];
const PENS = ["#ffffff", "#141414", "#ffe27a", "#ff4d6d", "#52d6f4", "#8be28b"];
const PATTERNS: [Pattern, string][] = [["gloss", "Plain"], ["envelope", "Envelope"], ["sequins", "Sequins"], ["gingham", "Gingham"], ["stripes", "Stripes"]];
type Tool = "vibes" | "stickers" | "doodle" | "colour";
const TOOLS: [Tool, string][] = [["vibes", "Vibes"], ["stickers", "Stickers"], ["doodle", "Draw"], ["colour", "Colour"]];

export function FolderEditor({ folder, count, cards, isNew, canDelete, onDone, onCancel, onDelete }: {
  folder: FolderData;
  count: number;
  cards: React.ReactNode[];
  isNew: boolean;
  canDelete: boolean;
  onDone: (f: FolderData) => void;
  onCancel: () => void;
  onDelete: () => void;
}) {
  const [draft, setDraft] = useState(folder);
  const [tool, setTool] = useState<Tool>(isNew ? "vibes" : "stickers");
  const [sel, setSel] = useState<string | null>(null);
  const [pen, setPen] = useState(PENS[0]);
  const [thick, setThick] = useState(3);
  const drag = useRef<{ id: string | null; dx: number; dy: number } | null>(null);
  const picked = draft.stickers.find((s) => s.id === sel);

  const change = (p: Partial<FolderData>) => setDraft((d) => ({ ...d, ...p }));
  const move = (id: string, p: Partial<Sticker>) => setDraft((d) => ({ ...d, stickers: d.stickers.map((s) => (s.id === id ? { ...s, ...p } : s)) }));
  const clamp = (v: number, hi: number) => Math.max(4, Math.min(hi - 4, v));

  function point(e: React.PointerEvent) {
    const b = e.currentTarget.getBoundingClientRect();
    const k = 160 / b.width;
    return [Math.round((e.clientX - b.left) * k * 10) / 10, Math.round((e.clientY - b.top) * k * 10) / 10];
  }
  function down(e: React.PointerEvent) {
    e.currentTarget.setPointerCapture(e.pointerId);
    const [x, y] = point(e);
    if (tool === "doodle") {
      drag.current = { id: null, dx: 0, dy: 0 };
      setDraft((d) => ({ ...d, strokes: [...d.strokes, { c: pen, w: thick, p: [x, y] }] }));
      return;
    }
    const hit = [...draft.stickers].reverse().find((s) => Math.hypot(s.x - x, s.y - y) < 13 * s.s);
    setSel(hit?.id ?? null);
    drag.current = hit ? { id: hit.id, dx: hit.x - x, dy: hit.y - y } : null;
    if (hit) setTool("stickers");
  }
  function drawOrDrag(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    const [x, y] = point(e);
    if (d.id) move(d.id, { x: clamp(x + d.dx, 160), y: clamp(y + d.dy, 140) });
    else setDraft((f) => ({ ...f, strokes: f.strokes.map((s, i) => (i === f.strokes.length - 1 ? { ...s, p: [...s.p, x, y] } : s)) }));
  }

  const chip = (on: boolean) => `rounded-full px-3.5 py-2 text-[13px] transition-colors ${on ? "bg-ink text-snow" : "bg-[#f3efe9] text-ink"}`;
  const ring = (on: boolean) => (on ? "0 0 0 2px #fff, 0 0 0 4px #141414" : "0 3px 8px -4px rgba(0,0,0,.35)");
  return createPortal(
    <div role="dialog" aria-label={isNew ? "New folder" : "Edit folder"} className="fixed inset-0 z-50 mx-auto flex max-w-[520px] flex-col" style={{ background: `color-mix(in srgb, ${draft.color} 22%, #fbf7f1)` }}>
      <div className="mt-3 flex items-center justify-between px-5">
        <button onClick={onCancel} aria-label="Cancel" className="flex h-11 w-11 items-center justify-center rounded-full bg-white/80">
          <Icon name="close" size={18} />
        </button>
        <p className="text-[14px] text-ink-soft">{isNew ? "New folder" : "Edit folder"}</p>
        <button onClick={() => onDone({ ...draft, name: draft.name.trim() || "Untitled" })} className="h-11 rounded-full bg-ink px-6 text-[14px] text-snow">Done</button>
      </div>

      <input value={draft.name} onChange={(e) => change({ name: e.target.value })} aria-label="Folder name" placeholder="Name it" maxLength={24} className="voice-sm mx-auto mt-2 w-[85%] shrink-0 border-b border-dashed border-black/25 bg-transparent pb-1 text-center text-[28px] outline-none placeholder:text-black/30 focus:border-ink" />

      {/* the craft table: a dotted sheet with the folder on it */}
      <div className="flex min-h-0 flex-1 items-center justify-center py-3" style={{ backgroundImage: "radial-gradient(rgba(60,40,20,.13) 1.2px, transparent 1.3px)", backgroundSize: "18px 18px" }}>
        <div onPointerDown={down} onPointerMove={drawOrDrag} onPointerUp={() => (drag.current = null)} onPointerCancel={() => (drag.current = null)} className="w-[82%] max-w-[min(340px,36dvh)] touch-none select-none" aria-label="Folder cover">
          <FolderArt folder={draft} count={count} cards={cards} selected={tool === "stickers" ? sel : null} />
        </div>
      </div>

      {/* the tray */}
      <div className="flex h-[318px] max-h-[46dvh] shrink-0 flex-col rounded-t-[32px] bg-white px-4 pt-3 shadow-[0_-14px_36px_-22px_rgba(60,40,20,.55)]">
        <div className="flex gap-1 rounded-full bg-[#f3efe9] p-1" role="tablist">
          {TOOLS.map(([t, label]) => (
            <button key={t} role="tab" aria-selected={tool === t} onClick={() => setTool(t)} className={`flex-1 rounded-full py-2 text-[13px] ${tool === t ? "bg-white font-semibold shadow-sm" : "text-ink-soft"}`}>
              {label}
            </button>
          ))}
        </div>

        <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-1 pb-6 pt-3">
          {tool === "vibes" && (
            <div className="grid grid-cols-3 gap-x-3 gap-y-2">
              {VIBES.map((v) => {
                const look: FolderData = { ...draft, id: v.name, name: "", color: v.color, pattern: v.pattern, stickers: place(v.name, v.stickers), strokes: [] };
                return (
                  <button key={v.name} aria-label={`${v.name} vibe`} onClick={() => (change({ color: v.color, pattern: v.pattern, stickers: place(`v${Date.now()}`, v.stickers), name: isNew && (!draft.name || VIBES.some((x) => x.name === draft.name)) ? v.name : draft.name }), setSel(null))} className="text-center active:scale-95">
                    {/* the sample carries no words of its own */}
                    <span className="block [&_span]:text-transparent">
                      <FolderArt folder={look} count={0} cards={[]} />
                    </span>
                    <span className="mt-1 block text-[12px]">{v.name}</span>
                  </button>
                );
              })}
            </div>
          )}

          {tool === "stickers" && (
            <>
              {picked ? (
                <div className="mb-3 flex flex-wrap justify-center gap-2">
                  <button onClick={() => move(picked.id, { s: Math.max(0.7, picked.s - 0.25) })} className={chip(false)}>Smaller</button>
                  <button onClick={() => move(picked.id, { s: Math.min(3.5, picked.s + 0.25) })} className={chip(false)}>Bigger</button>
                  <button onClick={() => move(picked.id, { r: (picked.r + 20) % 360 })} className={chip(false)}>Turn</button>
                  <button onClick={() => (change({ stickers: draft.stickers.filter((s) => s.id !== picked.id) }), setSel(null))} className={chip(false)}>Remove</button>
                </div>
              ) : (
                <p className="mb-3 text-center text-[13px] text-ink-soft">Tap to stick, then drag it into place.</p>
              )}
              <div className="grid grid-cols-6 gap-2">
                {STICKERS.map((kind) => (
                  <button
                    key={kind}
                    aria-label={`Add ${kind} sticker`}
                    onClick={() => {
                      const n = draft.stickers.length;
                      const s: Sticker = { id: `s${Date.now()}`, kind, x: 60 + ((n * 23) % 60), y: 80 + ((n * 11) % 30), s: 1.5, r: (n % 3) * 8 - 8 };
                      change({ stickers: [...draft.stickers, s] });
                      setSel(s.id);
                    }}
                    className="flex aspect-square items-center justify-center rounded-2xl bg-[#f3efe9] active:scale-90"
                  >
                    <svg viewBox="-2 -2 28 28" className="h-9 w-9 drop-shadow"><StickerArt kind={kind} /></svg>
                  </button>
                ))}
              </div>
            </>
          )}

          {tool === "doodle" && (
            <>
              <p className="text-center text-[13px] text-ink-soft">Draw on the folder with your finger.</p>
              <div className="mt-3 flex justify-center gap-3">
                {PENS.map((c) => (
                  <button key={c} aria-label={`Pen colour ${c}`} aria-pressed={pen === c} onClick={() => setPen(c)} className="h-10 w-10 rounded-full border border-black/10" style={{ background: c, boxShadow: ring(pen === c) }} />
                ))}
              </div>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {[["Fine", 1.5], ["Medium", 3], ["Bold", 6]].map(([label, w]) => (
                  <button key={label} aria-pressed={thick === w} onClick={() => setThick(w as number)} className={chip(thick === w)}>{label}</button>
                ))}
                <button disabled={!draft.strokes.length} onClick={() => change({ strokes: draft.strokes.slice(0, -1) })} className={`${chip(false)} disabled:opacity-40`}>Undo</button>
                <button disabled={!draft.strokes.length} onClick={() => change({ strokes: [] })} className={`${chip(false)} disabled:opacity-40`}>Clear</button>
              </div>
            </>
          )}

          {tool === "colour" && (
            <>
              <div className="grid grid-cols-6 justify-items-center gap-3 pt-1">
                {COLORS.map((c) => (
                  <button key={c} aria-label={`Folder colour ${c}`} aria-pressed={draft.color === c} onClick={() => change({ color: c })} className="h-10 w-10 rounded-full" style={{ background: c, color: inkOn(c), boxShadow: ring(draft.color === c) }} />
                ))}
              </div>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {PATTERNS.map(([p, label]) => (
                  <button key={p} aria-pressed={draft.pattern === p} onClick={() => change({ pattern: p })} className={chip(draft.pattern === p)}>{label}</button>
                ))}
              </div>
              {canDelete && (
                <button onClick={onDelete} className="mx-auto mt-4 flex items-center gap-2 text-[13px] text-danger">
                  <Icon name="trash" size={16} /> Delete folder (looks stay saved)
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
