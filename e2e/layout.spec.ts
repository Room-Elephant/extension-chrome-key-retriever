import { type Locator } from "@playwright/test";
import { expect, test } from "./fixtures";

async function edges(element: Locator) {
  const box = await element.boundingBox();
  if (!box) throw new Error("The element isn't visible");
  return { left: box.x, center: box.x + box.width / 2, right: box.x + box.width };
}

test("lines up the header, the keys and the button to add one", async ({ site, popup }) => {
  await popup.openOn(site);
  await popup.addKey({ storage: "Local storage", key: "user", alias: "Token" });
  const row = popup.row("Token");
  const header = popup.page.locator("header");

  const { right } = await edges(popup.page.locator("#addKeyBtn"));
  expect((await edges(header.locator("#menuBtn"))).right).toBeCloseTo(right, 0);
  expect((await edges(row.locator("[data-bs-toggle=dropdown]"))).right).toBeCloseTo(right, 0);

  const eye = await edges(row.locator(".fa-eye"));
  expect((await edges(header.locator("#refreshBtn i"))).center).toBeCloseTo(eye.center, 0);

  const storageIcon = await edges(row.locator(".fa-box-archive"));
  expect((await edges(header.locator("img"))).left).toBeCloseTo(storageIcon.left, 0);
});

test("keeps the scrollbar next to the keys, not over their buttons", async ({ site, popup }) => {
  await popup.openOn(site);

  const list = await edges(popup.page.locator("section"));
  expect(list.right).toBeCloseTo(await popup.page.evaluate(() => document.documentElement.clientWidth), 0);
});
