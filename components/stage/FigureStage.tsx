"use client";
// The turntable: drag to spin, tap a garment (or its bubble) to
// ask for another. Renders only when something changes.

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import {
  AmbientLight,
  CanvasTexture,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Raycaster,
  Scene,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { Icon } from "../icons";
import type { Garment, Look } from "@/lib/types";
import { GarmentThumb } from "../GarmentThumb";
import { Stage2D } from "./Stage2D";
import { buildFigure, disposeGroup, Wardrobe3D } from "./figure";
import type { StageSlot } from "./layout";

function lights(scene: Scene) {
  scene.add(new AmbientLight(0xffffff, 0.35 * Math.PI));
  scene.add(new HemisphereLight(0xffffff, 0xbab4ae, 0.34 * Math.PI));
  const key = new DirectionalLight(0xfff4ea, 0.5 * Math.PI);
  key.position.set(2.5, 3.5, 3);
  const fill = new DirectionalLight(0xe8eefa, 0.18 * Math.PI);
  fill.position.set(-3, 2, 1);
  const rim = new DirectionalLight(0xffffff, 0.4 * Math.PI);
  rim.position.set(-1, 3, -3);
  scene.add(key, fill, rim);
}

/** Square pictures of looks for the carousel, drawn once each on a spare renderer. */
let thumbRig: { renderer: WebGLRenderer; scene: Scene; camera: PerspectiveCamera } | null = null;
let thumbQueue: Promise<unknown> = Promise.resolve();
export function lookThumbnail(look: Look, byId: Map<string, Garment>): Promise<string> {
  const job = thumbQueue.then(async () => {
    if (!thumbRig) {
      const renderer = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      renderer.setSize(240, 240, false);
      const scene = new Scene();
      lights(scene);
      const camera = new PerspectiveCamera(22, 1, 0.1, 20);
      camera.position.set(0.9, 1.25, 3);
      camera.lookAt(0, 1.13, 0);
      thumbRig = { renderer, scene, camera };
    }
    const w = new Wardrobe3D();
    const figure = buildFigure(look, byId, w);
    await Promise.all(w.pending);
    thumbRig.scene.add(figure);
    thumbRig.renderer.render(thumbRig.scene, thumbRig.camera);
    const url = thumbRig.renderer.domElement.toDataURL("image/png");
    thumbRig.scene.remove(figure);
    disposeGroup(figure);
    w.dispose();
    return url;
  });
  thumbQueue = job.catch(() => {});
  return job;
}

export interface FigureHandle {
  zoom: (step: number) => void;
}

interface Props {
  look: Look | null;
  byId: Map<string, Garment>;
  loading: boolean;
  onSlot: (slot: StageSlot) => void;
  /** Which of the mannequin's poses to strike. */
  pose?: number;
}

/** Where each bubble sits: a fixed side, at the height of the piece it names. */
const BUBBLES: { slot: "top" | "layer" | "bottom" | "shoes"; x: string; y: number }[] = [
  { slot: "top", x: "19%", y: 1.22 },
  { slot: "layer", x: "81%", y: 1.3 },
  { slot: "bottom", x: "21%", y: 0.62 },
  { slot: "shoes", x: "19%", y: 0.1 },
];

export const FigureStage = forwardRef<FigureHandle, Props>(function FigureStage({ look, byId, loading, onSlot, pose = 0 }, ref) {
  const host = useRef<HTMLDivElement>(null);
  const bubbles = useRef<Record<string, HTMLButtonElement | null>>({});
  const api = useRef<{ setLook: (l: Look | null, m: Map<string, Garment>, pose: number) => void; setLoading: (v: boolean) => void; zoom: (s: number) => void } | null>(null);
  const slotCb = useRef(onSlot);
  slotCb.current = onSlot;
  const [flat, setFlat] = useState(false);

  useImperativeHandle(ref, () => ({ zoom: (s) => api.current?.zoom(s) }), []);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setFlat(true);
      return;
    }
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    const canvas = renderer.domElement;
    Object.assign(canvas.style, { width: "100%", height: "100%", display: "block", touchAction: "none" });
    el.appendChild(canvas);

    const scene = new Scene();
    lights(scene);
    const camera = new PerspectiveCamera(24, 1, 0.1, 30);

    // Turntable ring, its knob, and a soft contact shadow
    const ringMat = new MeshBasicMaterial({ color: "#5e1f2c" });
    const ring = new Mesh(new TorusGeometry(0.42, 0.0035, 8, 128), ringMat);
    ring.rotation.x = Math.PI / 2;
    const knobMat = new MeshBasicMaterial({ color: "#ffffff" });
    const knob = new Mesh(new SphereGeometry(0.032, 24, 16), knobMat);
    const sc = document.createElement("canvas");
    sc.width = sc.height = 128;
    const sx = sc.getContext("2d")!;
    const grad = sx.createRadialGradient(64, 64, 2, 64, 64, 62);
    grad.addColorStop(0, "rgba(0,0,0,.32)");
    grad.addColorStop(1, "rgba(0,0,0,0)");
    sx.fillStyle = grad;
    sx.fillRect(0, 0, 128, 128);
    const shadowTex = new CanvasTexture(sc);
    const shadow = new Mesh(new PlaneGeometry(0.75, 0.55), new MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.001;
    scene.add(ring, shadow, knob);

    let wardrobe: Wardrobe3D | null = null;
    let figure: Group | null = null;
    let worn: [Look | null, Map<string, Garment>] | null = null;
    let raf = 0, yaw = -0.62, yawTo = -0.62, zoom = 1, zoomTo = 1, busy = false, spin = 0, last = 0;
    const v = new Vector3();

    const frame = (t: number) => {
      raf = 0;
      const dt = Math.min(0.05, last ? (t - last) / 1000 : 0.016);
      last = t;
      if (busy && !reduced) yawTo += dt * 2.6;
      const k = reduced ? 1 : 1 - Math.exp(-10 * dt);
      yaw += (yawTo - yaw) * k;
      zoom += (zoomTo - zoom) * k;
      if (figure) figure.rotation.y = yaw;
      knob.position.set(Math.sin(yaw + 0.9) * 0.42, 0.004, Math.cos(yaw + 0.9) * 0.42);

      const half = Math.tan((camera.fov * Math.PI) / 360);
      const dist = Math.max(2.08 / 2 / half, 1.05 / 2 / (half * camera.aspect)) / zoom;
      const aim = 0.91 + Math.max(0, zoom - 1) * 0.6;
      camera.position.set(0, aim + 0.28 / zoom, dist);
      camera.lookAt(0, aim, 0);
      renderer.render(scene, camera);

      for (const b of BUBBLES) {
        const node = bubbles.current[b.slot];
        if (!node) continue;
        v.set(0, b.y, 0).project(camera);
        const y = ((1 - v.y) / 2) * el.clientHeight;
        node.style.top = `${y}px`;
        node.style.visibility = y > 30 && y < el.clientHeight - 14 ? "visible" : "hidden";
      }
      if (busy || Math.abs(yawTo - yaw) > 0.002 || Math.abs(zoomTo - zoom) > 0.002) invalidate();
      else last = 0;
    };
    const invalidate = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };

    api.current = {
      setLook(l, m, p) {
        // a change of pose keeps the cloth already loaded, and doesn't twirl
        const same = !!wardrobe && worn?.[0] === l && worn[1] === m;
        worn = [l, m];
        const w = same ? wardrobe! : new Wardrobe3D(invalidate);
        const next = buildFigure(l, m, w, p);
        next.rotation.y = yaw;
        if (figure) {
          scene.remove(figure);
          disposeGroup(figure);
        }
        if (!same) wardrobe?.dispose();
        wardrobe = w;
        figure = next;
        scene.add(next);
        if (!same && !busy && spin++ && !reduced) yaw = yawTo - Math.PI * 0.7; // a quarter twirl into the new look
        invalidate();
      },
      setLoading(value) {
        if (busy === value) return;
        busy = value;
        if (!value) yawTo = Math.round((yawTo + 0.62) / (Math.PI * 2)) * Math.PI * 2 - 0.62; // settle back to three-quarter
        invalidate();
      },
      zoom(step) {
        zoomTo = Math.min(1.75, Math.max(0.8, zoomTo + step));
        invalidate();
      },
    };

    const ray = new Raycaster();
    let down: { x: number; y: number; yaw: number } | null = null;
    const onDown = (e: PointerEvent) => {
      down = { x: e.clientX, y: e.clientY, yaw: yawTo };
      canvas.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (!down || busy) return;
      yawTo = down.yaw + (e.clientX - down.x) * 0.012;
      invalidate();
    };
    const onUp = (e: PointerEvent) => {
      const d = down;
      down = null;
      if (!d || !figure || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8) return;
      const r = canvas.getBoundingClientRect();
      ray.setFromCamera(new Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera);
      const slot = ray.intersectObject(figure, true)[0]?.object.userData.slot as StageSlot | undefined;
      if (slot) slotCb.current(slot);
    };
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);

    const ro = new ResizeObserver(() => {
      const w = el.clientWidth, h = el.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      invalidate();
    });
    ro.observe(el);

    return () => {
      api.current = null;
      cancelAnimationFrame(raf);
      ro.disconnect();
      if (figure) disposeGroup(figure);
      wardrobe?.dispose();
      for (const m of [ring, knob, shadow]) m.geometry.dispose();
      ringMat.dispose();
      knobMat.dispose();
      shadow.material.dispose();
      shadowTex.dispose();
      renderer.dispose();
      canvas.remove();
    };
  }, []);

  useEffect(() => api.current?.setLook(look, byId, pose), [look, byId, pose]);
  useEffect(() => api.current?.setLoading(loading), [loading]);

  if (flat) return <Stage2D look={look} byId={byId} loading={loading} onSlot={onSlot} />;

  return (
    <div className="relative h-full w-full">
      <div ref={host} className="absolute inset-0" />
      {BUBBLES.map((b) => {
        const id = look?.[`${b.slot}_id`];
        const g = id ? byId.get(id) : undefined;
        if (!g) return null;
        const onlyPill = b.slot === "shoes";
        return (
          <button
            key={b.slot}
            ref={(n) => {
              bubbles.current[b.slot] = n;
            }}
            onClick={() => onSlot(b.slot)}
            disabled={loading}
            aria-label={`${g.name}. Ask for a different one`}
            className="float absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center disabled:opacity-60"
            style={{ left: b.x, animationDelay: `${-BUBBLES.indexOf(b) * 1.1}s` }}
          >
            <span key={g.id} className="pop flex flex-col items-center" style={{ animationDelay: `${BUBBLES.indexOf(b) * 70}ms` }}>
            {!onlyPill && (
              <span className="flex h-[68px] w-[68px] items-center justify-center overflow-hidden rounded-full border border-black/10 bg-white/45">
                <GarmentThumb g={g} className="h-11 w-11 rounded-full" />
              </span>
            )}
            <span className={`glass flex items-center gap-1.5 rounded-full py-1 pl-2.5 pr-1 ${onlyPill ? "" : "-mt-2.5"}`}>
              <span className="max-w-[86px] truncate text-[11px] font-semibold">{g.name}</span>
              <span className="flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-ink text-white">
                <Icon name="plus" size={12} strokeWidth={3} />
              </span>
            </span>
            </span>
          </button>
        );
      })}
    </div>
  );
});
