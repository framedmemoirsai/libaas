"use client";
// Dev-only test bed: the stage with a look built from the closet, switchable by
// ?state=empty|look|loading&mode=3d|2d&pick=<n>. Exposes window.__stage for scripts.

import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/client";
import type { Garment, Look } from "@/lib/types";
import { Stage, type StageMode } from "@/components/stage/Stage";
import type { StageHandle } from "@/components/stage/Stage3D";

declare global {
  interface Window {
    __stage?: {
      ready: boolean;
      fallback: string | null;
      taps: string[];
      setPick: (n: number) => void;
      setLoading: (v: boolean) => void;
      handle: () => StageHandle | null;
      garments: () => Garment[];
    };
  }
}

export function DevStage() {
  const [garments, setGarments] = useState<Garment[]>([]);
  const [pick, setPick] = useState(0);
  const [loading, setLoading] = useState(false);
  const [taps, setTaps] = useState<string[]>([]);
  const [fallback, setFallback] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const handle = useRef<StageHandle | null>(null);
  const [state, setState] = useState("look");
  const [mode, setMode] = useState<StageMode | undefined>(undefined);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const st = params.get("state") ?? "look";
    setState(st);
    setMode((params.get("mode") as StageMode | null) ?? undefined);
    api<{ garments: Garment[] }>("/api/closet").then((r) => setGarments(r.garments));
    const n = Number(params.get("pick") ?? 0);
    if (n) setPick(n);
    setLoading(st === "loading");
  }, []);

  const byId = useMemo(() => new Map(garments.map((g) => [g.id, g])), [garments]);

  const look = useMemo<Look | null>(() => {
    if (state === "empty" || !garments.length) return null;
    const by = (c: Garment["category"]) => garments.filter((g) => g.category === c);
    const at = (list: Garment[], i: number) => (list.length ? list[i % list.length] : undefined);
    const top = at(by("top"), pick), bottom = at(by("bottom"), pick);
    if (!top || !bottom) return null;
    return {
      top_id: top.id,
      bottom_id: bottom.id,
      layer_id: pick % 2 === 0 ? (at(by("layer"), pick)?.id ?? null) : null,
      shoes_id: at(by("shoes"), pick)?.id ?? null,
      accessory_ids: by("accessory").slice(pick % 2, (pick % 2) + 2).map((g) => g.id),
    };
  }, [garments, pick, state]);

  useEffect(() => {
    window.__stage = {
      ready,
      fallback,
      taps,
      setPick,
      setLoading,
      handle: () => handle.current,
      garments: () => garments,
    };
  }, [ready, fallback, taps, garments]);

  return (
    <div className="mx-auto flex h-dvh max-w-[520px] flex-col bg-paper">
      <div className="h-[58%]">
        <Stage
          look={look}
          byId={byId}
          loading={loading}
          mode={mode}
          onSlot={(s) => setTaps((t) => [...t, s])}
          onFallback={setFallback}
          onReady={() => setReady(true)}
          handle={handle}
        />
      </div>
      <div className="flex-1 space-y-2 p-4 text-sm">
        <p>
          state={state} pick={pick} garments={garments.length} ready={String(ready)} fallback={fallback ?? "none"}
        </p>
        <div className="flex gap-2">
          <button className="rounded-lg border border-line px-3 py-1" onClick={() => setPick((p) => p + 1)}>
            Next pick
          </button>
          <button className="rounded-lg border border-line px-3 py-1" onClick={() => setLoading((v) => !v)}>
            Toggle loading
          </button>
        </div>
        <p className="text-ink-soft">taps: {taps.join(", ") || "none"}</p>
      </div>
    </div>
  );
}
