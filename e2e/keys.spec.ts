import { expect, test } from "./fixtures";

test("shows the empty state and validates the form", async ({ site, popup }) => {
  await popup.openOn(site);
  await expect(popup.page.locator("#emptyPage")).toBeVisible();

  await popup.page.getByRole("button", { name: "Add key" }).click();
  await popup.page.getByRole("button", { name: "Save" }).click();
  await expect(popup.page.getByText("Please choose a key.")).toBeVisible();

  await popup.page.locator("#cancelAddKeyBtn").click();
  await expect(popup.page.locator("#emptyPage")).toBeVisible();
});

test("reads, views and copies values", async ({ site, popup }) => {
  await site.evaluate(() => {
    sessionStorage.setItem("s", "session value");
    localStorage.setItem("l", "local value");
    localStorage.setItem("user", JSON.stringify({ token: "abc" }));
    document.cookie = "c=cookie value";
  });
  await popup.openOn(site);

  await popup.addKey({ storage: "Session storage", key: "s", alias: "My session" });
  await popup.addKey({ storage: "Local storage", key: "l", alias: "My local" });
  await popup.addKey({ storage: "Local storage", key: "user", subKey: "token", alias: "My subkey" });
  await popup.addKey({ storage: "Cookies", key: "c", alias: "My cookie" });

  await expect(popup.value("My session")).toHaveText("session value");
  await expect(popup.value("My local")).toHaveText("local value");
  await expect(popup.value("My subkey")).toHaveText("abc");
  await expect(popup.value("My cookie")).toHaveText("cookie value");

  await expect(popup.value("My session")).toBeHidden();
  await popup.chooseAction("My session", "View value");
  await expect(popup.value("My session")).toBeVisible();
  await expect(popup.page.locator("#viewBtn-1")).toHaveText("Hide value");
  await popup.chooseAction("My session", "Hide value");
  await expect(popup.value("My session")).toBeHidden();
  await expect(popup.page.locator("#viewBtn-1")).toHaveText("View value");

  await popup.row("My local").locator("[id^=copyBtn]").click();
  await expect(popup.row("My local").locator(".fa-check")).toBeVisible();
});

test("sets storage values", async ({ site, popup }) => {
  await site.evaluate(() => {
    sessionStorage.setItem("s", "old");
    localStorage.setItem("l", "old");
    localStorage.setItem("user", JSON.stringify({ token: "old", name: "keep" }));
  });
  await popup.openOn(site);
  await popup.addKey({ storage: "Session storage", key: "s", alias: "My session" });
  await popup.addKey({ storage: "Local storage", key: "l", alias: "My local" });
  await popup.addKey({ storage: "Local storage", key: "user", subKey: "token", alias: "My subkey" });

  await popup.setValue("My session", "new session");
  await popup.setValue("My local", "new local");
  await popup.setValue("My subkey", "new token");

  await expect.poll(() => site.evaluate(() => sessionStorage.getItem("s"))).toBe("new session");
  await expect.poll(() => site.evaluate(() => localStorage.getItem("l"))).toBe("new local");
  await expect
    .poll(() => site.evaluate(() => JSON.parse(localStorage.getItem("user") ?? "null")))
    .toEqual({ token: "new token", name: "keep" });
});

test("refresh picks up values changed by the page", async ({ site, popup }) => {
  await site.evaluate(() => localStorage.setItem("l", "before"));
  await popup.openOn(site);
  await popup.addKey({ storage: "Local storage", key: "l", alias: "My local" });
  await expect(popup.value("My local")).toHaveText("before");

  await site.evaluate(() => localStorage.setItem("l", "after"));
  await popup.page.locator("#refreshBtn").click();
  await expect(popup.value("My local")).toHaveText("after");

  await popup.setValue("My local", "set in the popup");
  await expect.poll(() => site.evaluate(() => localStorage.getItem("l"))).toBe("set in the popup");
  await site.evaluate(() => localStorage.setItem("l", "changed again"));
  await popup.page.locator("#refreshBtn").click();
  await expect(popup.value("My local")).toHaveValue("changed again");
});

test("keeps keys after reopening, until they are deleted", async ({ site, popup }) => {
  await popup.openOn(site);
  await popup.addKey({ storage: "Session storage", key: "a", alias: "First" });
  await popup.addKey({ storage: "Cookies", key: "b", alias: "Second" });

  await popup.openOn(site);
  await expect(popup.row("First")).toBeVisible();
  await expect(popup.row("Second")).toBeVisible();

  await popup.chooseAction("First", "Delete key");
  await expect(popup.row("First")).toHaveCount(0);
  await popup.chooseAction("Second", "Delete key");
  await expect(popup.page.locator("#emptyPage")).toBeVisible();
});

test("saves keys on pages the extension can't access", async ({ context, popup }) => {
  const restrictedPage = await context.newPage();
  await restrictedPage.goto("chrome://version");
  await popup.openOn(restrictedPage);

  await popup.addKey({ storage: "Local storage", key: "l", alias: "My local" });
  await popup.addKey({ storage: "Session storage", key: "s", alias: "My session" });
  await expect(popup.row("My local")).toBeVisible();

  await popup.setValue("My local", "can't be saved");
  await expect(popup.row("My local").getByRole("button", { name: "Apply" })).toBeHidden();
  await expect(popup.value("My local")).toHaveText("");
});
