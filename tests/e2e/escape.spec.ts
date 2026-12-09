import { test, expect, type Page } from "@playwright/test";
import {
  chest,
  clue,
  door,
  distance,
  keyLocations,
  type Point,
} from "../../src/game/rules";
import { nextWaypoint } from "../../src/game/ai";
async function approach(page: Page, target: Point) {
  const game = page.locator(".game");
  const pressed = new Set<string>();
  await page.keyboard.down("ShiftLeft");
  try {
    for (let i = 0; i < 160; i++) {
      if (Number(await game.getAttribute("data-health")) <= 65)
        await page.keyboard.press("Digit5");
      const pos = (await game.getAttribute("data-position"))!
        .split(",")
        .map(Number) as Point;
      if (distance(pos, target) < 1.15) return;
      const next = nextWaypoint(pos, target);
      const dx = next[0] - pos[0],
        dz = next[1] - pos[1];
      const wanted = new Set<string>();
      if (Math.abs(dx) > 0.16) wanted.add(dx > 0 ? "KeyD" : "KeyA");
      if (Math.abs(dz) > 0.16) wanted.add(dz > 0 ? "KeyS" : "KeyW");
      for (const k of pressed)
        if (!wanted.has(k)) {
          await page.keyboard.up(k);
          pressed.delete(k);
        }
      for (const k of wanted)
        if (!pressed.has(k)) {
          await page.keyboard.down(k);
          pressed.add(k);
        }
      await page.waitForTimeout(200);
    }
    throw new Error("Could not reach " + target.join(","));
  } finally {
    await page.keyboard.up("ShiftLeft");
    for (const k of pressed) await page.keyboard.up(k);
  }
}
test("collects all keys, solves the clue and extracts through the real 3D scene", async ({
  page,
}) => {
  test.setTimeout(240000);
  await page.goto("/");
  await page.getByRole("button", { name: "Play Solo" }).click();
  await expect(page.locator(".game")).toHaveAttribute("data-ready", "true");
  await page.keyboard.press("Tab");
  const seed = Number(await page.getByTestId("seed").innerText());
  await page.keyboard.press("Escape");
  for (const [i, p] of keyLocations(seed).entries()) {
    await approach(page, p);
    await page.getByRole("button", { name: /Collect brass key/ }).click();
    await expect(page.locator(".objective")).toContainText(
      i + 1 + "/3 brass keys",
    );
  }
  await approach(page, clue);
  await page.getByRole("button", { name: /Read librarian/ }).click();
  const answer = await page.locator(".dialog p strong").innerText();
  await page.getByRole("button", { name: "Keep exploring" }).click();
  await approach(page, chest);
  await page.getByRole("button", { name: /Inspect combination/ }).click();
  await page.getByLabel("Three-digit code").fill(answer);
  await page.getByRole("button", { name: "Unlock chest" }).click();
  await page.getByRole("button", { name: /Take cursed treasure/ }).click();
  await approach(page, door);
  await page.getByRole("button", { name: /Escape the archive/ }).click();
  await expect(
    page.getByRole("heading", { name: "Treasure recovered!" }),
  ).toBeVisible();
  await page.reload();
  expect(
    await page.evaluate(() =>
      JSON.parse(localStorage.getItem("boo-progress") || "{}"),
    ),
  ).toMatchObject({ wins: 1, eligible: 2, xp: 100 });
});
