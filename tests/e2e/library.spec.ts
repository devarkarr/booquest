import { test, expect } from "@playwright/test";
test("lobby opens an interactive third-person expedition", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /The Warden Silas Crow/ }).click();
  await page.reload();
  await expect(
    page.getByRole("button", { name: /The Warden Silas Crow/ }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByRole("heading", { name: "Game Lobby." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Level Select" }).click();
  await expect(
    page.getByRole("button", { name: /Abandoned Hospital/ }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("button", { name: "Play Solo" }).click();
  const game = page.locator(".game");
  await expect(game).toHaveAttribute("data-ready", "true", { timeout: 45000 });
  await expect(game).toHaveAttribute("data-investigator", "warden");
  await expect(game).toHaveAttribute("data-hostiles", "4");
  const initial = await game.getAttribute("data-position");
  await page.keyboard.down("KeyW");
  await page.waitForTimeout(1000);
  await page.keyboard.up("KeyW");
  await expect(game).not.toHaveAttribute("data-position", initial!);
  await page.keyboard.press("KeyF");
  await expect(game).toHaveAttribute("data-light", "false");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Return to lobby" }).click();
  await expect(page.getByRole("button", { name: "Play Solo" })).toBeVisible();
});
test("library walls constrain movement and the team and inventory panels open", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Play Solo" }).click();
  const game = page.locator(".game");
  await expect(game).toHaveAttribute("data-ready", "true");
  await page.keyboard.down("KeyS");
  await page.waitForTimeout(3000);
  const a = (await game.getAttribute("data-position"))!.split(",").map(Number);
  await page.waitForTimeout(1200);
  await page.keyboard.up("KeyS");
  const b = (await game.getAttribute("data-position"))!.split(",").map(Number);
  expect(a[1]).toBeGreaterThan(7.3);
  expect(b[1]).toBeLessThan(8.9);
  expect(Math.abs(b[1] - a[1])).toBeLessThan(0.4);
  await page.keyboard.press("Tab");
  await expect(page.getByTestId("seed")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("KeyI");
  await expect(page.getByRole("heading", { name: "Inventory" })).toBeVisible();
});

test("an expired solo match records defeat and can be replayed", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Play Solo" }).click();
  await expect(page.locator(".game")).toHaveAttribute("data-ready", "true");
  await page.clock.setFixedTime(new Date(Date.now() + 481000));
  await expect(
    page.getByRole("heading", { name: "Lost in the archive" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Replay Level 1" }).click();
  await expect(page.locator(".game")).toHaveAttribute("data-ready", "true");
  await expect(page.locator(".objective")).toContainText("0/3 brass keys");
});
