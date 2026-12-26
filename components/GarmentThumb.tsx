"use client";
import { inkOn, photoUrl } from "@/lib/client";
import type { Garment } from "@/lib/types";

export function GarmentThumb({ g, className = "", showName = false }: { g: Garment | null | undefined; className?: string; showName?: boolean }) {
  if (!g) {
    return <div className={`border border-dashed border-line bg-card/60 ${className}`} />;
  }
  if (g.has_photo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={photoUrl(g)} alt={g.name} loading="lazy" className={`bg-card object-cover ${className}`} />
    );
  }
  return (
    <div
      className={`fab-${g.fabric_class} flex items-end p-2 ring-1 ring-inset ring-black/8 ${className}`}
      style={{ backgroundColor: g.color_hex, color: inkOn(g.color_hex) }}
      role="img"
      aria-label={g.name}
    >
      {showName && <span className="line-clamp-2 text-[11px] font-medium leading-tight opacity-90">{g.name}</span>}
    </div>
  );
}
