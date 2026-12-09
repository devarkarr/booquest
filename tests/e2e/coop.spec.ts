import { test, expect } from "@playwright/test";
test("two authenticated browser sessions share a private room, timer and movement", async ({
  browser,
}) => {
  test.skip(
    process.env.BOO_LIVE_TEST !== "1",
    "Requires migrated Supabase and anonymous authentication",
  );
  const a = await browser.newContext(),
    b = await browser.newContext();
  try {
    const host = await a.newPage(),
      guest = await b.newPage();
    for (const page of [host, guest])
      page.on("response", async (res) => {
        if (res.status() >= 400 && /\/api\/|\/auth\/v1\/signup/.test(res.url()))
          console.log(
            "Room request",
            res.status(),
            (await res.text()).slice(0, 240),
          );
      });
    for (const page of [host, guest])
      page.on("websocket", (ws) =>
        ws.on("framereceived", (evt) => {
          if (typeof evt.payload !== "string" || evt.payload.length > 2000)
            return;
          try {
            const frame = JSON.parse(evt.payload);
            const pay = frame.payload ?? frame[4];
            if (pay?.status === "error")
              console.log(
                "Realtime subscription",
                pay.response?.reason || pay.message || "rejected",
              );
          } catch {}
        }),
      );
    await host.goto("http://127.0.0.1:3396");
    await host.getByRole("button", { name: /Create a room/ }).click();
    await host.getByRole("button", { name: "Create private room" }).click();
    const room = host.locator(".roomCode strong");
    await expect(room).toBeVisible({ timeout: 25000 });
    const code = await room.innerText();
    await guest.goto("http://127.0.0.1:3396/?room=" + code);
    await guest.getByRole("button", { name: "Join adventure" }).click();
    await expect(guest.locator(".member")).toHaveCount(2, { timeout: 20000 });
    await expect(host.locator(".member")).toHaveCount(2, { timeout: 15000 });
    await guest.getByRole("button", { name: "Ready up" }).click();
    await host.getByRole("button", { name: "Ready up" }).click();
    await host.getByRole("button", { name: "Start game" }).click();
    for (const p of [host, guest])
      await expect(p.locator(".game")).toHaveAttribute("data-ready", "true", {
        timeout: 45000,
      });
    const remote = guest.locator(".game");
    try {
      await expect(remote).toHaveAttribute("data-peers", "1", {
        timeout: 20000,
      });
    } catch (e) {
      console.log(
        "host altitude",
        await host.locator(".game").getAttribute("data-altitude"),
        "guest altitude",
        await remote.getAttribute("data-altitude"),
      );
      throw e;
    }
    const start = await remote.getAttribute("data-peer-position");
    await host.keyboard.down("KeyA");
    await host.waitForTimeout(1200);
    await host.keyboard.up("KeyA");
    await expect(remote).not.toHaveAttribute("data-peer-position", start!);
  } finally {
    await a.close();
    await b.close();
  }
});
