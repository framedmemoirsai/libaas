"use client";
import { Icon } from "./icons";
import { useEffect, useRef } from "react";
import { PERSONAS, type StylistChoice } from "@/lib/personas";
import { Drawer } from "./Drawer";

export function StylistPicker({
  open,
  title,
  current,
  excludeId,
  onPick,
  onClose,
}: {
  open: boolean;
  title: string;
  current: StylistChoice;
  excludeId?: string;
  onPick: (c: StylistChoice) => void;
  onClose: () => void;
}) {
  const currentId = "id" in current ? current.id : `custom:${current.custom.toLowerCase()}`;
  const row = useRef<HTMLUListElement>(null);
  const drag = useRef<{ x: number; from: number; moved: boolean } | null>(null);

  // open on whoever is dressing you now
  useEffect(() => {
    if (open) requestAnimationFrame(() => row.current?.querySelector("[aria-pressed=true]")?.scrollIntoView({ inline: "center", block: "nearest" }));
  }, [open]);

  // swiping works by itself on touch; a mouse can drag the row too
  const grab = (e: React.PointerEvent) => {
    if (e.pointerType === "mouse") drag.current = { x: e.clientX, from: row.current!.scrollLeft, moved: false };
  };
  const slide = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || !(e.buttons & 1)) return;
    if (Math.abs(e.clientX - d.x) > 5) d.moved = true;
    if (!d.moved) return;
    row.current!.style.scrollSnapType = "none";
    row.current!.scrollLeft = d.from - (e.clientX - d.x);
  };
  const release = () => row.current && (row.current.style.scrollSnapType = "");


  return (
    <Drawer open={open} onClose={onClose} title={title}>
      <p className="-mt-1 mb-4 text-[14px] text-ink-soft">AI versions, dressing you from your own wardrobe.</p>
      <ul
        ref={row}
        onPointerDown={grab}
        onPointerMove={slide}
        onPointerUp={release}
        onPointerLeave={release}
        onClickCapture={(e) => {
          if (drag.current?.moved) e.stopPropagation(); // the end of a drag is not a choice
          drag.current = null;
        }}
        className="no-scrollbar -mx-5 flex select-none snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-5 px-5 py-2"
      >
        {PERSONAS.filter((p) => p.id !== excludeId).map((p) => {
          const on = currentId === p.id;
          return (
            <li key={p.id} className="w-[180px] shrink-0 snap-start">
              <button
                onClick={() => onPick({ id: p.id })}
                aria-pressed={on}
                className="relative flex h-[264px] w-full flex-col justify-end overflow-hidden rounded-[26px] p-3.5 text-left text-white"
                style={{ background: p.color, boxShadow: on ? "0 0 0 2px #fff, 0 0 0 4px #5e1f2c" : undefined }}
              >
                {p.photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.photo} alt="" draggable={false} className="absolute inset-0 h-full w-full object-cover object-top" />
                ) : (
                  <span aria-hidden className="silk absolute inset-0" />
                )}
                {/* darkened towards the foot, so the words read over any picture */}
                <span aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,transparent_62%,rgba(18,6,6,.55)_80%,rgba(18,6,6,.88))]" />
                {on && (
                  <span className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-[#5e1f2c] text-white shadow">
                    <Icon name="check" size={14} />
                  </span>
                )}
                <span className="relative block text-[18px] font-bold leading-[21px]">{p.name}</span>
                <span className="said relative mt-0.5 block text-[13px] leading-4 text-white/80">{p.tone}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </Drawer>
  );
}
