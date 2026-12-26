"use client";
// A dial of looks on a thin arc: spin it and the figure changes as each one passes the top.
// The one on the figure carries a switch to put the layer on or take it off.

import { useEffect, useRef, useState } from "react";
import type { Garment, OutfitPick } from "@/lib/types";
import { lookThumbnail } from "./stage/FigureStage";

const STEP = 84; // px of drag between neighbouring looks
const ANGLE = 19; // degrees between neighbouring looks on the wheel
const RADIUS = 260; // wheel centre to the middle of a look

export interface CarouselLook {
  outfitId: string;
  pick: OutfitPick;
  saved: boolean;
  /** Set when the dial is showing single pieces: the piece's own picture and name. */
  image?: string;
  label?: string;
}

export function LookDial({
  looks,
  current,
  byId,
  onPick,
  layered,
  canLayer,
  onToggleLayer,
}: {
  looks: CarouselLook[];
  current: string | null;
  byId: Map<string, Garment>;
  onPick: (l: CarouselLook) => void;
  layered: boolean;
  canLayer: boolean;
  onToggleLayer: () => void;
}) {
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const n = looks.length;
  const loop = n >= 3; // a dial of one or two has ends
  const [pos, setPos] = useState(0); // which look is at the top, fractions while turning
  const [turning, setTurning] = useState(false);
  const posRef = useRef(0);
  const drag = useRef<{ x: number; from: number; moved: boolean } | null>(null);
  const swallowClick = useRef(false);
  const wheelAt = useRef(0);
  const wrap = (i: number) => ((i % n) + n) % n;

  function move(p: number) {
    posRef.current = p;
    setPos(p);
  }

  /** Turn to a slot and dress the figure in what lands there. */
  function turnTo(slot: number) {
    const to = loop ? slot : Math.max(0, Math.min(n - 1, slot));
    move(to);
    const l = looks[wrap(to)];
    if (l && l.outfitId !== current) {
      navigator.vibrate?.(8);
      onPick(l);
    }
  }
  const keyOf = (l: CarouselLook) => {
    const k = l.pick.look;
    return [k.top_id, k.bottom_id, k.layer_id, k.shoes_id].join("|");
  };

  useEffect(() => {
    if (!byId.size) return;
    for (const l of looks) {
      const key = keyOf(l);
      if (l.image !== undefined || thumbs[key]) continue;
      lookThumbnail(l.pick.look, byId)
        .then((url) => setThumbs((t) => ({ ...t, [key]: url })))
        .catch(() => {});
    }
    // thumbs is the cache being filled
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [looks, byId]);

  // A look chosen elsewhere (a new day, Saved) swings round by the shorter way.
  useEffect(() => {
    const at = looks.findIndex((l) => l.outfitId === current);
    if (at < 0 || drag.current) return;
    const now = posRef.current;
    let d = at - (loop ? wrap(Math.round(now)) : Math.round(now));
    if (loop && d > n / 2) d -= n;
    if (loop && d < -n / 2) d += n;
    move(Math.round(now) + d);
    // only a change of look or of the set turns the dial
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, n]);

  function onPointerDown(e: React.PointerEvent) {
    drag.current = { x: e.clientX, from: posRef.current, moved: false };
    swallowClick.current = false;
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (!d.moved) {
      if (Math.abs(dx) < 6) return;
      d.moved = true;
      swallowClick.current = true;
      setTurning(true);
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    const raw = d.from - dx / STEP;
    const p = loop ? raw : Math.max(-0.3, Math.min(n - 0.7, raw));
    move(p);
    const l = looks[loop ? wrap(Math.round(p)) : Math.max(0, Math.min(n - 1, Math.round(p)))];
    if (l && l.outfitId !== current) {
      navigator.vibrate?.(8);
      onPick(l);
    }
  }

  function onPointerUp() {
    if (!drag.current) return;
    const moved = drag.current.moved;
    drag.current = null;
    setTurning(false);
    if (moved) turnTo(Math.round(posRef.current));
  }

  function onWheel(e: React.WheelEvent) {
    const by = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(by) < 4 || Date.now() - wheelAt.current < 220) return;
    wheelAt.current = Date.now();
    turnTo(Math.round(posRef.current) + Math.sign(by));
  }

  const name = (l: CarouselLook) => {
    if (l.label) return l.label;
    const k = l.pick.look;
    return byId.get(k.layer_id ?? "")?.name ?? byId.get(k.top_id)?.name ?? "Look";
  };
  if (!n) return <p className="mx-3.5 flex h-[154px] items-center justify-center text-[13px] text-ink-soft">Your looks will line up here.</p>;

  const middle = Math.round(pos);
  const slots = Array.from({ length: 7 }, (_, i) => middle - 3 + i);
  const at = loop ? wrap(middle) : Math.max(0, Math.min(n - 1, middle));
  /** Places a 100px box on the wheel; everything turns about the wheel's centre. */
  const seat = (v: number) => ({ transformOrigin: `50px ${50 + RADIUS}px`, transform: `rotate(${(v - pos) * ANGLE}deg)`, transition: turning ? "none" : "transform .4s cubic-bezier(.25,1,.4,1)" });
  const top = looks[at];

  return (
    <div
      role="group"
      aria-label="Look dial"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") turnTo(middle - 1);
        if (e.key === "ArrowRight") turnTo(middle + 1);
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onWheel={onWheel}
      onClickCapture={(e) => {
        if (swallowClick.current) e.stopPropagation();
        swallowClick.current = false;
      }}
      className="dial relative h-[154px] cursor-grab touch-pan-y select-none overflow-hidden active:cursor-grabbing"
    >
      {/* the arc the looks ride on, centred where the dial turns */}
      <span className="rail pointer-events-none absolute left-1/2 top-[56px] h-[520px] w-[520px] -translate-x-1/2 rounded-full border border-ink/20" aria-hidden />

      {slots.map((v) => {
        if (!loop && (v < 0 || v >= n)) return null;
        const l = looks[wrap(v)];
        const on = v === middle;
        const near = Math.max(0, 1 - Math.abs(v - pos));
        const src = l.image ?? thumbs[keyOf(l)];
        return (
          <div key={v} className="pointer-events-none absolute left-1/2 top-[6px] -ml-[50px] flex h-[100px] w-[100px] items-center justify-center" style={seat(v)}>
            <button
              onClick={() => turnTo(v)}
              aria-current={on}
              aria-label={`Show look with ${name(l)}`}
              tabIndex={Math.abs(v - middle) > 1 ? -1 : 0}
              className={`pointer-events-auto h-[92px] w-[92px] shrink-0 overflow-hidden rounded-full bg-white transition-shadow ${on ? "shadow-[0_0_0_2px_#5e1f2c,0_10px_22px_-10px_rgba(94,31,44,.55)]" : "shadow-[0_4px_14px_-8px_rgba(94,31,44,.4)]"}`}
              style={{ scale: String(0.62 + 0.36 * near) }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {src ? <img src={src} alt="" draggable={false} className={`h-full w-full ${l.image ? "object-contain p-2" : "scale-110"}`} /> : <span className="shimmer block h-full w-full bg-frost" />}
            </button>
          </div>
        );
      })}

      <button
        onClick={onToggleLayer}
        disabled={!canLayer}
        hidden={!canLayer}
        role="switch"
        aria-checked={layered}
        aria-label="Layer on or off"
        className="absolute bottom-3 right-4 z-10 flex h-[22px] w-11 items-center rounded-full bg-[#66605e] p-[3px] disabled:opacity-40"
      >
        <span className={`h-4 w-4 rounded-full transition-transform ${layered ? "translate-x-[22px] bg-[#e58c7c]" : "bg-[#f3ddd0]"}`} />
      </button>
      <span key={top.outfitId} className="reveal pointer-events-none absolute inset-x-0 top-[110px] truncate px-20 text-center text-[13px] font-semibold text-ink">
        {name(top)}
      </span>
      <span className="pointer-events-none absolute inset-x-0 top-[134px] flex items-center justify-center gap-1.5 text-[11px] text-ink-soft" aria-label={`Look ${at + 1} of ${n}`}>
        {n > 8
          ? `${at + 1} of ${n}`
          : looks.map((l, i) => <span key={l.outfitId} className={`h-1.5 rounded-full transition-all ${i === at ? "w-4 bg-[#5e1f2c]" : "w-1.5 bg-ink/25"}`} aria-hidden />)}
      </span>
    </div>
  );
}
