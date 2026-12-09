import type { Point } from "../rules";
export const bounds = { west: -26, east: 26, north: -43, south: 8.9 };
export type Block = {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  type: "wall" | "scene" | "files" | "books" | "bench" | "chest";
};
function block(
  type: Block["type"],
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
): Block {
  return { type, x, z, w, d, h };
}
export const blocks: Block[] = [
  block("wall", -26, -17, 0.5, 52, 9),
  block("wall", 26, -17, 0.5, 52, 9),
  block("wall", 0, -43, 52, 0.5, 9),
  block("wall", 0, 8.9, 52, 0.45, 3),
  block("scene", 0, -3, 16, 0.48, 8),
  block("scene", -16, -17, 14, 0.55, 9),
  block("scene", 15, -21, 15, 0.55, 9),
  block("scene", 0, -42, 24, 0.55, 10),
  block("files", -10.2, 1, 2.5, 1.5, 4.8),
  block("books", 10.4, 0.1, 2.4, 1.8, 3.7),
  block("files", 18, -28, 2.5, 1.8, 5.4),
  block("bench", -17, -21, 5, 2.4, 2.2),
  block("books", -8, -28, 2.8, 2.3, 5.3),
  block("books", 3, -35, 2.8, 2.1, 4.1),
  block("files", 6, -12, 2.4, 1.7, 4.7),
  block("bench", 18, -5, 4.4, 2.1, 2.8),
  block("books", -22, -5, 2.6, 1.8, 3.2),
  block("chest", 0, -27.8, 1.45, 0.8, 0.9),
];
export function blocked(p: Point, r = 0.35) {
  return blocks.some(
    (b) =>
      Math.abs(p[0] - b.x) < b.w / 2 + r && Math.abs(p[1] - b.z) < b.d / 2 + r,
  );
}
export function clear(a: Point, b: Point, r = 0.15) {
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.24);
  for (let k = 1; k < n; k++)
    if (
      blocked(
        [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n],
        r,
      )
    )
      return false;
  return true;
}
export const patrols: Point[][] = [
  [
    [-19, -32],
    [-13, -26],
    [-11, -39],
    [-23, -36],
  ],
  [
    [18, -17],
    [13, -13],
    [21, -24],
    [10, -27],
  ],
  [
    [-14, -12],
    [-6, -8],
    [-12, 0],
    [-22, -11],
  ],
  [
    [4, -27],
    [7, -19],
    [-5, -18],
    [-7, -25],
  ],
];
