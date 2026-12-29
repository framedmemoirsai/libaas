// A procedural 3D figure that wears the look: every garment is a real volume, so it
// holds up from any angle. Plain three.js; units are metres, y up, facing +z.

import {
  BufferGeometry,
  CanvasTexture,
  CapsuleGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshStandardMaterial,
  MirroredRepeatWrapping,
  RepeatWrapping,
  SRGBColorSpace,
  SphereGeometry,
  Texture,
  TorusGeometry,
  TubeGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  Vector3,
  DoubleSide,
} from "three";
import type { Fabric, Garment, Look } from "@/lib/types";
import { shapeFor } from "@/lib/stage/silhouettes";
import { estimateGarmentBox, loadBitmap } from "@/lib/stage/textures";
import { photoUrl } from "@/lib/client";
import { applyStance, handTurn, POSES } from "./pose";

/** One cross-section of a tube: centre, half width, half depth, depth of the cloth folds. */
type Ring = [x: number, y: number, z: number, rx: number, rz: number, fold?: number];

/** Lofts elliptical rings (bottom to top or top to bottom) into a smooth tube. `gap` leaves the front open. */
interface LoftOptions {
  gap?: number;
  seg?: number;
  sub?: number;
  folds?: number;
  /** Only this part of the way round, in radians from the front. */
  arc?: [number, number];
  /** Map the texture as a front view would see it: top and bottom heights of the garment,
   *  and the slice of the texture's width this piece uses. */
  front?: { top: number; bottom: number; u?: [number, number] };
}

/** Extra rings in between, on a smooth curve through the given ones. */
function smooth(rings: Ring[], sub: number) {
  const fine: Ring[] = [];
  for (let i = 0; i < rings.length - 1; i++) {
    const [p0, p1, p2, p3] = [rings[Math.max(0, i - 1)], rings[i], rings[i + 1], rings[Math.min(rings.length - 1, i + 2)]];
    for (let s = 0; s < sub; s++) {
      const t = s / sub;
      const cr = (k: number) => {
        const a = p0[k] ?? 0, b = p1[k] ?? 0, c = p2[k] ?? 0, d = p3[k] ?? 0;
        return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
      };
      fine.push([cr(0), cr(1), cr(2), cr(3), cr(4), cr(5)]);
    }
  }
  fine.push(rings[rings.length - 1]);
  return fine;
}

export function loft(rings: Ring[], { gap = 0, seg = 56, sub = 6, folds = 11, arc, front }: LoftOptions = {}) {
  const fine = smooth(rings, sub);

  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  let v = 0;
  fine.forEach((r, i) => {
    if (i) v += Math.hypot(r[0] - fine[i - 1][0], r[1] - fine[i - 1][1], r[2] - fine[i - 1][2]);
    const around = 2 * Math.PI * Math.sqrt((r[3] ** 2 + r[4] ** 2) / 2);
    for (let j = 0; j <= seg; j++) {
      const a = arc ? arc[0] + (j / seg) * (arc[1] - arc[0]) : gap / 2 + (j / seg) * (Math.PI * 2 - gap); // 0 = front
      const f = 1 + (r[5] ?? 0) * (Math.sin(a * folds + i * 0.11) * 0.7 + Math.sin(a * 5 - i * 0.23) * 0.3);
      pos.push(r[0] + Math.sin(a) * r[3] * f, r[1], r[2] + Math.cos(a) * r[4] * f);
      if (front) {
        const [u0, u1] = front.u ?? [0, 1];
        uv.push(u0 + ((Math.sin(a) + 1) / 2) * (u1 - u0), (r[1] - front.bottom) / (front.top - front.bottom));
      } else uv.push((j / seg) * Math.max(1, around * 5), v * 5);
    }
  });
  const down = fine[0][1] > fine[fine.length - 1][1];
  for (let i = 0; i < fine.length - 1; i++)
    for (let j = 0; j < seg; j++) {
      const a = i * (seg + 1) + j, b = a + seg + 1;
      if (down) idx.push(a, b, a + 1, b, b + 1, a + 1);
      else idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (!gap && !arc) {
    // a closed tube's first and last columns are the same points: share their normals so no seam shows
    const n = g.attributes.normal;
    for (let i = 0; i < fine.length; i++) {
      const a = i * (seg + 1), b = a + seg;
      const m = new Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
      n.setXYZ(a, m.x, m.y, m.z);
      n.setXYZ(b, m.x, m.y, m.z);
    }
  }
  return g;
}

/** Like `loft`, but every ring turns to face along the path, so a tube can bend (an arm at the elbow).
 *  The first `lead` rings stay level: they are the shoulder. */
function sweep(rings: Ring[], lead: number, { seg = 40, sub = 6, folds = 7, front = false } = {}) {
  const fine = smooth(rings, sub);
  const centre = fine.map((r) => new Vector3(r[0], r[1], r[2]));
  const length = [0];
  for (let i = 1; i < centre.length; i++) length.push(length[i - 1] + centre[i].distanceTo(centre[i - 1]));
  const total = length[length.length - 1];
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const down = new Vector3(0, -1, 0), along = new Vector3(), ahead = new Vector3(0, 0, 1), side = new Vector3();
  fine.forEach((r, i) => {
    along.subVectors(centre[Math.min(fine.length - 1, i + 1)], centre[Math.max(0, i - 1)]).normalize();
    if (i < lead * sub) along.lerp(down, 1 - i / (lead * sub)).normalize();
    ahead.addScaledVector(along, -ahead.dot(along)).normalize(); // carried ring to ring, so it never twists
    side.crossVectors(ahead, along);
    const around = 2 * Math.PI * Math.sqrt((r[3] ** 2 + r[4] ** 2) / 2);
    for (let j = 0; j <= seg; j++) {
      const a = (j / seg) * Math.PI * 2;
      const f = 1 + (r[5] ?? 0) * (Math.sin(a * folds + i * 0.11) * 0.7 + Math.sin(a * 5 - i * 0.23) * 0.3);
      const x = Math.sin(a) * r[3] * f, z = Math.cos(a) * r[4] * f;
      pos.push(r[0] + side.x * x + ahead.x * z, r[1] + side.y * x + ahead.y * z, r[2] + side.z * x + ahead.z * z);
      if (front) uv.push((Math.sin(a) + 1) / 2, 1 - length[i] / total);
      else uv.push((j / seg) * Math.max(1, around * 5), length[i] * 5);
    }
  });
  for (let i = 0; i < fine.length - 1; i++)
    for (let j = 0; j < seg; j++) {
      const a = i * (seg + 1) + j, b = a + seg + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const n = g.attributes.normal; // no seam
  for (let i = 0; i < fine.length; i++) {
    const a = i * (seg + 1), b = a + seg;
    const m = new Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    n.setXYZ(a, m.x, m.y, m.z);
    n.setXYZ(b, m.x, m.y, m.z);
  }
  return g;
}

/* ---------- cloth ---------- */

/** A small woven or knitted tile; `base` null gives the grey height map used for relief. */
function weave(fabric: Fabric, base: string | null) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d")!;
  x.fillStyle = base ?? "#808080";
  x.fillRect(0, 0, 128, 128);
  const k = base ? 0.5 : 1;
  const stroke = (style: string, width: number) => ((x.strokeStyle = style), (x.lineWidth = width));
  const line = (x0: number, y0: number, x1: number, y1: number) => (x.beginPath(), x.moveTo(x0, y0), x.lineTo(x1, y1), x.stroke());
  if (fabric === "knit" || fabric === "wool") {
    for (let i = 0; i < 128; i += 16)
      for (let j = -8; j < 128; j += 8) {
        stroke(`rgba(255,255,255,${0.22 * k})`, 3);
        line(i + 2, j, i + 8, j + 7);
        stroke(`rgba(0,0,0,${0.2 * k})`, 3);
        line(i + 14, j, i + 8, j + 7);
      }
  } else if (fabric === "denim") {
    stroke(`rgba(255,255,255,${0.2 * k})`, 1.5);
    for (let i = -128; i < 128; i += 5) line(i, 128, i + 128, 0);
  } else if (fabric !== "leather" && fabric !== "silk") {
    for (let i = 0; i < 128; i += 3) {
      stroke(`rgba(255,255,255,${0.16 * k})`, 1);
      line(0, i, 128, i);
      stroke(`rgba(0,0,0,${0.14 * k})`, 1);
      line(i, 0, i, 128);
    }
  }
  return c;
}

export class Wardrobe3D {
  private materials = new Map<string, MeshStandardMaterial>();
  private textures: Texture[] = [];
  /** Resolves when the photo fabrics asked for so far have arrived. */
  pending: Promise<unknown>[] = [];
  constructor(private onPhoto: () => void = () => {}) {}

  private tex(canvas: HTMLCanvasElement, color: boolean) {
    const t = new CanvasTexture(canvas);
    t.wrapS = t.wrapT = RepeatWrapping;
    if (color) t.colorSpace = SRGBColorSpace;
    t.anisotropy = 4;
    this.textures.push(t);
    return t;
  }

  /** Cloth straight from the photo. Several images are laid side by side. */
  photo(key: string, urls: string[], color: string) {
    let m = this.materials.get(key);
    if (m) return m;
    m = new MeshStandardMaterial({ color, roughness: 0.82, side: DoubleSide });
    this.materials.set(key, m);
    const mat = m;
    this.pending.push(
      Promise.all(urls.map(loadBitmap))
        .then((bmps) => {
          const c = document.createElement("canvas");
          c.width = bmps.reduce((n, b) => n + b.width, 0);
          c.height = bmps[0].height;
          const x = c.getContext("2d")!;
          bmps.reduce((at, b) => (x.drawImage(b, at, 0), at + b.width), 0);
          const t = this.tex(c, true);
          t.wrapS = t.wrapT = MirroredRepeatWrapping;
          mat.map = t;
          mat.color.set("#ffffff");
          mat.needsUpdate = true;
          this.onPhoto();
        })
        .catch(() => {}),
    );
    return m;
  }

  plain(color: string, roughness = 0.75) {
    const key = `plain:${color}:${roughness}`;
    let m = this.materials.get(key);
    if (!m) this.materials.set(key, (m = new MeshStandardMaterial({ color, roughness, side: DoubleSide })));
    return m;
  }

  cloth(g: Garment) {
    const key = `${g.id}:${g.updated_at}:${g.color_hex}:${g.fabric_class}`;
    let m = this.materials.get(key);
    if (m) return m;
    m = new MeshStandardMaterial({
      map: this.tex(weave(g.fabric_class, g.color_hex), true),
      bumpMap: this.tex(weave(g.fabric_class, null), false),
      bumpScale: g.fabric_class === "knit" || g.fabric_class === "wool" ? 2.2 : 0.9,
      roughness: g.fabric_class === "silk" ? 0.42 : g.fabric_class === "leather" ? 0.5 : 0.88,
      side: DoubleSide,
    });
    this.materials.set(key, m);
    // Shoes are photographed as a pair with floor between them, so they keep their colour instead.
    if (g.has_photo && g.category !== "shoes") {
      const mat = m;
      this.pending.push(
        loadBitmap(photoUrl(g))
          .then((bmp) => {
            // The middle of the garment in its photo is the closest thing to its real fabric.
            const b = estimateGarmentBox(bmp);
            const c = document.createElement("canvas");
            c.width = c.height = 256;
            // Trousers split in the middle, so sample inside one leg.
            const [x, y, cw, ch] = g.category === "bottom" ? [0.24, 0.16, 0.16, 0.3] : [0.22, 0.36, 0.18, 0.28];
            c.getContext("2d")!.drawImage(bmp, b.x + b.w * x, b.y + b.h * y, b.w * cw, b.h * ch, 0, 0, 256, 256);
            const t = this.tex(c, true);
            t.wrapS = t.wrapT = MirroredRepeatWrapping;
            mat.map = t;
            mat.needsUpdate = true;
            this.onPhoto();
          })
          .catch(() => {}),
      );
    }
    return m;
  }

  dispose() {
    this.materials.forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
    this.materials.clear();
    this.textures = [];
  }
}

/* ---------- the figure ---------- */

/** Matte white shop mannequin: no face, no hair. */
const SKIN = "#e9e6e1";

export function disposeGroup(group: Group) {
  group.traverse((o) => (o as Mesh).geometry?.dispose());
}

/** A relaxed hand hanging from the wrist, palm to the thigh. `s` is the side. */
function hand(s: number, mat: MeshStandardMaterial) {
  const group = new Group();
  const part = (rings: Ring[]) => group.add(new Mesh(loft(rings, { seg: 16, sub: 4 }), mat));
  part([[0, 0.012, 0, 0.019, 0.019], [0, -0.012, 0.001, 0.014, 0.022], [0, -0.042, 0.002, 0.012, 0.029], [0, -0.072, 0.002, 0.01, 0.028], [0, -0.084, 0.002, 0.004, 0.022]]);
  // fingers, front to back: [across the palm, length, curl in radians]
  for (const [z, len, curl] of [[0.017, 0.058, 0.55], [0.006, 0.065, 0.75], [-0.005, 0.061, 0.95], [-0.016, 0.049, 1.15]]) {
    const at = (t: number, r: number): Ring => [(-s * len * (1 - Math.cos(curl * t))) / curl, -0.07 - (len * Math.sin(curl * t)) / curl, z, r, r];
    part([at(0, 0.0072), at(0.35, 0.0068), at(0.7, 0.006), at(0.93, 0.0052), at(1, 0.0015)]);
  }
  part([[-s * 0.002, -0.016, 0.016, 0.011, 0.012], [-s * 0.008, -0.038, 0.03, 0.0095, 0.01], [-s * 0.015, -0.058, 0.033, 0.0075, 0.0075], [-s * 0.022, -0.074, 0.032, 0.006, 0.006], [-s * 0.025, -0.081, 0.031, 0.0015, 0.0015]]);
  return group;
}

/** A tube lofted along the foot: rings are [z, height of the centre, half width, half height]. */
function along(x: number, rings: [number, number, number, number][]) {
  const g = loft(rings.map(([z, y, rx, ry]): Ring => [x, z, -y, rx, ry]), { seg: 24, sub: 5 });
  g.rotateX(Math.PI / 2);
  return g;
}

/** A strappy stiletto sandal with the foot raised on it. `x` is where the leg stands. */
function sandal(x: number, leather: MeshStandardMaterial, skin: MeshStandardMaterial, metal: MeshStandardMaterial) {
  const group = new Group();
  const add = (geo: BufferGeometry, mat: MeshStandardMaterial) => group.add(new Mesh(geo, mat)).children.at(-1) as Mesh;
  const strap = (points: [number, number, number][], r = 0.0042) =>
    add(new TubeGeometry(new CatmullRomCurve3(points.map(([dx, y, z]) => new Vector3(x + dx, y, z))), 32, r, 8), leather);
  // the foot: heel up, ball and toes flat
  add(along(x, [[-0.044, 0.098, 0.006, 0.008], [-0.03, 0.102, 0.023, 0.024], [0.005, 0.085, 0.024, 0.024], [0.05, 0.047, 0.028, 0.02], [0.085, 0.027, 0.033, 0.015], [0.12, 0.02, 0.028, 0.01], [0.14, 0.017, 0.008, 0.005]]), skin);
  add(along(x, [[-0.048, 0.082, 0.004, 0.004], [-0.038, 0.078, 0.027, 0.006], [0.005, 0.059, 0.022, 0.006], [0.05, 0.024, 0.027, 0.006], [0.085, 0.008, 0.036, 0.006], [0.125, 0.008, 0.029, 0.006], [0.15, 0.008, 0.006, 0.004]]), leather);
  add(new CylinderGeometry(0.0095, 0.0055, 0.078, 14), leather).position.set(x, 0.039, -0.032);
  // two crossing straps and one across the toes
  strap([[-0.036, 0.012, 0.072], [-0.018, 0.043, 0.082], [0.006, 0.046, 0.09], [0.033, 0.016, 0.104]]);
  strap([[0.036, 0.012, 0.072], [0.018, 0.043, 0.082], [-0.006, 0.047, 0.09], [-0.033, 0.016, 0.104]]);
  strap([[-0.033, 0.01, 0.116], [-0.016, 0.031, 0.118], [0.016, 0.031, 0.118], [0.033, 0.01, 0.116]]);
  // ankle strap, the upright behind the heel, and the buckle
  const ankle = add(new TorusGeometry(0.029, 0.0042, 8, 40), leather);
  ankle.position.set(x, 0.132, -0.01);
  ankle.rotation.x = Math.PI / 2 + 0.14;
  strap([[0, 0.084, -0.044], [0, 0.11, -0.044], [0, 0.135, -0.039]], 0.0065);
  add(new TorusGeometry(0.007, 0.0017, 6, 4), metal).position.set(x + Math.sign(x) * 0.031, 0.132, -0.008);
  return group;
}

/** Body plus whatever the look puts on it. Meshes carry `userData.slot` for taps. */
export function buildFigure(look: Look | null, byId: Map<string, Garment>, w: Wardrobe3D, poseIndex = 0) {
  const pose = POSES[poseIndex % POSES.length];
  const root = new Group();
  const add = (geo: BufferGeometry, mat: MeshStandardMaterial, slot?: string, at?: [number, number, number]) => {
    const m = new Mesh(geo, mat);
    if (at) m.position.set(...at);
    if (slot) m.userData.slot = slot;
    root.add(m);
    return m;
  };
  const get = (id: string | null | undefined) => (id ? byId.get(id) : undefined);
  const top = get(look?.top_id), bottom = get(look?.bottom_id), layer = get(look?.layer_id), shoes = get(look?.shoes_id);
  const skin = w.plain(SKIN, 0.62);
  const heels = !!shoes && /heel|sandal|stiletto/i.test(shoes.name);

  // Torso, neck and head in one surface, so there is no join at the chin. The head is a plain egg: no features.
  add(loft([
    [0, 0.89, 0, 0.09, 0.05], [0, 0.96, 0, 0.16, 0.1], [0, 1.03, 0, 0.145, 0.095], [0, 1.12, 0, 0.105, 0.075], [0, 1.22, 0.004, 0.122, 0.086], [0, 1.31, 0.014, 0.14, 0.1], [0, 1.4, 0, 0.158, 0.082], [0, 1.455, 0, 0.125, 0.062],
    // the neck widens into the head a little at a time, with no step under the chin
    [0, 1.497, 0, 0.06, 0.052], [0, 1.522, 0, 0.046, 0.044], [0, 1.55, 0.001, 0.041, 0.042], [0, 1.575, 0.003, 0.041, 0.044], [0, 1.595, 0.006, 0.045, 0.052], [0, 1.615, 0.007, 0.052, 0.063],
    [0, 1.64, 0.006, 0.061, 0.074], [0, 1.668, 0.004, 0.068, 0.082], [0, 1.698, 0.003, 0.07, 0.084], [0, 1.728, 0.002, 0.064, 0.077], [0, 1.755, 0.002, 0.05, 0.06], [0, 1.773, 0.002, 0.031, 0.037], [0, 1.781, 0.002, 0.002, 0.002],
  ]), skin);

  // Arms and legs
  const armAt = (s: number, t: number): [number, number, number] => {
    // shoulder → elbow → wrist
    const { elbow, wrist } = pose.arms[s < 0 ? 0 : 1];
    const a = new Vector3(s * 0.162, 1.415, 0), b = new Vector3(s * elbow[0], elbow[1], elbow[2]), c = new Vector3(s * wrist[0], wrist[1], wrist[2]);
    const p = t < 0.5 ? a.lerp(b, t * 2) : b.lerp(c, (t - 0.5) * 2);
    return [p.x, p.y, p.z];
  };
  /** The rounded top of a shoulder: rings from inside the torso down to the joint, so an arm or sleeve
   *  of radius `r` carries on from the shoulder line instead of ending in a ball. */
  const shoulder = (s: number, r: number): Ring[] => [
    [s * 0.126, 1.415 + r, 0, r * 0.1, r * 0.1],
    [s * 0.14, 1.415 + r * 0.86, 0, r * 0.56, r * 0.66],
    [s * 0.153, 1.415 + r * 0.53, 0, r * 0.86, r * 0.92],
  ];
  const arm = (s: number, from: number, to: number, r0: number, r1: number, mat: MeshStandardMaterial, slot?: string, fold = 0) => {
    const rings: Ring[] = from ? [] : shoulder(s, r0);
    for (let i = 0; i <= 6; i++) {
      const u = i / 6, r = r0 + (r1 - r0) * u;
      rings.push([...armAt(s, from + (to - from) * u), r, r, fold * Math.sin(u * Math.PI)]);
    }
    add(sweep(rings, from ? 0 : 3, { folds: 6 }), mat, slot);
  };
  /** A sleeve wearing its own strip of the photo: [distance down the arm, radius, fold]. */
  const sleeve = (s: number, steps: [number, number, number?][], mat: MeshStandardMaterial, slot: string) => {
    const rings: Ring[] = [...shoulder(s, steps[0][1]), ...steps.map(([t, r, f]): Ring => [...armAt(s, t), r, r, f ?? 0])];
    add(sweep(rings, 3, { front: true }), mat, slot);
  };
  for (const s of [-1, 1]) {
    arm(s, 0, 1, 0.037, 0.019, skin);
    const h = hand(s, skin);
    h.position.set(...armAt(s, 1));
    h.quaternion.copy(handTurn(pose.arms[s < 0 ? 0 : 1], s));
    root.add(h);
    const shin = add(loft([[s * 0.082, 0.93, 0, 0.078, 0.082], [s * 0.084, 0.72, 0, 0.058, 0.062], [s * 0.084, 0.49, 0.004, 0.038, 0.041], [s * 0.084, 0.35, -0.006, 0.043, 0.046], [s * 0.084, 0.14, -0.008, 0.024, 0.027], ...((heels ? [[s * 0.088, 0.095, -0.016, 0.022, 0.025]] : [[s * 0.084, 0.09, 0, 0.024, 0.027], [s * 0.084, 0.04, 0.005, 0.028, 0.032]]) as Ring[])]), skin);
    shin.userData.leg = s;
  }

  // A garment with cloth cut from its photo is worn as that piece
  const gown = top?.fit?.cut === "gown" ? top.fit : undefined;
  const kurti = top?.fit?.cut === "kurti" ? top.fit : undefined;
  // A knee-length kurta: closed to the hips, then front and back panels with side slits
  const kurta = top?.fit?.cut === "kurta" ? top.fit : undefined;
  if (kurta) {
    const id = top!.id;
    const mat = w.photo(`${id}:body`, [kurta.a], top!.color_hex), arms = w.photo(`${id}:sleeve`, [kurta.b], top!.color_hex);
    const upper: Ring[] = [[0, 1.488, 0, 0.078, 0.058], [0, 1.455, 0, 0.148, 0.08], [0, 1.4, 0, 0.172, 0.096], [0, 1.31, 0.014, 0.153, 0.116], [0, 1.22, 0.004, 0.134, 0.1], [0, 1.12, 0, 0.128, 0.098], [0, 1.02, 0, 0.172, 0.122], [0, 0.93, 0, 0.2, 0.14]];
    const lower: Ring[] = [[0, 0.93, 0, 0.2, 0.14], [0, 0.8, 0, 0.214, 0.148], [0, 0.65, 0, 0.222, 0.154, 0.015], [0, 0.52, 0, 0.23, 0.158, 0.025], [0, 0.4, 0, 0.238, 0.162, 0.03]];
    const span = { top: upper[0][1], bottom: lower[lower.length - 1][1] };
    const half = Math.PI / 2, slit = 0.22;
    // the texture holds the front on its left half and the back on its right
    add(loft(upper, { arc: [-half, half], front: { ...span, u: [0, 0.5] } }), mat, "top");
    add(loft(upper, { arc: [half, half * 3], front: { ...span, u: [0.5, 1] } }), mat, "top");
    add(loft(lower, { arc: [slit - half, half - slit], front: { ...span, u: [0, 0.5] } }), mat, "top");
    add(loft(lower, { arc: [half + slit, half * 3 - slit], front: { ...span, u: [0.5, 1] } }), mat, "top");
    for (const s of [-1, 1]) {
      sleeve(s, [[0, 0.048], [0.25, 0.043], [0.5, 0.038], [0.7, 0.037]], arms, "top"); // three-quarter
    }
  }
  // A hip-length collared shirt, with sleeves gathered along the forearm and tied at the cuff
  const shirt = top?.fit?.cut === "shirt" ? top.fit : undefined;
  if (shirt) {
    const id = top!.id;
    const mat = w.photo(`${id}:body`, [shirt.a], top!.color_hex), arms = w.photo(`${id}:sleeve`, [shirt.b], top!.color_hex);
    const rings: Ring[] = [[0, 1.488, 0, 0.078, 0.058], [0, 1.455, 0, 0.158, 0.084], [0, 1.4, 0, 0.184, 0.1], [0, 1.31, 0.012, 0.166, 0.122], [0, 1.2, 0.004, 0.148, 0.108, 0.02], [0, 1.1, 0, 0.152, 0.11, 0.025], [0, 1.0, 0, 0.186, 0.132, 0.02], [0, 0.9, 0, 0.206, 0.146, 0.025]];
    const span = { top: rings[0][1], bottom: rings[rings.length - 1][1] };
    add(loft(rings, { arc: [-Math.PI / 2, Math.PI / 2], front: { ...span, u: [0, 0.5] } }), mat, "top");
    add(loft(rings, { arc: [Math.PI / 2, Math.PI * 1.5], front: { ...span, u: [0.5, 1] } }), mat, "top");
    const solid = w.plain(top!.color_hex, 0.6);
    // the turned-down collar, open at the throat
    add(loft([[0, 1.518, 0.002, 0.052, 0.05], [0, 1.482, 0.012, 0.102, 0.088]], { gap: 0.85 }), solid, "top");
    for (const s of [-1, 1]) {
      sleeve(s, [[0, 0.054], [0.2, 0.05], [0.4, 0.046], [0.5, 0.052, 0.04], [0.56, 0.044], [0.62, 0.052, 0.05], [0.68, 0.043], [0.74, 0.049, 0.05], [0.8, 0.039], [0.86, 0.043, 0.04], [0.9, 0.034]], arms, "top");
      arm(s, 0.89, 0.99, 0.031, 0.03, solid, "top"); // cuff
      const [x, y, z] = armAt(s, 0.9);
      for (const [dx, drop] of [[0.012, 0.11], [0.03, 0.085]]) {
        const tie = new CatmullRomCurve3([new Vector3(x + s * 0.02, y, z + 0.022), new Vector3(x + s * (0.026 + dx), y - drop * 0.45, z + 0.032), new Vector3(x + s * (0.022 + dx), y - drop, z + 0.03)]);
        add(new TubeGeometry(tie, 16, 0.0032, 6), solid, "top");
      }
    }
  }
  if (gown || kurti) {
    const fit = (gown ?? kurti)!, id = top!.id;
    const mat = w.photo(`${id}:body`, [fit.a], top!.color_hex), arms = w.photo(`${id}:sleeve`, [fit.b], top!.color_hex);
    const yoke: Ring[] = [[0, 1.488, 0, 0.078, 0.058], [0, 1.455, 0, 0.148, 0.08], [0, 1.4, 0, 0.172, 0.096], [0, 1.31, 0.014, 0.153, 0.116], [0, 1.22, 0.004, 0.134, 0.1]];
    const rest: Ring[] = gown
      ? [[0, 1.12, 0, 0.119, 0.091], [0, 1.03, 0, 0.158, 0.11], [0, 0.95, 0, 0.18, 0.124, 0.01], [0, 0.78, 0, 0.196, 0.136, 0.03], [0, 0.56, 0, 0.218, 0.156, 0.06], [0, 0.32, 0, 0.255, 0.182, 0.09], [0, heels ? 0.078 : 0.055, 0, 0.29, 0.205, 0.12]]
      : [[0, 1.12, 0, 0.128, 0.098, 0.02], [0, 1.02, 0, 0.172, 0.122, 0.02], [0, 0.93, 0, 0.2, 0.138, 0.035], [0, 0.84, 0, 0.212, 0.148, 0.05]];
    const body = [...yoke, ...rest];
    add(loft(body, { seg: 80, front: { top: body[0][1], bottom: body[body.length - 1][1] } }), mat, "top");
    for (const s of [-1, 1]) {
      sleeve(s, gown
        ? [[0, 0.047], [0.25, 0.038], [0.5, 0.032], [0.66, 0.031], [0.74, 0.046, 0.08], [0.86, 0.064, 0.2], [0.96, 0.086, 0.3]]
        : [[0, 0.048], [0.25, 0.043], [0.5, 0.039], [0.75, 0.038, 0.04], [0.96, 0.04]], arms, "top");
    }
    if (kurti) add(loft([[0, 1.478, 0.006, 0.077, 0.064], [0, 1.528, 0.008, 0.052, 0.052]], { gap: 0.5 }), mat, "top");
  }

  const jeans = bottom?.fit && /-jeans$/.test(bottom.fit.cut) ? bottom.fit : undefined;
  if (jeans && !gown) {
    const span = { top: 1.1, bottom: 0.04 };
    const seat = w.photo(`${bottom!.id}:both`, [jeans.a, jeans.b], bottom!.color_hex);
    const hips: Ring[] = [[0, 1.1, 0, 0.122, 0.09], [0, 1.02, 0, 0.158, 0.108], [0, 0.95, 0, 0.178, 0.118], [0, 0.88, 0, 0.17, 0.108], [0, 0.83, 0, 0.11, 0.07], [0, 0.805, 0, 0.02, 0.025]];
    add(loft(hips, { front: span }), seat, "bottom");
    for (const s of [-1, 1]) {
      const hem = heels ? 0.075 : 0.035;
      const leg: Ring[] = jeans.cut === "straight-jeans" // one easy width from the knee down
        ? [[s * 0.084, 0.95, 0, 0.09, 0.106], [s * 0.09, 0.8, 0, 0.084, 0.09], [s * 0.095, 0.5, 0.002, 0.07, 0.075, 0.03], [s * 0.097, 0.3, 0, 0.069, 0.073, 0.02], [s * 0.097, hem, 0.004, 0.07, 0.078, 0.04]]
        : jeans.cut === "bootcut-jeans" // close to the knee, then opening over the shoe
        ? [[s * 0.084, 0.95, 0, 0.09, 0.106], [s * 0.089, 0.8, 0, 0.082, 0.089], [s * 0.093, 0.5, 0.002, 0.058, 0.064, 0.03], [s * 0.096, 0.3, 0, 0.063, 0.067, 0.02], [s * 0.096, hem, 0.004, 0.082, 0.092, 0.035]]
        : [[s * 0.084, 0.95, 0, 0.09, 0.106], [s * 0.092, 0.8, 0, 0.088, 0.094], [s * 0.104, 0.56, 0, 0.09, 0.094, 0.035], [s * 0.114, 0.3, 0, 0.096, 0.1, 0.045], [s * 0.112, hem, 0.004, 0.1, 0.108, 0.06]];
      const front = w.photo(`${bottom!.id}:${s}`, [s < 0 ? jeans.a : jeans.b], bottom!.color_hex);
      add(loft(leg, { folds: 7, arc: [-Math.PI / 2, Math.PI / 2], front: span }), front, "bottom").userData.leg = s;
      // The photo only shows the front, so the back takes plain cloth from low on the leg
      add(loft(leg, { folds: 7, arc: [Math.PI / 2, Math.PI * 1.5], front: { top: 2.9, bottom: -0.05 } }), front, "bottom").userData.leg = s;
    }
  }

  // Bottoms
  if (bottom && !jeans) {
    const mat = w.cloth(bottom), short = shapeFor(bottom) === "shorts";
    add(loft([[0, 1.1, 0, 0.142, 0.102], [0, 1.0, 0, 0.17, 0.118], [0, 0.92, 0, 0.172, 0.11], [0, 0.85, 0, 0.13, 0.078], [0, 0.82, 0, 0.04, 0.035]]), mat, "bottom");
    for (const s of [-1, 1]) {
      const leg: Ring[] = short
        ? [[s * 0.088, 0.92, 0, 0.096, 0.104], [s * 0.098, 0.7, 0, 0.09, 0.094, 0.025], [s * 0.104, 0.52, 0, 0.082, 0.084, 0.04]]
        : [[s * 0.086, 0.94, 0, 0.094, 0.108], [s * 0.092, 0.72, 0, 0.082, 0.087, 0.015], [s * 0.093, 0.48, 0.002, 0.064, 0.069, 0.05], [s * 0.094, 0.28, 0, 0.064, 0.067, 0.02], [s * 0.094, 0.14, 0, 0.058, 0.064, 0.06], [s * 0.094, 0.095, 0.004, 0.064, 0.072, 0.07]];
      add(loft(leg, { folds: 8 }), mat, "bottom").userData.leg = s;
    }
    add(loft([[0, 1.075, 0, 0.152, 0.11], [0, 1.108, 0, 0.146, 0.106]]), mat, "bottom");
  }

  // Top
  const topShape = top ? shapeFor(top) : null;
  if (top && !top.fit) {
    const mat = w.cloth(top);
    const kurta = topShape === "kurta", tee = topShape === "tee";
    const body: Ring[] = [[0, 1.525, 0, 0.066, 0.064], [0, 1.485, 0, 0.158, 0.09], [0, 1.43, 0, 0.214, 0.118], [0, 1.31, 0.004, 0.19, 0.138, 0.012], [0, 1.16, 0, 0.162, 0.118, 0.03]];
    body.push(...((kurta ? [[0, 1.05, 0, 0.17, 0.124, 0.02], [0, 0.92, 0, 0.198, 0.142, 0.025], [0, 0.72, 0, 0.21, 0.15, 0.055], [0, 0.57, 0, 0.218, 0.156, 0.08]] : [[0, 1.08, 0, 0.165, 0.12, 0.05], [0, 0.99, 0, 0.184, 0.132, 0.025]]) as Ring[]));
    add(loft(body), mat, "top");
    for (const s of [-1, 1]) {
      if (tee) arm(s, 0, 0.3, 0.064, 0.052, mat, "top");
      else {
        arm(s, 0, 0.95, 0.064, kurta ? 0.04 : 0.037, mat, "top", 0.09);
        arm(s, 0.9, 0.97, 0.042, 0.041, mat, "top");
      }
    }
    if (!tee) {
      add(loft([[0, 1.515, 0.004, 0.067, 0.065], [0, 1.555, 0.004, 0.058, 0.058]], { gap: 0.35 }), mat, "top");
      const button = w.plain("#d9cdb8", 0.4);
      for (const [y, z] of [[1.44, 0.116], [1.37, 0.133], [1.3, 0.144], ...(kurta ? [] : [[1.22, 0.135], [1.14, 0.122], [1.06, 0.127]])]) add(new SphereGeometry(0.008, 10, 8), button, "top", [0, y, z]);
    } else {
      add(new TorusGeometry(0.066, 0.009, 8, 40), mat, "top", [0, 1.518, 0]).rotation.x = Math.PI / 2;
    }
  }

  // Layer
  if (layer) {
    const mat = w.cloth(layer);
    const bandi = shapeFor(layer) === "bandi";
    const body: Ring[] = [[0, 1.53, 0, 0.076, 0.074], [0, 1.495, 0, 0.17, 0.104], [0, 1.43, 0, 0.228, 0.136], [0, 1.31, 0.004, 0.208, 0.162], [0, 1.16, 0, 0.184, 0.14, 0.012], [0, 1.03, 0, 0.19, 0.142, 0.015], [0, bandi ? 0.95 : 0.9, 0, 0.204, 0.152, 0.02]];
    add(loft(body, { gap: bandi ? 0 : 0.62 }), mat, "layer");
    if (bandi) {
      add(loft([[0, 1.518, 0.004, 0.077, 0.075], [0, 1.562, 0.004, 0.066, 0.066]], { gap: 0.4 }), mat, "layer");
      const button = w.plain("#c8a96a", 0.3);
      for (const [y, z] of [[1.42, 0.14], [1.34, 0.163], [1.26, 0.163], [1.18, 0.147]]) add(new SphereGeometry(0.01, 10, 8), button, "layer", [0.004, y, z]);
    } else {
      for (const s of [-1, 1]) {
        arm(s, 0, 0.93, 0.076, 0.047, mat, "layer", 0.07);
        const lapel = add(new CapsuleGeometry(0.024, 0.2, 4, 10), mat, "layer", [s * 0.058, 1.36, 0.155]);
        lapel.scale.set(1, 1, 0.28);
        lapel.rotation.z = -s * 0.2;
      }
    }
  }

  // Shoes (bare feet otherwise)
  for (const s of [-1, 1]) {
    const x = s * 0.088;
    if (heels) {
      root.add(sandal(x, w.plain(shoes!.color_hex, 0.42), skin, w.plain("#d4af6a", 0.25)));
      root.children.at(-1)!.traverse((o) => (o.userData.slot = "shoes"));
      root.children.at(-1)!.userData.leg = s;
    } else if (shoes) {
      const mat = w.cloth(shoes);
      const sole = w.plain(/white|cream/i.test(shoes.color_name) ? "#d9d4cb" : "#4a3628", 0.7);
      add(loft([[x, 0.028, 0.045, 0.062, 0.135], [x, 0.065, 0.04, 0.06, 0.128], [x, 0.092, 0.015, 0.053, 0.085], [x, 0.125, -0.004, 0.047, 0.058], [x, 0.135, -0.004, 0.044, 0.052]]), mat, "shoes").userData.leg = s;
      add(loft([[x, 0.002, 0.045, 0.05, 0.12], [x, 0.008, 0.045, 0.067, 0.142], [x, 0.03, 0.045, 0.066, 0.14]]), sole, "shoes").userData.leg = s;
    } else {
      const foot = add(new CapsuleGeometry(0.028, 0.13, 6, 14), skin, undefined, [x * 0.96, 0.028, 0.045]);
      foot.rotation.x = Math.PI / 2;
      foot.userData.leg = s;
    }
  }

  // Watches, belts and scarves are worn; anything else stays in the wardrobe list.
  for (const a of (look?.accessory_ids ?? []).map((id) => byId.get(id))) {
    if (!a) continue;
    const name = a.name.toLowerCase(), mat = w.plain(a.color_hex, 0.35);
    if (name.includes("watch")) {
      const [x, y, z] = armAt(1, 0.96);
      add(new TorusGeometry(layer && shapeFor(layer) !== "bandi" ? 0.05 : 0.038, 0.009, 10, 32), mat, "accessory", [x, y, z]).quaternion.setFromUnitVectors(new Vector3(0, 0, 1), new Vector3(...armAt(1, 0.99)).sub(new Vector3(...armAt(1, 0.9))).normalize());
    } else if (name.includes("belt") && bottom) {
      add(loft([[0, 1.04, 0, 0.19, 0.136], [0, 1.072, 0, 0.186, 0.132]]), mat, "accessory");
    } else if (/scarf|stole|muffler|dupatta/.test(name)) {
      add(new TorusGeometry(0.085, 0.035, 14, 40), mat, "accessory", [0, 1.505, 0.015]).rotation.x = Math.PI / 2;
    }
  }

  applyStance(root, pose);
  return root;
}
