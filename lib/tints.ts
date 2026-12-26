// Soft card colours from the app's own family: blush, sand, brass cream, sage ivory.
const TINTS = ["#f1dcd8", "#ece0cf", "#f6e8c4", "#e2e3d6"];
export const tint = (i: number) => TINTS[i % TINTS.length];
