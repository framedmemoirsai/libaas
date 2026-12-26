"use client";
// The 3D stage in plain three.js: a fixed front camera on the mannequin wearing the
// current look. Renders only when something changed or is animating (no idle GPU),
// caps pixel ratio by device tier, disposes what it creates, and reports taps as slots.

import {
  AmbientLight,
  CanvasTexture,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  NoToneMapping,
  PerspectiveCamera,
  PlaneGeometry,
  Raycaster,
  SRGBColorSpace,
  Scene,
  Texture,
  Vector2,
  WebGLRenderer,
  type Intersection,
  type Object3D,
} from "three";
import type { Garment, Look } from "@/lib/types";
import type { StageSettings } from "@/lib/stage/device";
import { TextureCache, drawGhost, garmentKey, makeGarmentTexture, toTexture } from "@/lib/stage/textures";
import { BODY, placements, slotAtHeight, type Placement, type StageSlot } from "./layout";
import { buildMannequin } from "./mannequin";

export interface StageCallbacks {
  onSlot: (slot: StageSlot) => void;
  onFallback: (reason: string) => void;
  onReady?: () => void;
}

const FOV = 26;
const FRAME_H = 2.12; // metres of height to keep in frame (body + base + margin)
const FRAME_W = 1.72; // metres of width (body + accessory rail)

/** Exponential smoothing toward a target. Returns true while still moving. */
function damp(obj: Record<string, number>, key: string, target: number, lambda: number, dt: number, eps = 0.0015) {
  const cur = obj[key];
  const next = cur + (target - cur) * (1 - Math.exp(-lambda * dt));
  obj[key] = Math.abs(target - next) < eps ? target : next;
  return obj[key] !== target;
}

export function curvedPlane(w: number, h: number, curve: number) {
  const g = new PlaneGeometry(w, h, curve > 0 ? 24 : 1, 1);
  if (curve > 0) {
    const depth = curve * w;
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const t = (2 * pos.getX(i)) / w; // -1..1
      pos.setZ(i, -depth * t * t);
    }
    pos.needsUpdate = true;
    g.computeVertexNormals();
  }
  return g;
}

interface Layer {
  key: string;
  p: Placement;
  mesh: Mesh;
  mat: MeshStandardMaterial;
  geo: PlaneGeometry;
  /** Animated values */
  a: { opacity: number; scale: number; dy: number; rx: number };
  leaving: boolean;
  ready: boolean;
}

const layerKey = (p: Placement) => `${p.slot}:${p.index}:${p.garment?.id ?? "ghost"}`;

export class StageRenderer {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(FOV, 1, 0.1, 30);
  private world = new Group(); // parallax pivot
  private mannequin = buildMannequin();
  private layers = new Map<string, Layer>();
  private cache: TextureCache;
  private anisotropy: number;
  private raf = 0;
  private dirty = true;
  private last = 0;
  private tLoading = 0;
  private loading = false;
  private parallaxTarget = { x: 0, y: 0 };
  private rot = { x: 0, y: 0 };
  private ro: ResizeObserver;
  private disposed = false;
  private readyFired = false;
  private down: { x: number; y: number; t: number } | null = null;
  private raycaster = new Raycaster();
  private ownedTextures: Texture[] = [];
  private contextLost = false;

  constructor(
    private container: HTMLElement,
    private settings: StageSettings,
    private cb: StageCallbacks,
  ) {
    this.renderer = new WebGLRenderer({ antialias: settings.tier !== "low", alpha: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(settings.dpr);
    this.renderer.toneMapping = NoToneMapping;
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.setClearColor(0x000000, 0);
    const canvas = this.renderer.domElement;
    canvas.style.display = "block";
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.touchAction = "pan-y";
    container.appendChild(canvas);

    this.cache = new TextureCache(settings.textureCache);
    this.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());

    this.scene.add(this.world);
    this.world.add(this.mannequin.group);
    this.buildEnvironment();

    canvas.addEventListener("webglcontextlost", this.onContextLost);
    canvas.addEventListener("pointerdown", this.onPointerDown);
    canvas.addEventListener("pointerup", this.onPointerUp);
    canvas.addEventListener("pointermove", this.onPointerMove);
    canvas.addEventListener("pointerleave", this.onPointerLeave);
    canvas.addEventListener("pointercancel", this.onPointerLeave);
    document.addEventListener("visibilitychange", this.onVisibility);

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);
    this.resize();
  }

  /* ---------- scene furniture ---------- */

  private buildEnvironment() {
    // three's physical light units: diffuse = albedo × intensity / π, so π here means "about 1× albedo".
    const s = this.scene;
    s.add(new AmbientLight(0xffffff, 0.3 * Math.PI));
    s.add(new HemisphereLight(0xfff5e6, 0xb9ac9b, 0.35 * Math.PI));
    const key = new DirectionalLight(0xfff2de, 0.62 * Math.PI);
    key.position.set(2.5, 4.5, 3);
    s.add(key);
    const fill = new DirectionalLight(0xe3eaf2, 0.3 * Math.PI);
    fill.position.set(-3, 2.5, 2);
    s.add(fill);
    const rim = new DirectionalLight(0xffffff, 0.5 * Math.PI);
    rim.position.set(0, 3, -3);
    s.add(rim);

    // No wall or floor: the canvas is transparent and the page draws the curtain behind it.

    // Contact shadow: a soft ellipse under the feet. Static camera, static body: baked is right.
    const shadow = new Mesh(
      new PlaneGeometry(1.1, 0.6),
      new MeshStandardMaterial({ map: this.shadowTexture(), transparent: true, depthWrite: false, roughness: 1, opacity: 0.55 }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(0, 0.002, 0.06);
    shadow.renderOrder = -1;
    this.world.add(shadow);
  }

  private shadowTexture() {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext("2d")!;
    const g = ctx.createRadialGradient(128, 64, 4, 128, 64, 120);
    g.addColorStop(0, "rgba(58,49,40,0.9)");
    g.addColorStop(0.45, "rgba(58,49,40,0.45)");
    g.addColorStop(1, "rgba(58,49,40,0)");
    ctx.scale(1, 0.5);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    this.ownedTextures.push(t);
    return t;
  }

  /* ---------- framing ---------- */

  resize() {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(w, h, false);
    const aspect = w / h;
    const half = Math.tan((FOV * Math.PI) / 360);
    const dist = Math.max(FRAME_H / 2 / half, FRAME_W / 2 / (half * aspect));
    this.camera.aspect = aspect;
    this.camera.position.set(0, 1.0, dist + 0.2);
    this.camera.lookAt(0, BODY.height / 2 + 0.04, 0);
    this.camera.updateProjectionMatrix();
    this.invalidate();
  }

  /* ---------- public state ---------- */

  setLook(look: Look | null, byId: Map<string, Garment>) {
    if (this.disposed) return;
    const next = placements(look, byId);
    const keep = new Set<string>();
    for (const p of next) {
      const key = layerKey(p);
      keep.add(key);
      const existing = this.layers.get(key);
      if (existing && !existing.leaving) {
        existing.p = p; // position may shift when neighbours change
        continue;
      }
      this.addLayer(key, p);
    }
    for (const [key, layer] of this.layers) {
      if (!keep.has(key) && !layer.leaving) {
        if (this.settings.motion && layer.p.garment) {
          layer.leaving = true;
          layer.mesh.userData.hit = false;
        } else {
          this.removeLayer(key);
        }
      }
    }
    this.invalidate();
  }

  setLoading(v: boolean) {
    if (this.loading === v) return;
    this.loading = v;
    this.tLoading = 0;
    this.invalidate();
  }

  /** Called by the parent when the mannequin should be redrawn for any other reason. */
  invalidate() {
    this.dirty = true;
    if (!this.raf && !this.disposed) this.raf = requestAnimationFrame(this.tick);
  }

  /** Current frame as a PNG (for sharing). */
  toBlob(): Promise<Blob | null> {
    return new Promise((resolve) => {
      this.render();
      this.renderer.domElement.toBlob((b) => resolve(b), "image/png");
    });
  }

  get textureCount() {
    return this.renderer.info.memory.textures;
  }

  /** What a tap at client coordinates would hit, for tests. */
  debugTap(cx: number, cy: number): { object: string; slot?: string; alpha?: number; y: number }[] {
    const r = this.container.getBoundingClientRect();
    const ndc = new Vector2(((cx - r.left) / r.width) * 2 - 1, -(((cy - r.top) / r.height) * 2 - 1));
    this.raycaster.setFromCamera(ndc, this.camera);
    const targets: Object3D[] = [];
    for (const l of this.layers.values()) if (!l.leaving && l.ready) targets.push(l.mesh);
    targets.push(this.mannequin.group);
    return this.raycaster.intersectObjects(targets, true).map((h) => ({
      object: h.object.userData?.slot ? "layer" : "body",
      slot: h.object.userData?.slot,
      alpha: h.object.userData?.slot ? this.alphaAt(h) : undefined,
      y: h.point.y,
    }));
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.ro.disconnect();
    const canvas = this.renderer.domElement;
    canvas.removeEventListener("webglcontextlost", this.onContextLost);
    canvas.removeEventListener("pointerdown", this.onPointerDown);
    canvas.removeEventListener("pointerup", this.onPointerUp);
    canvas.removeEventListener("pointermove", this.onPointerMove);
    canvas.removeEventListener("pointerleave", this.onPointerLeave);
    canvas.removeEventListener("pointercancel", this.onPointerLeave);
    document.removeEventListener("visibilitychange", this.onVisibility);
    for (const key of [...this.layers.keys()]) this.removeLayer(key);
    this.cache.clear();
    this.mannequin.dispose();
    this.ownedTextures.forEach((t) => t.dispose());
    this.world.traverse((o) => {
      const m = o as Mesh;
      if (m.isMesh && m.geometry) m.geometry.dispose();
      if (m.isMesh && m.material && !Array.isArray(m.material)) m.material.dispose();
    });
    this.renderer.dispose();
    canvas.remove();
  }

  /* ---------- layers ---------- */

  private addLayer(key: string, p: Placement) {
    const geo = curvedPlane(p.w, p.h, p.curve);
    const mat = new MeshStandardMaterial({ transparent: true, alphaTest: 0.05, roughness: 0.88, metalness: 0, opacity: 0 });
    const mesh = new Mesh(geo, mat);
    mesh.position.set(p.x, p.y, p.z);
    mesh.renderOrder = p.renderOrder;
    mesh.visible = false; // until the texture arrives
    mesh.userData = { slot: p.slot, index: p.index, hit: true };
    const motion = this.settings.motion;
    const layer: Layer = {
      key,
      p,
      mesh,
      mat,
      geo,
      a: motion ? { opacity: 0, scale: 0.92, dy: -0.04, rx: -0.35 } : { opacity: p.garment ? 1 : 0.9, scale: 1, dy: 0, rx: 0 },
      leaving: false,
      ready: false,
    };
    this.layers.set(key, layer);
    this.world.add(mesh);

    const size = this.settings.textureSize;
    const texKey = p.garment ? garmentKey(p.garment, p.shape, size) : `ghost:${p.shape}:${size}`;
    const make = p.garment
      ? () => makeGarmentTexture(p.garment!, p.shape, size, this.anisotropy)
      : async () => toTexture(drawGhost(p.shape, Math.min(512, size)), this.anisotropy);
    this.cache
      .get(texKey, make)
      .then((tex) => {
        if (this.disposed || this.layers.get(key) !== layer) return;
        mat.map = tex;
        mat.needsUpdate = true;
        mesh.visible = true;
        layer.ready = true;
        this.invalidate();
      })
      .catch(() => {});
  }

  private removeLayer(key: string) {
    const l = this.layers.get(key);
    if (!l) return;
    this.layers.delete(key);
    this.world.remove(l.mesh);
    l.geo.dispose();
    l.mat.dispose(); // the texture belongs to the cache
  }

  /* ---------- frame loop (on demand) ---------- */

  private tick = (now: number) => {
    this.raf = 0;
    if (this.disposed || this.contextLost) return;
    const dt = Math.min(0.05, this.last ? (now - this.last) / 1000 : 0.016);
    this.last = now;
    let busy = false;

    // Parallax
    if (this.settings.motion) {
      busy = damp(this.rot, "y", this.parallaxTarget.x * 0.14, 6, dt) || busy;
      busy = damp(this.rot, "x", this.parallaxTarget.y * 0.05, 6, dt) || busy;
      // pivot around the body's centre
      this.world.rotation.set(this.rot.x, this.rot.y, 0);
      const cy = BODY.height / 2;
      this.world.position.set(0, cy - cy * Math.cos(this.rot.x), -cy * Math.sin(this.rot.x));
    }

    // Layers
    if (this.loading) this.tLoading += dt;
    for (const [key, l] of this.layers) {
      if (!l.ready) continue;
      const a = l.a;
      if (l.leaving) {
        damp(a, "opacity", 0, 10, dt);
        damp(a, "scale", 0.9, 8, dt);
        damp(a, "dy", -0.08, 8, dt);
        damp(a, "rx", 0.4, 8, dt);
        busy = true;
        if (a.opacity < 0.02) {
          this.removeLayer(key);
          continue;
        }
      } else {
        const base = l.p.garment ? 1 : 0.9;
        const pulse = this.loading && l.p.garment ? base * (0.7 + 0.3 * Math.sin(this.tLoading * 2.4)) : base;
        busy = damp(a, "opacity", pulse, this.loading ? 14 : 7, dt) || busy;
        busy = damp(a, "scale", 1, 7, dt) || busy;
        busy = damp(a, "dy", 0, 7, dt) || busy;
        busy = damp(a, "rx", 0, 7, dt) || busy;
        if (this.loading && l.p.garment) busy = true;
      }
      l.mat.opacity = a.opacity;
      l.mesh.scale.setScalar(a.scale);
      l.mesh.position.set(l.p.x, l.p.y + a.dy, l.p.z);
      l.mesh.rotation.x = a.rx;
    }

    this.render();
    this.dirty = false;
    if (busy) this.raf = requestAnimationFrame(this.tick);
    else this.last = 0;
  };

  private render() {
    this.renderer.render(this.scene, this.camera);
    if (!this.readyFired) {
      this.readyFired = true;
      this.cb.onReady?.();
    }
  }

  /* ---------- input ---------- */

  private onPointerDown = (e: PointerEvent) => {
    this.down = { x: e.clientX, y: e.clientY, t: performance.now() };
  };

  private onPointerUp = (e: PointerEvent) => {
    const d = this.down;
    this.down = null;
    if (e.pointerType === "touch") this.parallaxTarget = { x: 0, y: 0 };
    this.invalidate();
    if (!d) return;
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 12 || performance.now() - d.t > 600) return;
    this.tap(e.clientX, e.clientY);
  };

  private onPointerMove = (e: PointerEvent) => {
    const r = this.container.getBoundingClientRect();
    this.parallaxTarget = { x: ((e.clientX - r.left) / r.width - 0.5) * 2, y: ((e.clientY - r.top) / r.height - 0.5) * 2 };
    if (this.settings.motion) this.invalidate();
  };

  private onPointerLeave = () => {
    this.down = null;
    this.parallaxTarget = { x: 0, y: 0 };
    if (this.settings.motion) this.invalidate();
  };

  private onVisibility = () => {
    if (!document.hidden) this.invalidate();
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
    this.cb.onFallback("context-lost");
  };

  private tap(cx: number, cy: number) {
    const r = this.container.getBoundingClientRect();
    const ndc = new Vector2(((cx - r.left) / r.width) * 2 - 1, -(((cy - r.top) / r.height) * 2 - 1));
    this.raycaster.setFromCamera(ndc, this.camera);
    const targets: Object3D[] = [];
    for (const l of this.layers.values()) if (!l.leaving && l.ready) targets.push(l.mesh);
    targets.push(this.mannequin.group);
    const hits = this.raycaster.intersectObjects(targets, true);
    let nearestLayer: StageSlot | null = null;
    for (const hit of hits) {
      const slot = hit.object.userData?.slot as StageSlot | undefined;
      if (slot) {
        if (this.alphaAt(hit) < 0.1) {
          nearestLayer ??= slot; // tapped the see-through part of a garment plane; keep looking behind it
          continue;
        }
        this.cb.onSlot(slot);
        return;
      }
      // the body itself
      this.cb.onSlot(slotAtHeight(hit.point.y));
      return;
    }
    // Nothing opaque behind (e.g. the gap between trouser legs): the nearest garment is what they meant.
    if (nearestLayer) this.cb.onSlot(nearestLayer);
  }

  /** Alpha of a garment texture under a hit, so taps fall through transparent areas. */
  private alphaAt(hit: Intersection): number {
    const mesh = hit.object as Mesh;
    const mat = mesh.material as MeshStandardMaterial;
    const img = mat.map?.image as HTMLCanvasElement | undefined;
    if (!hit.uv || !img || typeof img.getContext !== "function") return 1;
    try {
      const ctx = img.getContext("2d", { willReadFrequently: true });
      if (!ctx) return 1;
      const x = Math.min(img.width - 1, Math.max(0, Math.floor(hit.uv.x * img.width)));
      const y = Math.min(img.height - 1, Math.max(0, Math.floor((1 - hit.uv.y) * img.height)));
      return ctx.getImageData(x, y, 1, 1).data[3] / 255;
    } catch {
      return 1;
    }
  }
}
