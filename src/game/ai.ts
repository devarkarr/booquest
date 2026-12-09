import { distance, type Point } from "./rules";
import { blocked, clear, bounds } from "./world/layout";
export type GhostState =
  | "IDLE"
  | "PATROL"
  | "INVESTIGATE"
  | "SEARCH"
  | "CHASE"
  | "ATTACK"
  | "COOLDOWN";
export function detect(
  d: number,
  visible: boolean,
  noisy: boolean,
  cooldown: number,
  last: GhostState,
  angry: boolean,
): GhostState {
  if (cooldown > 0) return "COOLDOWN";
  if (d < 1.05 && visible) return "ATTACK";
  if (visible && d < (angry ? 10 : 6.5)) return "CHASE";
  if (noisy && d < 12) return "INVESTIGATE";
  if (last === "CHASE" || last === "INVESTIGATE") return "SEARCH";
  return "PATROL";
}
const nodes = new Map<string, Point>();
for (let x = Math.ceil(bounds.west + 1); x < bounds.east; x++)
  for (let z = Math.ceil(bounds.north + 1); z < bounds.south; z++) {
    const p: Point = [x, z];
    if (!blocked(p, 0.42)) nodes.set(p.join(), p);
  }
const neighbours = new Map<string, Point[]>();
for (const [key, p] of nodes) {
  const around: Point[] = [];
  for (const [dx, dz] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    const n = nodes.get([p[0] + dx, p[1] + dz].join());
    if (n && clear(p, n, 0.42)) around.push(n);
  }
  neighbours.set(key, around);
}
function nearest(p: Point) {
  let best: Point | undefined,
    dist = Infinity;
  for (let x = Math.round(p[0]) - 2; x <= Math.round(p[0]) + 2; x++)
    for (let z = Math.round(p[1]) - 2; z <= Math.round(p[1]) + 2; z++) {
      const n = nodes.get([x, z].join());
      if (n && distance(n, p) < dist && clear(n, p, 0.36)) {
        best = n;
        dist = distance(n, p);
      }
    }
  return best;
}
export function nextWaypoint(from: Point, to: Point): Point {
  if (clear(from, to, 0.42)) return to;
  const start = nearest(from),
    end = nearest(to);
  if (!start || !end) return from;
  const prev = new Map<Point, Point | null>([[start, null]]),
    queue = [start];
  for (let i = 0; i < queue.length; i++) {
    const p = queue[i];
    if (p === end) {
      let next: Point | null = p;
      while (next && !clear(from, next, 0.42)) next = prev.get(next) ?? null;
      return next ?? from;
    }
    for (const n of neighbours.get(p.join()) ?? []) {
      if (prev.has(n)) continue;
      prev.set(n, p);
      queue.push(n);
    }
  }
  return from;
}
