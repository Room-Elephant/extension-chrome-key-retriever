import type { Page } from "@playwright/test";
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

test("shows empty and zero values, but not missing ones", async ({ site, popup }) => {
  await site.evaluate(() => {
    localStorage.setItem("empty", "");
    localStorage.setItem("user", '{"count":0}');
  });
  await popup.openOn(site);
  await popup.addKey({ storage: "Local storage", key: "empty", alias: "My empty" });
  await popup.addKey({ storage: "Local storage", key: "user", subKey: "count", alias: "My count" });
  await popup.addKey({ storage: "Local storage", key: "missing", alias: "My missing" });

  await popup.chooseAction("My empty", "View value");
  await expect(popup.value("My empty")).toBeVisible();
  await popup.chooseAction("My count", "View value");
  await expect(popup.value("My count")).toHaveValue("0");
  await expect(popup.row("My missing").locator("[id^=viewBtn]")).toBeDisabled();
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

test("can't add a key until the saved keys are loaded", async ({ site, popup }) => {
  await popup.openOn(site);
  await holdBack(popup.page, "saved keys");
  await popup.page.reload();
  await expect(popup.page.getByRole("button", { name: "Add key" })).toBeHidden();

  await letThrough(popup.page);
  await popup.addKey({ storage: "Local storage", key: "l", alias: "My local" });
});

test("keeps the form open when the values finish loading", async ({ site, popup }) => {
  await site.evaluate(() => localStorage.setItem("l", "local value"));
  await popup.openOn(site);
  await popup.addKey({ storage: "Local storage", key: "l", alias: "My local" });

  await holdBack(popup.page, "values");
  await popup.openOn(site);
  await popup.page.getByRole("button", { name: "Add key" }).click();
  await expect(popup.value("My local")).toHaveValue("");

  await letThrough(popup.page);
  await expect(popup.value("My local")).toHaveValue("local value");
  await expect(popup.page.locator("#addKeyForm")).toBeVisible();
});

/** Makes the popup wait for `letThrough` before it gets the saved keys or their values, from its next load on. */
async function holdBack(page: Page, what: "saved keys" | "values") {
  await page.addInitScript((what) => {
    const released = new Promise((resolve) => addEventListener("let-through", resolve, { once: true }));
    const hold = (target: object, name: string) => {
      const original = Reflect.get(target, name);
      Reflect.set(target, name, async (...args: unknown[]) => {
        await released;
        return Reflect.apply(original, target, args);
      });
    };
    if (what === "saved keys") hold(chrome.storage.local, "get");
    else hold(chrome.scripting, "executeScript");
  }, what);
}

async function letThrough(page: Page) {
  await page.evaluate(() => dispatchEvent(new Event("let-through")));
}
