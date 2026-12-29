// The mannequin's poses. Arms are set by where the elbows and wrists go; legs and hips by
// gently shifting whatever has already been built, so clothes and shoes move with the body.

import { BufferGeometry, Matrix4, Mesh, Object3D, Quaternion, Vector3 } from "three";

type V3 = [number, number, number];
/** One arm, written for the side at +x (x is mirrored for the other). `palm` is the way the palm faces. */
interface Arm {
  elbow: V3;
  wrist: V3;
  palm: V3;
}

export interface Pose {
  name: string;
  /** [the arm at -x, the arm at +x] */
  arms: [Arm, Arm];
  /** How far each foot steps [outward, forward], same order. */
  feet: [[number, number], [number, number]];
  /** Weight shift of the hips toward +x. */
  sway: number;
}

const hanging: Arm = { elbow: [0.224, 1.145, -0.026], wrist: [0.245, 0.9, 0.05], palm: [-1, 0, -0.2] };
const loose: Arm = { elbow: [0.232, 1.147, -0.02], wrist: [0.265, 0.905, 0.04], palm: [-1, 0, -0.2] };
const onHip: Arm = { elbow: [0.325, 1.19, -0.045], wrist: [0.205, 1.045, 0.045], palm: [-1, 0, -0.4] };
const swingBack: Arm = { elbow: [0.232, 1.152, -0.075], wrist: [0.25, 0.918, -0.085], palm: [-1, 0, -0.2] };
const swingFront: Arm = { elbow: [0.232, 1.157, 0.03], wrist: [0.25, 0.945, 0.13], palm: [-1, 0, -0.2] };

export const POSES: Pose[] = [
  { name: "Standing", arms: [hanging, hanging], feet: [[0, 0], [0, 0]], sway: 0 },
  { name: "Hand on hip", arms: [loose, onHip], feet: [[0.04, 0.05], [0, 0]], sway: 0.028 },
  { name: "Walking", arms: [swingFront, swingBack], feet: [[0, -0.075], [-0.02, 0.13]], sway: -0.015 },
];

/** How a hand turns so it carries on from its forearm: fingers follow the arm, dropping a little,
 *  and the palm faces the body. `s` is the side. */
export function handTurn({ elbow, wrist, palm }: Arm, s: number) {
  const fingers = new Vector3(s * (wrist[0] - elbow[0]), wrist[1] - elbow[1], wrist[2] - elbow[2]).normalize();
  fingers.y -= 0.25; // gravity
  fingers.normalize();
  const faces = new Vector3(s * palm[0], palm[1], palm[2]);
  faces.addScaledVector(fingers, -faces.dot(fingers)).normalize();
  // the hand is modelled hanging down (-y) with its palm toward -s on x
  const x = faces.multiplyScalar(-s), y = fingers.negate(), z = new Vector3().crossVectors(x, y);
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z));
}

const ease = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** Where a point moves to. Leg meshes follow their own foot; cloth over both legs follows gently. */
function shift(pose: Pose, p: Vector3, leg?: number) {
  const low = Math.min(1, Math.max(0, (0.92 - p.y) / 0.8)); // nothing at the hips, all of it at the foot
  const w = leg ? (leg > 0 ? 1 : 0) : ease(-0.16, 0.16, p.x);
  const amount = low * (leg ? 1 : 0.5);
  const [l, r] = pose.feet;
  const dx = (-l[0] * (1 - w) + r[0] * w) * amount + pose.sway * Math.exp(-(((p.y - 0.95) / 0.27) ** 2));
  const dz = (l[1] * (1 - w) + r[1] * w) * amount;
  return p.set(p.x + dx, p.y, p.z + dz);
}

/** Moves a finished figure's hips and feet into the pose. */
export function applyStance(root: Object3D, pose: Pose) {
  const p = new Vector3();
  for (const o of root.children) {
    const leg = o.userData.leg as number | undefined;
    const still = o.position.lengthSq() === 0 && o.rotation.x === 0 && o.rotation.y === 0 && o.rotation.z === 0;
    if (still && (o as Mesh).isMesh) {
      // built in the figure's own space: bend the surface itself
      const at = ((o as Mesh).geometry as BufferGeometry).attributes.position;
      for (let i = 0; i < at.count; i++) {
        shift(pose, p.fromBufferAttribute(at, i), leg);
        at.setXYZ(i, p.x, p.y, p.z);
      }
      (o as Mesh).geometry.computeBoundingSphere();
    } else if (still && leg) {
      // a shoe: carry the whole thing with its foot
      p.set(leg * 0.088, 0.05, 0);
      const from = p.clone();
      o.position.add(shift(pose, p, leg).sub(from));
    } else {
      shift(pose, o.position, leg); // a hand, a button, a lapel
    }
  }
}
