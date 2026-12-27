import type { BrowserContext } from "@playwright/test";
import { expect, SITE_URL, test } from "./fixtures";

const EXPIRES = Math.floor(Date.now() / 1000) + 24 * 60 * 60;

async function getCookies(context: BrowserContext) {
  const cookies = await context.cookies(SITE_URL);
  return cookies.map(({ name, value, domain, expires }) => ({ name, value, domain, expires: Math.floor(expires) }));
}

// Playwright marks a cookie shared with subdomains by a leading dot. Without the dot it is host-only.
for (const { type, domain } of [
  { type: "host-only", domain: "app.example.test" },
  { type: "current domain", domain: ".app.example.test" },
  { type: "parent domain", domain: ".example.test" },
]) {
  test(`setting a ${type} cookie replaces it`, async ({ context, site, popup }) => {
    await context.addCookies([{ name: "c", value: "old", domain, path: "/", expires: EXPIRES }]);
    await popup.openOn(site);
    await popup.addKey({ storage: "Cookies", key: "c", alias: "My cookie" });
    await expect(popup.value("My cookie")).toHaveValue("old");

    await popup.setValue("My cookie", "new");

    await expect.poll(() => getCookies(context)).toEqual([{ name: "c", value: "new", domain, expires: EXPIRES }]);
  });
}

test("setting a missing cookie creates it", async ({ context, site, popup }) => {
  await popup.openOn(site);
  await popup.addKey({ storage: "Cookies", key: "c", alias: "My cookie" });

  await popup.setValue("My cookie", "created");

  await expect
    .poll(() => getCookies(context))
    .toEqual([{ name: "c", value: "created", domain: ".app.example.test", expires: -1 }]);
});

test("setting a cookie subkey keeps the other subkeys and the cookie's settings", async ({ context, site, popup }) => {
  const cookie = {
    name: "user",
    domain: "app.example.test",
    path: "/",
    expires: EXPIRES,
    httpOnly: true,
    sameSite: "Strict" as const,
  };
  await context.addCookies([{ ...cookie, value: '{"token":"old","name":"keep"}' }]);
  await popup.openOn(site);
  await popup.addKey({ storage: "Cookies", key: "user", subKey: "token", alias: "My cookie" });
  await expect(popup.value("My cookie")).toHaveValue("old");

  await popup.setValue("My cookie", "new");

  await expect
    .poll(async () => (await context.cookies(SITE_URL)).map((c) => ({ ...c, expires: Math.floor(c.expires) })))
    .toEqual([{ ...cookie, value: '{"token":"new","name":"keep"}', secure: false }]);
});

test("uses the cookie with the most specific path, and replaces only that one", async ({ context, site, popup }) => {
  const cookie = { name: "c", domain: "app.example.test", expires: EXPIRES };
  await context.addCookies([
    { ...cookie, value: "whole site", path: "/" },
    { ...cookie, value: "only app", path: "/app" },
    { ...cookie, value: "elsewhere", path: "/other" },
  ]);
  await site.goto(`${SITE_URL}app/page`);
  await popup.openOn(site);
  await popup.addKey({ storage: "Cookies", key: "c", alias: "My cookie" });
  await expect(popup.value("My cookie")).toHaveValue("only app");

  await popup.setValue("My cookie", "new");

  await expect
    .poll(async () => (await context.cookies()).map(({ path, value }) => `${path}: ${value}`).sort())
    .toEqual(["/: whole site", "/app: new", "/other: elsewhere"]);
});

test("a new cookie works on the whole site", async ({ context, site, popup }) => {
  await site.goto(`${SITE_URL}app/page`);
  await popup.openOn(site);
  await popup.addKey({ storage: "Cookies", key: "c", alias: "My cookie" });

  await popup.setValue("My cookie", "created");
  await expect(popup.value("My cookie")).toBeDisabled();
  await expect(popup.value("My cookie")).toHaveValue("created");

  await expect
    .poll(async () => (await context.cookies()).map(({ path, value }) => ({ path, value })))
    .toEqual([{ path: "/", value: "created" }]);
});
