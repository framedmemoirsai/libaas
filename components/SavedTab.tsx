"use client";
// Saved looks, filed in folders you can decorate. Fav and Festive fill themselves; any folder takes looks by hand.

import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import type { Garment, Look, SavedOutfit } from "@/lib/types";
import { firstName } from "@/lib/personas";
import { DEFAULT_FOLDERS, isDefault, loadFolders, storeFolders, type FolderData } from "@/lib/folders";
import { tint } from "@/lib/tints";
import { FolderArt } from "./Folder";
import { FolderEditor } from "./FolderEditor";
import { OutfitStudio } from "./OutfitStudio";
import { GarmentThumb } from "./GarmentThumb";
import { Icon } from "./icons";
import { lookThumbnail } from "./stage/FigureStage";

const DRESSY = /gown|lehenga|saree|sari|sherwani|anarkali|kurta|kurti|embroider|sequin|zari/i;
const lookKey = (o: SavedOutfit) => [o.look.top_id, o.look.bottom_id, o.look.layer_id, o.look.shoes_id].join("|");

export function SavedTab({ garments, active, onWear }: { garments: Garment[]; active: boolean; onWear: (o: SavedOutfit) => void }) {
  const [outfits, setOutfits] = useState<SavedOutfit[] | null>(null);
  const [folders, setFolders] = useState<FolderData[]>(DEFAULT_FOLDERS);
  const [open, setOpen] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ folder: FolderData; isNew: boolean } | null>(null);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [studio, setStudio] = useState<string | null>(null);
  const byId = new Map(garments.map((g) => [g.id, g]));

  useEffect(() => setFolders(loadFolders()), []);

  useEffect(() => {
    if (!active) return;
    api<{ outfits: SavedOutfit[] }>("/api/outfits").then((r) => setOutfits(r.outfits)).catch(() => setOutfits([]));
  }, [active]);

  // pictures of each look on the figure, for the cards peeking out of the folders
  useEffect(() => {
    if (!active || !outfits || !garments.length) return;
    const map = new Map(garments.map((g) => [g.id, g]));
    for (const o of outfits) {
      if (!o.saved && !o.worn_on) continue;
      lookThumbnail(o.look, map).then((url) => setThumbs((t) => ({ ...t, [lookKey(o)]: url }))).catch(() => {});
    }
  }, [active, outfits, garments]);

  function keep(next: FolderData[]) {
    setFolders(next);
    storeFolders(next);
  }

  async function unsave(o: SavedOutfit) {
    await api(`/api/outfits/${o.id}`, { method: "PATCH", json: { saved: false } });
    setOutfits((list) => list?.map((x) => (x.id === o.id ? { ...x, saved: false } : x)) ?? null);
  }

  async function swap(o: SavedOutfit, look: Look) {
    const put = (l: Look) => setOutfits((list) => list?.map((x) => (x.id === o.id ? { ...x, look: l } : x)) ?? null);
    put(look);
    try {
      await api(`/api/outfits/${o.id}`, { method: "PATCH", json: { look } });
    } catch (e) {
      put(o.look);
      throw e;
    }
  }
  const takeOut = (f: FolderData, o: SavedOutfit) => (f.id === "fav" && o.saved && !f.add.includes(o.id) ? unsave(o) : toggle(f, o));

  const kept = outfits?.filter((o) => o.saved || o.worn_on) ?? [];
  const dressy = (o: SavedOutfit) =>
    [o.look.top_id, o.look.bottom_id, o.look.layer_id].some((id) => {
      const g = id ? byId.get(id) : null;
      return !!g && DRESSY.test(g.name);
    });
  const fills = (f: FolderData, o: SavedOutfit) => (f.id === "fav" ? o.saved : f.id === "festive" && dressy(o));
  const holds = (f: FolderData, o: SavedOutfit) => f.add.includes(o.id) || (fills(f, o) && !f.drop.includes(o.id));
  const inside = (f: FolderData) => kept.filter((o) => holds(f, o));
  const toggle = (f: FolderData, o: SavedOutfit) => {
    const has = holds(f, o);
    const without = (l: string[]) => l.filter((i) => i !== o.id);
    keep(folders.map((x) => (x.id === f.id ? { ...x, add: has ? without(x.add) : [...without(x.add), o.id], drop: has ? [...without(x.drop), o.id] : without(x.drop) } : x)));
  };
  const shelf = folders.find((f) => f.id === open);
  const shelved = shelf ? inside(shelf) : [];
  const fmt = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  const picture = (o: SavedOutfit) =>
    thumbs[lookKey(o)] ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={thumbs[lookKey(o)]} alt="" className="h-full w-full object-cover object-top" />
    ) : (
      <GarmentThumb g={byId.get(o.look.top_id)} className="h-full w-full" />
    );

  const create = () =>
    setEditing({ isNew: true, folder: { id: `own-${Date.now()}`, name: "", color: "#f3b6c6", pattern: "gloss", stickers: [], strokes: [], add: [], drop: [] } });

  const round = "flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#e6dfd4] bg-[#f7f4ef] shadow-[0_8px_14px_-10px_rgba(60,30,20,.5)]";
  return (
    <div className="studio-wall no-scrollbar h-full overflow-y-auto px-5 pb-24">
      <header className="pt-safe">
        <div className="flex items-center gap-3 pb-5 pt-6">
          {shelf && (
            <button onClick={() => setOpen(null)} aria-label="All folders" className={round}>
              <Icon name="back" size={20} />
            </button>
          )}
          <h1 className={`voice-sm min-w-0 flex-1 truncate ${shelf ? "text-[28px]" : "text-[44px] leading-none"}`}>{shelf ? shelf.name : "Saved"}</h1>
          {shelf ? (
            <button onClick={() => setEditing({ folder: shelf, isNew: false })} className="h-11 shrink-0 rounded-full border border-[#e6dfd4] bg-[#f7f4ef] px-5 text-[14px]">
              Edit
            </button>
          ) : (
            <>
              <span className="text-[15px] text-ink-soft">{folders.length} folders</span>
              <button onClick={create} aria-label="New folder" className={round}>
                <Icon name="plus" size={20} />
              </button>
            </>
          )}
        </div>
      </header>

      {outfits === null && <p className="text-ink-soft">Loading</p>}

      {outfits && !shelf && (
        <ul className="grid grid-cols-2 gap-x-4 gap-y-5">
          {folders.map((f) => {
            const looks = inside(f);
            return (
              <li key={f.id}>
                <button onClick={() => setOpen(f.id)} aria-label={`${f.name}, ${looks.length} looks`} className="block w-full text-left transition-transform active:scale-[.97]">
                  <FolderArt folder={f} count={looks.length} cards={looks.slice(-3).map(picture)} />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {shelf && (
        <>
          {!shelved.length && <p className="text-[15px] text-ink-soft">Nothing in here yet.</p>}
          <ul>
            {shelved.map((o, i) => {
              const missing = [o.look.top_id, o.look.bottom_id, o.look.layer_id, o.look.shoes_id].some((id) => id && !byId.get(id));
              return (
                <li key={o.id} className="mb-4 rounded-[32px] bg-white p-2.5 shadow-[0_16px_32px_-20px_rgba(40,30,60,.55)]">
                  <button onClick={() => setStudio(o.id)} aria-label={`Open ${o.pick.opening_line} in the studio`} className="flex w-full gap-3 rounded-[24px] p-3 text-left" style={{ background: tint(i) }}>
                    <div className="h-36 w-24 shrink-0 overflow-hidden rounded-[18px] bg-white">{picture(o)}</div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[17px] font-bold leading-[21px] text-black">{o.pick.opening_line}</p>
                      <p className="mt-1.5 text-[12px] text-black/60">
                        {o.pick.stylist ? `${firstName(o.pick.stylist)}, ` : ""}
                        {o.worn_on ? `worn ${fmt(o.worn_on)}` : fmt(o.created_at)}
                      </p>
                    </div>
                  </button>
                  <div className="mt-2.5 flex gap-2">
                    <button disabled={missing} onClick={() => onWear(o)} className="h-12 flex-1 rounded-full bg-[#5e1f2c] text-[14px] font-semibold text-[#f7f4ef] disabled:opacity-40">
                      {missing ? "A piece is missing" : "Wear it again"}
                    </button>
                    <button onClick={() => takeOut(shelf, o)} className="h-12 rounded-full bg-linen px-5 text-[13px] font-semibold">
                      Take out
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          {kept.some((o) => !holds(shelf, o)) && (
            <section className="mt-5">
              <h2 className="text-[14px] font-semibold">Add looks</h2>
              <ul className="mt-2 flex flex-wrap gap-3">
                {kept.filter((o) => !holds(shelf, o)).map((o) => (
                  <li key={o.id}>
                    <button onClick={() => toggle(shelf, o)} aria-label={`Add to ${shelf.name}: ${o.pick.opening_line}`} className="relative block h-28 w-20 overflow-hidden rounded-2xl bg-white shadow-sm">
                      {picture(o)}
                      <span className="absolute bottom-1.5 right-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-ink text-white">
                        <Icon name="plus" size={15} />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {!kept.length && <p className="mt-2 text-[14px] text-ink-soft">Tap the heart on Home to save a look first.</p>}
        </>
      )}

      {studio && shelf && outfits?.some((o) => o.id === studio) && (() => {
        const o = outfits.find((x) => x.id === studio)!;
        return (
          <OutfitStudio
            key={o.id}
            outfit={o}
            garments={garments}
            onClose={() => setStudio(null)}
            onWear={() => (setStudio(null), onWear(o))}
            onTakeOut={() => (setStudio(null), takeOut(shelf, o))}
            onSwap={(look) => swap(o, look)}
          />
        );
      })()}

      {editing && (
        <FolderEditor
          folder={editing.folder}
          count={inside(editing.folder).length}
          cards={inside(editing.folder).slice(-3).map(picture)}
          isNew={editing.isNew}
          canDelete={!editing.isNew && !isDefault(editing.folder.id)}
          onCancel={() => setEditing(null)}
          onDone={(f) => {
            keep(editing.isNew ? [...folders, f] : folders.map((x) => (x.id === f.id ? f : x)));
            setEditing(null);
          }}
          onDelete={() => {
            keep(folders.filter((x) => x.id !== editing.folder.id));
            setEditing(null);
            setOpen(null);
          }}
        />
      )}
    </div>
  );
}
