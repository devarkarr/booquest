import { test, expect, type Page } from "@playwright/test";
import type { Match } from "../../src/multiplayer/client";
async function command<T>(page: Page, path: string, data?: object): Promise<T> {
  return page.evaluate(
    async ({ path, data }) => {
      const key = Object.keys(localStorage).find(
        (k) => k.startsWith("sb-") && k.endsWith("-auth-token"),
      );
      if (!key) throw Error("Guest session missing");
      const jwt = JSON.parse(localStorage.getItem(key)!).access_token;
      const r = await fetch("/api/" + path, {
        method: data ? "POST" : "GET",
        headers: {
          Authorization: "Bearer " + jwt,
          "Content-Type": "application/json",
        },
        body: data ? JSON.stringify(data) : undefined,
      });
      const result = await r.json();
      if (!r.ok) throw Error(result.error);
      return result;
    },
    { path, data },
  );
}
test("four explorers reconnect, migrate the ghost host and complete shared objectives once", async ({
  browser,
}) => {
  test.skip(process.env.BOO_LIVE_TEST !== "1", "Requires configured Supabase");
  test.setTimeout(210000);
  const contexts = await Promise.all(
    Array.from({ length: 4 }, () =>
      browser.newContext({ viewport: { width: 640, height: 460 } }),
    ),
  );
  try {
    const pages = await Promise.all(contexts.map((c) => c.newPage()));
    for (const p of pages)
      await p.addInitScript(() =>
        localStorage.setItem(
          "boo-settings",
          JSON.stringify({ quality: "Low", muted: true }),
        ),
      );
    const [host, guest] = pages;
    await host.goto("http://127.0.0.1:3396");
    await host.getByRole("button", { name: /Create a room/ }).click();
    await host.getByRole("button", { name: "Create private room" }).click();
    await expect(host.locator(".roomCode strong")).toBeVisible({
      timeout: 20000,
    });
    const code = await host.locator(".roomCode strong").innerText();
    for (const [i, p] of pages.slice(1).entries()) {
      await p.goto("http://127.0.0.1:3396/?room=" + code);
      await p.getByLabel("Explorer name").fill("Test Explorer " + (i + 2));
      await p.getByRole("button", { name: "Join adventure" }).click();
      await expect(p.locator(".roomCode strong")).toHaveText(code, {
        timeout: 20000,
      });
      await p.getByRole("button", { name: "Ready up" }).click();
    }
    await expect(host.locator(".member")).toHaveCount(4, { timeout: 15000 });
    await host.getByRole("button", { name: "Ready up" }).click();
    await host.getByRole("button", { name: "Start game" }).click();
    for (const p of pages)
      await expect(p.locator(".game")).toHaveAttribute("data-ready", "true", {
        timeout: 45000,
      });
    const matchId = (await guest.locator(".game").getAttribute("data-match"))!;
    const before = await command<Match>(guest, "matches/" + matchId);
    const base = { matchId };
    await Promise.all(
      [pages[1], pages[2]].map((p) =>
        command(p, "matches/collect", { ...base, action: "key", value: "0" }),
      ),
    );
    await expect(pages[3].locator(".objective")).toContainText(
      "1/3 brass keys",
      { timeout: 12000 },
    );
    await host.close();
    await guest.reload();
    await expect(guest.locator(".game")).toHaveAttribute(
      "data-match",
      matchId,
      { timeout: 45000 },
    );
    await expect
      .poll(
        async () => (await command<Match>(guest, "matches/" + matchId)).epoch,
        { timeout: 22000, intervals: [1500] },
      )
      .toBeGreaterThan(before.epoch);
    const after = await command<Match>(guest, "matches/" + matchId);
    expect(after.end).toBe(before.end);
    expect(after.keys).toEqual([0]);
    for (const key of ["1", "2"])
      await command(guest, "matches/collect", {
        ...base,
        action: "key",
        value: key,
      });
    await command(guest, "matches/interact", { ...base, action: "clue" });
    await command(guest, "matches/puzzle", {
      ...base,
      value: String(100 + (before.seed % 900)),
    });
    await Promise.all(
      [guest, pages[2]].map((p) =>
        command(p, "matches/collect", { ...base, action: "treasure" }),
      ),
    );
    await Promise.all(
      [guest, pages[2]].map((p) => command(p, "matches/complete", base)),
    );
    await expect(
      guest.getByRole("heading", { name: "Treasure recovered!" }),
    ).toBeVisible({ timeout: 15000 });
    expect(await command(guest, "player/progress")).toMatchObject({
      wins: 1,
      xp: 100,
      level2_eligible: true,
    });
    for (const p of pages.slice(1))
      await command(p, "rooms/leave", { roomId: after.roomId });
  } finally {
    await Promise.all(contexts.map((c) => c.close()));
  }
});
