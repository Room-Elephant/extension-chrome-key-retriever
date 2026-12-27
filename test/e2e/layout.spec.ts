import { type Locator } from "@playwright/test";
import { expect, test } from "./fixtures";

async function edges(element: Locator) {
  const box = await element.boundingBox();
  if (!box) throw new Error("The element isn't visible");
  return { left: box.x, center: box.x + box.width / 2, right: box.x + box.width };
}

test("lines up the header, the entries and the button to add one", async ({ site, popup }) => {
  await popup.openOn(site);
  await popup.addEntry({ storage: "Local storage", key: "user", alias: "Token" });
  const row = popup.row("Token");
  const header = popup.page.locator("header");

  const { right } = await edges(popup.page.locator("#addEntryBtn"));
  expect((await edges(header.locator("#menuBtn"))).right).toBeCloseTo(right, 0);
  expect((await edges(row.locator("[data-bs-toggle=dropdown]"))).right).toBeCloseTo(right, 0);

  const eye = await edges(row.locator(".fa-eye"));
  expect((await edges(header.locator("#refreshBtn i"))).center).toBeCloseTo(eye.center, 0);

  const storageIcon = await edges(row.locator(".fa-box-archive"));
  expect((await edges(header.locator("img"))).left).toBeCloseTo(storageIcon.left, 0);
});

test("keeps the scrollbar next to the entries, not over their buttons", async ({ site, popup }) => {
  await popup.openOn(site);

  const list = await edges(popup.page.locator("section"));
  expect(list.right).toBeCloseTo(await popup.page.evaluate(() => document.documentElement.clientWidth), 0);
});

test("lines up the names of the entries, whatever their icon", async ({ site, popup }) => {
  await popup.openOn(site);
  await popup.addEntry({ storage: "Session storage", key: "s", alias: "Session" });
  await popup.addEntry({ storage: "Local storage", key: "l", alias: "Local" });
  await popup.addEntry({ storage: "Cookies", key: "c", alias: "Cookie" });

  const { left } = await edges(popup.row("Session").getByText("Session"));
  expect((await edges(popup.row("Local").getByText("Local"))).left).toBeCloseTo(left, 0);
  expect((await edges(popup.row("Cookie").getByText("Cookie"))).left).toBeCloseTo(left, 0);
});

test("loads the font with the icons", async ({ site, popup }) => {
  await popup.openOn(site);

  // Without it, every icon is an empty square.
  const statuses = () => popup.page.evaluate(() => [...document.fonts].map(({ status }) => status));
  await expect.poll(statuses).toContain("loaded");
  expect(await statuses()).not.toContain("error");
});

test("keeps its height when a menu opens", async ({ site, popup }) => {
  await popup.openOn(site);
  await popup.addEntry({ storage: "Local storage", key: "user", alias: "Token" });
  const height = () => popup.page.evaluate(() => document.body.offsetHeight);
  const closed = await height();
  // The browser makes the popup only as tall as its content.
  await popup.page.setViewportSize({ width: 400, height: closed });

  for (const toggle of [popup.page.locator("#menuBtn"), popup.row("Token").locator("[data-bs-toggle=dropdown]")]) {
    await toggle.click();
    const menu = popup.page.locator(".dropdown-menu.show");
    await expect(menu).toBeInViewport({ ratio: 1 });
    expect(await height()).toBe(closed);

    await toggle.click();
    await expect(menu).toBeHidden();
  }

  // The menu covers the button below the list, and not the other way around.
  await popup.chooseAction("Token", "Remove entry");
  await expect(popup.page.locator("#emptyPage")).toBeVisible();
});
