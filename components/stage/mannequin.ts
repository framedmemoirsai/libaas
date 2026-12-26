// A procedural articulated mannequin in plain three.js: matte-white lathed body,
// wooden egg head, wooden jointed arms, square metal base. Proportions come from
// BODY in layout.ts so garment layers and the body always agree.

import {
  BoxGeometry,
  CapsuleGeometry,
  CylinderGeometry,
  Group,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  SphereGeometry,
  SplineCurve,
  Vector2,
  Vector3,
  type BufferGeometry,
} from "three";
import { BODY } from "./layout";

const UP = new Vector3(0, 1, 0);
type V3 = [number, number, number];

export interface MannequinParts {
  group: Group;
  dispose: () => void;
}

export function buildMannequin(): MannequinParts {
  const white = new MeshStandardMaterial({ color: "#f3f0ea", roughness: 0.6 });
  const wood = new MeshStandardMaterial({ color: "#c9a77c", roughness: 0.52 });
  const metal = new MeshStandardMaterial({ color: "#a9a6a1", roughness: 0.35, metalness: 0.7 });
  const geometries: BufferGeometry[] = [];
  const group = new Group();
  group.name = "mannequin";

  const add = (geo: BufferGeometry, mat: MeshStandardMaterial, at: V3, extra?: (m: Mesh) => void) => {
    geometries.push(geo);
    const m = new Mesh(geo, mat);
    m.position.set(...at);
    extra?.(m);
    group.add(m);
    return m;
  };

  const ball = (at: V3, r: number, mat: MeshStandardMaterial) => add(new SphereGeometry(r, 20, 16), mat, at);

  /** A tapered cylinder from a to b. */
  const limb = (a: V3, b: V3, rTop: number, rBottom: number, mat: MeshStandardMaterial) => {
    const va = new Vector3(...a), vb = new Vector3(...b);
    const dir = vb.clone().sub(va);
    const len = dir.length();
    const q = new Quaternion().setFromUnitVectors(UP, dir.normalize().negate());
    const mid = va.clone().add(vb).multiplyScalar(0.5);
    return add(new CylinderGeometry(rTop, rBottom, len, 20, 1), mat, [mid.x, mid.y, mid.z], (m) => m.quaternion.copy(q));
  };

  // Torso: a smoothed lathe from crotch to chin, squashed front-to-back.
  const profile = [
    [0.15, BODY.crotchY - 0.02],
    [BODY.hipHalf, BODY.hipY],
    [BODY.waistHalf, BODY.waistY],
    [0.16, 1.2],
    [BODY.chestHalf, BODY.chestY],
    [0.19, 1.41],
    [0.2, BODY.shoulderY],
    [0.15, 1.485],
    [0.062, 1.515],
    [0.058, BODY.chin],
  ].map(([r, y]) => new Vector2(r, y));
  const pts = new SplineCurve(profile).getPoints(48);
  pts.unshift(new Vector2(0, BODY.crotchY - 0.02));
  pts.push(new Vector2(0, BODY.chin));
  const torso = new LatheGeometry(pts, 48);
  torso.scale(1, 1, BODY.depth);
  torso.computeVertexNormals();
  add(torso, white, [0, 0, 0]);

  // Head
  add(new SphereGeometry(1, 32, 24), wood, [0, 1.705, 0.01], (m) => m.scale.set(0.1, 0.122, 0.108));

  // Rounded shoulders
  ball([-0.19, 1.445, 0], 0.062, white);
  ball([0.19, 1.445, 0], 0.062, white);

  for (const s of [-1, 1]) {
    // Arms (wood, jointed)
    const shoulder: V3 = [s * 0.235, 1.43, 0];
    const elbow: V3 = [s * 0.268, 1.14, 0.01];
    const wrist: V3 = [s * 0.285, 0.885, 0.03];
    ball(shoulder, 0.052, wood);
    limb(shoulder, elbow, 0.046, 0.04, wood);
    ball(elbow, 0.044, wood);
    limb(elbow, wrist, 0.039, 0.033, wood);
    ball(wrist, 0.034, wood);
    add(new CapsuleGeometry(0.036, 0.11, 6, 12), wood, [s * 0.29, 0.79, 0.04], (m) => m.scale.set(1, 1, 0.5));

    // Legs (white)
    const hip: V3 = [s * 0.095, BODY.crotchY + 0.04, 0];
    const knee: V3 = [s * 0.088, BODY.kneeY, 0.005];
    const ankle: V3 = [s * 0.085, BODY.ankleY, 0];
    limb(hip, knee, 0.088, 0.064, white);
    ball(knee, 0.062, white);
    limb(knee, ankle, 0.06, 0.044, white);
    ball(ankle, 0.044, white);
    // Foot: a capsule lying along +z
    add(new CapsuleGeometry(0.045, BODY.footLength - 0.09, 6, 14), white, [s * 0.09, 0.045, 0.07], (m) => {
      m.rotation.x = Math.PI / 2;
      m.scale.set(1, 1, 0.75);
    });
  }

  // Base plate
  add(new BoxGeometry(0.52, 0.012, 0.44), metal, [0, 0.006, 0.05]);

  return {
    group,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      white.dispose();
      wood.dispose();
      metal.dispose();
    },
  };
}
