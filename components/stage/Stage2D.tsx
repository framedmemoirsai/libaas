"use client";
import type { Garment, Look } from "@/lib/types";
import { GarmentThumb } from "../GarmentThumb";
import type { StageSlot } from "./layout";

/**
 * The 2D stage: a fixed, front-facing flat-lay of the current look.
 * Tap any slot to swap from the clean closet. (The 3D stage can replace this
 * component later; it only needs `look`, `byId` and `onSlot`.)
 */
export function Stage2D({
  look,
  byId,
  loading,
  onSlot,
}: {
  look: Look | null;
  byId: Map<string, Garment>;
  loading: boolean;
  onSlot: (slot: StageSlot) => void;
}) {
  const g = (id: string | null | undefined) => (id ? byId.get(id) : undefined);
  const acc = (look?.accessory_ids ?? []).map((id) => byId.get(id)).filter(Boolean) as Garment[];

  const Tile = ({ slot, garment, className, label }: { slot: StageSlot; garment?: Garment; className: string; label: string }) => (
    <button
      onClick={() => onSlot(slot)}
      className={`group relative overflow-hidden rounded-2xl text-left shadow-[0_1px_0_rgba(0,0,0,.04),0_8px_24px_-12px_rgba(60,40,10,.25)] transition active:scale-[.98] ${className} ${loading ? "shimmer" : ""}`}
      aria-label={garment ? `${label}: ${garment.name}. Tap to swap` : `${label}: empty. Tap to choose`}
    >
      <GarmentThumb g={garment ?? null} className="h-full w-full rounded-2xl" />
      <span className="absolute left-2 top-2 rounded-full bg-card/85 px-2 py-0.5 text-[11px] font-semibold text-ink-soft backdrop-blur">
        {label}
      </span>
      {garment && (
        <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/45 to-transparent px-2.5 pb-2 pt-6 text-[12px] font-medium text-white">
          {garment.name}
        </span>
      )}
    </button>
  );

  return (
    <div className="mx-auto grid h-full w-full max-w-[420px] grid-cols-[1fr_.66fr] grid-rows-[1.1fr_1.15fr_.62fr] gap-2.5 px-4 pb-10 pt-14">
      <Tile slot="top" garment={g(look?.top_id)} label="Top" className="col-start-1 row-start-1" />
      <Tile slot="layer" garment={g(look?.layer_id)} label="Layer" className="col-start-2 row-start-1" />
      <Tile slot="bottom" garment={g(look?.bottom_id)} label="Bottom" className="col-start-1 row-start-2" />
      <button
        onClick={() => onSlot("accessory")}
        className={`col-start-2 row-start-2 grid grid-cols-2 content-start gap-1.5 rounded-2xl border border-line bg-snow p-2 text-left ${loading ? "shimmer" : ""}`}
        aria-label="Accessories. Tap to choose"
      >
        <span className="col-span-2 text-[11px] font-semibold text-ink-soft">Finish</span>
        {acc.length ? (
          acc.map((a) => <GarmentThumb key={a.id} g={a} className="aspect-square w-full rounded-lg" />)
        ) : (
          <span className="col-span-2 text-[12px] leading-snug text-ink-soft">Watch, belt, scarf…</span>
        )}
      </button>
      <Tile slot="shoes" garment={g(look?.shoes_id)} label="Shoes" className="col-span-2 row-start-3" />
    </div>
  );
}
