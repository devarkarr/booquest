import { describe, expect, it } from "vitest";
import { advance, code, keyLocations, startQuest } from "../../src/game/rules";
import { blocked } from "../../src/game/world/layout";
import { detect, nextWaypoint } from "../../src/game/ai";
describe("library expedition", () => {
  it("uses three distinct reachable key anchors", () => {
    for (let i = 0; i < 100; i++) {
      const p = keyLocations(i);
      expect(new Set(p.map((v) => v.join())).size).toBe(3);
      expect(p.some((v) => blocked(v))).toBe(false);
      expect(p).toEqual(keyLocations(i));
    }
  });
  it("requires the keys and clue, validates the lock, and extracts once", () => {
    let q = startQuest(123);
    expect(advance(q, "exit")).toEqual(q);
    for (const n of ["0", "1", "2", "2"]) q = advance(q, "key", n);
    expect(q.keys.length).toBe(3);
    expect(advance(q, "puzzle", code(123)).open).toBe(false);
    q = advance(q, "clue");
    expect(advance(q, "puzzle", "000").open).toBe(false);
    q = advance(q, "puzzle", code(123));
    q = advance(q, "treasure");
    expect(advance(q, "exit").status).toBe("won");
  });
  it("expires and resolves elimination", () => {
    const q = startQuest(7, 0);
    expect(advance(q, "exit", "", 480000).status).toBe("lost");
    expect(advance(q, "die", "", 1).status).toBe("lost");
  });
  it("routes around buildings and cools down after attacks", () => {
    expect(blocked([-17, -21])).toBe(true);
    expect(blocked(nextWaypoint([-4, 2], [-4, 5]))).toBe(false);
    expect(detect(2, true, false, 0, "PATROL", false)).toBe("CHASE");
    expect(detect(0.6, true, false, 1, "ATTACK", true)).toBe("COOLDOWN");
  });
});
