"use client";
// Chooses the stage. The 2D flat-lay paints first and stays as the fallback;
// the 3D mannequin loads as a separate chunk and takes over when WebGL is there.

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { Garment, Look } from "@/lib/types";
import { readDevice, settingsFor, type StageSettings } from "@/lib/stage/device";
import { Stage2D } from "./Stage2D";
import type { StageHandle } from "./Stage3D";
import type { StageSlot } from "./layout";

export const STAGE_MODE_KEY = "cs_stage"; // "3d" | "2d"

const Stage3D = dynamic(() => import("./Stage3D").then((m) => m.Stage3D), { ssr: false, loading: () => null });

export type StageMode = "3d" | "2d";

/** Which stage to show, why, and a way to switch. */
export function useStageMode() {
  const [mode, setMode] = useState<StageMode | null>(null);
  const [reason, setReason] = useState<string>("");
  const [settings, setSettings] = useState<StageSettings | null>(null);

  useEffect(() => {
    const d = readDevice();
    const s = settingsFor(d);
    setSettings(s);
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(STAGE_MODE_KEY);
    } catch {}
    if (!d.webgl) {
      setMode("2d");
      setReason("no-webgl");
    } else if (saved === "2d") {
      setMode("2d");
      setReason("user");
    } else {
      setMode("3d");
      setReason("");
    }
  }, []);

  const choose = useCallback((m: StageMode) => {
    setMode(m);
    setReason(m === "2d" ? "user" : "");
    try {
      localStorage.setItem(STAGE_MODE_KEY, m);
    } catch {}
  }, []);

  const fallback = useCallback((why: string) => {
    setMode("2d");
    setReason(why);
  }, []);

  return { mode, reason, settings, choose, fallback };
}

export function Stage({
  look,
  byId,
  loading,
  onSlot,
  mode: forced,
  onFallback,
  onReady,
  handle,
}: {
  look: Look | null;
  byId: Map<string, Garment>;
  loading: boolean;
  onSlot: (slot: StageSlot) => void;
  /** Override the automatic choice (the 3D/2D toggle lives in StyleTab). */
  mode?: StageMode;
  onFallback?: (reason: string) => void;
  /** First 3D frame drawn (never fires on the 2D stage). */
  onReady?: () => void;
  /** Live renderer access for share-as-image and diagnostics. */
  handle?: React.MutableRefObject<StageHandle | null>;
}) {
  const auto = useStageMode();
  const mode = forced ?? auto.mode;
  const [failed, setFailed] = useState<string | null>(null);
  const handleFallback = useCallback(
    (why: string) => {
      setFailed(why);
      onFallback?.(why);
    },
    [onFallback],
  );
  const settings = useMemo(() => auto.settings, [auto.settings]);
  const [ready, setReady] = useState(false);
  const [hide2D, setHide2D] = useState(false);
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => setHide2D(true), 450);
    return () => clearTimeout(t);
  }, [ready]);

  if (mode === "3d" && !failed && settings) {
    return (
      <div className="relative h-full w-full">
        {/* The 2D stage stays underneath until the 3D chunk has drawn its first frame, so the stage is never blank. */}
        {!hide2D && (
          <div className="absolute inset-0" aria-hidden={ready}>
            <Stage2D look={look} byId={byId} loading={loading} onSlot={onSlot} />
          </div>
        )}
        <div className={`absolute inset-0 transition-opacity duration-500 ${ready ? "opacity-100" : "opacity-0"}`}>
          <Stage3D look={look} byId={byId} loading={loading} onSlot={onSlot} settings={settings} onFallback={handleFallback} onReady={() => { setReady(true); onReady?.(); }} handle={handle} />
        </div>
      </div>
    );
  }
  return <Stage2D look={look} byId={byId} loading={loading} onSlot={onSlot} />;
}
