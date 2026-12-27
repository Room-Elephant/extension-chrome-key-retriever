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
    await popup.addEntry({ storage: "Cookies", key: "c", alias: "My cookie" });
    await expect(popup.value("My cookie")).toHaveValue("old");

    await popup.setValue("My cookie", "new");

    await expect.poll(() => getCookies(context)).toEqual([{ name: "c", value: "new", domain, expires: EXPIRES }]);
  });
}

test("setting a missing cookie creates it", async ({ context, site, popup }) => {
  await popup.openOn(site);
  await popup.addEntry({ storage: "Cookies", key: "c", alias: "My cookie" });

  await popup.setValue("My cookie", "created");

  await expect(popup.value("My cookie")).toHaveValue("created");
  await expect
    .poll(() => getCookies(context))
    .toEqual([{ name: "c", value: "created", domain: ".app.example.test", expires: -1 }]);
});

test("setting a cookie sub-key keeps the other sub-keys and the cookie's settings", async ({
  context,
  site,
  popup,
}) => {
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
  await popup.addEntry({ storage: "Cookies", key: "user", subKey: "token", alias: "My cookie" });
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
  await popup.addEntry({ storage: "Cookies", key: "c", alias: "My cookie" });
  await expect(popup.value("My cookie")).toHaveValue("only app");

  await popup.setValue("My cookie", "new");

  await expect
    .poll(async () => (await context.cookies()).map(({ path, value }) => `${path}: ${value}`).sort())
    .toEqual(["/: whole site", "/app: new", "/other: elsewhere"]);
});

test("a new cookie works on the whole site", async ({ context, site, popup }) => {
  await site.goto(`${SITE_URL}app/page`);
  await popup.openOn(site);
  await popup.addEntry({ storage: "Cookies", key: "c", alias: "My cookie" });

  await popup.setValue("My cookie", "created");
  await expect(popup.value("My cookie")).toBeDisabled();
  await expect(popup.value("My cookie")).toHaveValue("created");

  await expect
    .poll(async () => (await context.cookies()).map(({ path, value }) => ({ path, value })))
    .toEqual([{ path: "/", value: "created" }]);
});

test("a domain chooses between cookies with the same name", async ({ context, site, popup }) => {
  const cookie = { name: "c", path: "/", expires: EXPIRES };
  await context.addCookies([
    { ...cookie, value: "parent", domain: ".example.test" },
    { ...cookie, value: "current", domain: ".app.example.test" },
  ]);
  await popup.openOn(site);
  await popup.addEntry({ storage: "Cookies", key: "c", domain: "example.test", alias: "Parent" });
  await popup.addEntry({ storage: "Cookies", key: "c", domain: "https://APP.example.test/", alias: "Current" });
  await expect(popup.value("Parent")).toHaveValue("parent");
  await expect(popup.value("Current")).toHaveValue("current");

  await popup.setValue("Parent", "new parent");

  await expect(popup.row("Parent").getByText("example.test", { exact: true })).toBeVisible();
  await expect
    .poll(async () => (await getCookies(context)).map(({ domain, value }) => `${domain} ${value}`).sort())
    .toEqual([".app.example.test current", ".example.test new parent"]);
});

test("setting a missing cookie creates it on the chosen domain", async ({ context, site, popup }) => {
  await popup.openOn(site);
  await popup.addEntry({ storage: "Cookies", key: "c", domain: "example.test", alias: "My cookie" });

  await popup.setValue("My cookie", "created");

  await expect(popup.value("My cookie")).toBeDisabled();
  await expect(popup.value("My cookie")).toHaveValue("created");
  expect(await getCookies(context)).toEqual([{ name: "c", value: "created", domain: ".example.test", expires: -1 }]);
});

test("a cookie of a domain the page can't use is missing and can't be set", async ({ context, site, popup }) => {
  const cookie = { name: "c", value: "other", domain: ".other.test", path: "/", expires: EXPIRES };
  await context.addCookies([cookie]);
  await popup.openOn(site);
  await popup.addEntry({ storage: "Cookies", key: "c", domain: "other.test", alias: "My cookie" });

  await popup.setValue("My cookie", "new");

  await expect(popup.row("My cookie").getByRole("alert")).toHaveText("Couldn't save the value on this page.");
  const cookies = await context.cookies();
  expect(cookies.map(({ domain, value }) => ({ domain, value }))).toEqual([{ domain: ".other.test", value: "other" }]);
});

test("only asks for a domain for cookies, and checks it", async ({ site, popup }) => {
  await popup.openOn(site);
  await popup.page.getByRole("button", { name: "Add entry" }).click();
  const domain = popup.page.locator("#domain");
  await expect(domain).toBeHidden();

  await popup.page.locator("label", { hasText: "Cookies" }).click();
  await domain.fill("not a domain");
  await popup.page.locator("#key").fill("c");
  await popup.page.locator("#alias").fill("My key");
  await popup.page.getByRole("button", { name: "Save" }).click();
  await expect(popup.page.getByText("Please use a domain like example.com.")).toBeVisible();

  // What was typed there doesn't matter for the other storages.
  await popup.page.locator("label", { hasText: "Local storage" }).click();
  await popup.page.getByRole("button", { name: "Save" }).click();
  await expect(popup.row("My key")).toBeVisible();
  await expect(popup.row("My key").getByText("Domain")).toHaveCount(0);
});

test("uses the cookies of the address the website has moved to", async ({ context, site, popup }) => {
  const cookie = { name: "c", domain: "app.example.test", expires: EXPIRES };
  await context.addCookies([
    { ...cookie, value: "one", path: "/one" },
    { ...cookie, value: "two", path: "/two" },
  ]);
  await site.goto(`${SITE_URL}one`);
  await popup.openOn(site);
  await popup.addEntry({ storage: "Cookies", key: "c", alias: "My cookie" });
  await expect(popup.value("My cookie")).toHaveValue("one");

  await site.evaluate(() => history.pushState(null, "", "/two"));
  await popup.page.locator("#refreshBtn").click();

  await expect(popup.value("My cookie")).toHaveValue("two");
});

test("the domain of an entry can be changed", async ({ context, site, popup }) => {
  const cookie = { name: "c", path: "/", expires: EXPIRES };
  await context.addCookies([
    { ...cookie, value: "current", domain: "app.example.test" },
    { ...cookie, value: "parent", domain: ".example.test" },
  ]);
  await popup.openOn(site);
  await popup.addEntry({ storage: "Cookies", key: "c", domain: "app.example.test", alias: "My cookie" });
  await expect(popup.value("My cookie")).toHaveValue("current");

  await popup.chooseAction("My cookie", "Edit entry");
  await expect(popup.page.locator("#domain")).toHaveValue("app.example.test");
  await popup.page.locator("#domain").fill("not a domain");
  await popup.page.getByRole("button", { name: "Save" }).click();
  await expect(popup.page.getByText("Please use a domain like example.com.")).toBeVisible();
  await popup.page.locator("#domain").fill("example.test");
  await popup.page.getByRole("button", { name: "Save" }).click();

  await expect(popup.value("My cookie")).toHaveValue("parent");
});
