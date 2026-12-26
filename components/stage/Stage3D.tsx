"use client";
// React wrapper around the plain-three.js stage renderer, plus a screen-reader
// overlay so the slots stay real buttons.

import { useEffect, useRef } from "react";
import type { Garment, Look } from "@/lib/types";
import type { StageSettings } from "@/lib/stage/device";
import { StageRenderer } from "./renderer";
import type { StageSlot } from "./layout";

export interface Stage3DProps {
  look: Look | null;
  byId: Map<string, Garment>;
  loading: boolean;
  onSlot: (slot: StageSlot) => void;
  settings: StageSettings;
  /** WebGL lost or rendering threw: the parent swaps in the 2D stage. */
  onFallback: (reason: string) => void;
  /** First frame drawn. */
  onReady?: () => void;
  /** Access to the live renderer (share-as-image, diagnostics). */
  handle?: React.MutableRefObject<StageHandle | null>;
}

export type StageHandle = { toBlob: () => Promise<Blob | null>; textureCount: () => number; debugTap: (x: number, y: number) => unknown };

export function Stage3D({ look, byId, loading, onSlot, settings, onFallback, onReady, handle }: Stage3DProps) {
  const host = useRef<HTMLDivElement>(null);
  const stage = useRef<StageRenderer | null>(null);
  // Latest callbacks without re-creating the renderer
  const cbs = useRef({ onSlot, onFallback, onReady });
  cbs.current = { onSlot, onFallback, onReady };

  useEffect(() => {
    if (!host.current) return;
    let r: StageRenderer;
    try {
      r = new StageRenderer(host.current, settings, {
        onSlot: (s) => cbs.current.onSlot(s),
        onFallback: (why) => cbs.current.onFallback(why),
        onReady: () => cbs.current.onReady?.(),
      });
    } catch (e) {
      cbs.current.onFallback((e as Error).message || "init-failed");
      return;
    }
    stage.current = r;
    if (handle) handle.current = { toBlob: () => r.toBlob(), textureCount: () => r.textureCount, debugTap: (x, y) => r.debugTap(x, y) };
    return () => {
      if (handle) handle.current = null;
      stage.current = null;
      r.dispose();
    };
  }, [settings, handle]);

  useEffect(() => {
    stage.current?.setLook(look, byId);
  }, [look, byId]);

  useEffect(() => {
    stage.current?.setLoading(loading);
  }, [loading]);

  const name = (id: string | null | undefined) => (id && byId.get(id)?.name) || "empty";
  const rows: [StageSlot, string][] = [
    ["top", name(look?.top_id)],
    ["bottom", name(look?.bottom_id)],
    ["layer", name(look?.layer_id)],
    ["shoes", name(look?.shoes_id)],
    ["accessory", (look?.accessory_ids ?? []).map((id) => name(id)).join(", ") || "empty"],
  ];

  return (
    <div className="relative h-full w-full">
      <div ref={host} className="absolute inset-0" aria-hidden />
      <ul className="sr-only" aria-label="Look on the mannequin">
        {rows.map(([slot, n]) => (
          <li key={slot}>
            <button onClick={() => onSlot(slot)}>
              {slot}: {n}. Tap to {n === "empty" ? "choose" : "swap"}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
