export const levels = [
  ["The Hollow Archive", 8],
  ["Abandoned Hospital", 10],
  ["Haunted Forest", 12],
  ["Underground Bunker", 12],
  ["Ghost Town", 15],
  ["Cursed Castle", 15],
] as const;
export type Point = [number, number];
export const spawns: Point[] = [
  [-19, -29],
  [-13, -38],
  [21, -15],
  [12, -36],
  [-21, -8],
  [5, -21],
  [17, 1],
];
export const clue: Point = [-13.5, -19],
  chest: Point = [0, -26.9],
  door: Point = [0, 8];
export function keyLocations(seed: number) {
  const points = spawns.slice();
  let n = seed >>> 0;
  for (let i = points.length - 1; i > 0; i--) {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    const j = n % (i + 1);
    [points[i], points[j]] = [points[j], points[i]];
  }
  return points.slice(0, 3);
}
export function code(seed: number) {
  return String(100 + (seed % 900));
}
export type Quest = {
  seed: number;
  keys: number[];
  clue: boolean;
  open: boolean;
  treasure: boolean;
  end: number;
  status: "playing" | "won" | "lost";
};
export const startQuest = (
  seed = Math.floor(Math.random() * 1e7),
  now = Date.now(),
): Quest => ({
  seed,
  keys: [],
  clue: false,
  open: false,
  treasure: false,
  end: now + 480000,
  status: "playing",
});
export function advance(
  q: Quest,
  action: string,
  value = "",
  now = Date.now(),
): Quest {
  if (q.status !== "playing") return q;
  if (now >= q.end || action === "die") return { ...q, status: "lost" };
  if (
    action === "key" &&
    ["0", "1", "2"].includes(value) &&
    !q.keys.includes(+value)
  )
    return { ...q, keys: [...q.keys, +value] };
  if (action === "clue") return { ...q, clue: true };
  if (
    action === "puzzle" &&
    q.clue &&
    q.keys.length === 3 &&
    code(q.seed) === value
  )
    return { ...q, open: true };
  if (action === "treasure" && q.open) return { ...q, treasure: true };
  if (action === "exit" && q.treasure) return { ...q, status: "won" };
  return q;
}
export const objective = (q: Quest) =>
  q.keys.length < 3
    ? "Find the three archive keys"
    : !q.clue
      ? "Read the librarian’s clue"
      : !q.open
        ? "Decode the treasure chest"
        : !q.treasure
          ? "Collect the cursed treasure"
          : "Escape through the escape hatch";
export const remaining = (q: Quest) =>
  Math.max(0, Math.ceil((q.end - Date.now()) / 1000));
export const distance = (a: Point, b: Point) =>
  Math.hypot(a[0] - b[0], a[1] - b[1]);
