"use client";
// "Which playlist?": the popup behind the heart on Home. The playlists are the folders on Saved,
// drawn as the same little wardrobes with their looks showing through the doors.

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { api } from "@/lib/client";
import { holds, type FolderData } from "@/lib/folders";
import type { Garment, SavedOutfit } from "@/lib/types";
import { FolderArt } from "./Folder";
import { GarmentThumb } from "./GarmentThumb";
import { Icon } from "./icons";
import { lookThumbnail } from "./stage/FigureStage";

export function PlaylistPicker({ folders, byId, has, saved, onPick, onCreate, onRemove, onClose }: {
  folders: FolderData[];
  byId: Map<string, Garment>;
  /** Whether this look is already in that playlist. */
  has: (f: FolderData) => boolean;
  saved: boolean;
  onPick: (f: FolderData) => void;
  onCreate: (name: string) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const [name, setName] = useState<string | null>(null); // null until "New playlist" is tapped
  const [kept, setKept] = useState<SavedOutfit[]>([]);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});

  // what is already in each wardrobe, and its picture
  useEffect(() => {
    api<{ outfits: SavedOutfit[] }>("/api/outfits").then((r) => setKept(r.outfits)).catch(() => {});
  }, []);
  useEffect(() => {
    for (const o of kept) lookThumbnail(o.look, byId).then((url) => setThumbs((t) => ({ ...t, [o.id]: url }))).catch(() => {});
  }, [kept, byId]);

  // Escape closes only this, not the card it may be sitting on
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  return createPortal(
    <div className="why-back fixed inset-0 z-[60] flex items-center justify-center bg-ink/35 px-6" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Which playlist?" className="reveal flex max-h-[80dvh] w-full max-w-[340px] flex-col rounded-[28px] bg-snow p-4 shadow-[0_28px_60px_-20px_rgba(40,20,20,.55)]" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-3 pb-2 pl-2">
          <h2 className="voice-sm text-[22px]">Which playlist?</h2>
          <button onClick={onClose} aria-label="Close" className="rounded-full border border-line p-2 text-ink-soft">
            <Icon name="close" size={16} />
          </button>
        </div>

        <ul className="no-scrollbar grid min-h-0 grid-cols-2 gap-x-3 gap-y-3 overflow-y-auto px-0.5 pt-1">
          {folders.map((f) => {
            const looks = kept.filter((o) => holds(f, o, byId));
            const cards = looks.slice(-3).map((o) =>
              thumbs[o.id] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={o.id} src={thumbs[o.id]} alt="" className="h-full w-full object-cover object-top" />
              ) : (
                <GarmentThumb key={o.id} g={byId.get(o.look.top_id)} className="h-full w-full" />
              ),
            );
            return (
              <li key={f.id}>
                <button onClick={() => onPick(f)} aria-pressed={has(f)} aria-label={`${f.name}, ${looks.length} ${looks.length === 1 ? "look" : "looks"}`} className="relative block w-full active:scale-[.96]">
                  <FolderArt folder={f} count={looks.length} cards={cards} />
                  {has(f) && (
                    <span aria-hidden className="absolute -right-1 -top-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-[#5e1f2c] text-[#f7f4ef]">
                      <Icon name="check" size={14} />
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>

        {name === null ? (
          <button onClick={() => setName("")} className="mt-2 flex h-11 shrink-0 items-center justify-center gap-2 rounded-full border border-dashed border-[#5e1f2c]/40 text-[15px] text-[#5e1f2c]">
            <Icon name="plus" size={16} />
            New playlist
          </button>
        ) : (
          <form
            className="mt-2 flex shrink-0 gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (name.trim()) onCreate(name.trim());
            }}
          >
            <input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={24} placeholder="Playlist name" aria-label="Playlist name" className="h-11 min-w-0 flex-1 rounded-full border border-line bg-white px-4 text-[16px] outline-none" />
            <button disabled={!name.trim()} className="h-11 shrink-0 rounded-full bg-[#5e1f2c] px-5 text-[15px] text-[#f7f4ef] disabled:opacity-40">
              Save
            </button>
          </form>
        )}

        {saved && (
          <button onClick={onRemove} className="mt-1 h-10 shrink-0 text-[14px] text-[#b02f6f]">
            Remove from saved
          </button>
        )}
      </div>
    </div>,
    document.body,
  );
}
