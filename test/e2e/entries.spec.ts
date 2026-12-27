import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

test("shows the empty state and validates the form", async ({ site, popup }) => {
  await popup.openOn(site);
  await expect(popup.page.locator("#emptyPage")).toBeVisible();

  await popup.page.getByRole("button", { name: "Add entry" }).click();
  await popup.page.getByRole("button", { name: "Save" }).click();
  await expect(popup.page.getByText("Please choose a key.")).toBeVisible();

  await popup.page.locator("#cancelFormBtn").click();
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

  await popup.addEntry({ storage: "Session storage", key: "s", alias: "My session" });
  await popup.addEntry({ storage: "Local storage", key: "l", alias: "My local" });
  await popup.addEntry({ storage: "Local storage", key: "user", subKey: "token", alias: "My sub-key" });
  await popup.addEntry({ storage: "Cookies", key: "c", alias: "My cookie" });

  await expect(popup.value("My session")).toHaveValue("session value");
  await expect(popup.value("My local")).toHaveValue("local value");
  await expect(popup.value("My sub-key")).toHaveValue("abc");
  await expect(popup.value("My cookie")).toHaveValue("cookie value");

  await expect(popup.value("My session")).toBeHidden();
  await popup.toggleValue("My session", "View value");
  await expect(popup.value("My session")).toBeVisible();
  await expect(popup.page.locator("#viewBtn-1")).toHaveAccessibleName("Hide value");
  await popup.toggleValue("My session", "Hide value");
  await expect(popup.value("My session")).toBeHidden();
  await expect(popup.page.locator("#viewBtn-1")).toHaveAccessibleName("View value");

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
  await popup.addEntry({ storage: "Session storage", key: "s", alias: "My session" });
  await popup.addEntry({ storage: "Local storage", key: "l", alias: "My local" });
  await popup.addEntry({ storage: "Local storage", key: "user", subKey: "token", alias: "My sub-key" });

  await popup.setValue("My session", "new session");
  await popup.setValue("My local", "new local");
  await popup.setValue("My sub-key", "new token");

  await expect(popup.value("My session")).toHaveValue("new session");
  await expect(popup.value("My local")).toHaveValue("new local");
  await expect(popup.value("My sub-key")).toHaveValue("new token");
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
  await popup.addEntry({ storage: "Local storage", key: "empty", alias: "My empty" });
  await popup.addEntry({ storage: "Local storage", key: "user", subKey: "count", alias: "My count" });
  await popup.addEntry({ storage: "Local storage", key: "missing", alias: "My missing" });

  await popup.toggleValue("My empty", "View value");
  await expect(popup.value("My empty")).toBeVisible();
  await popup.toggleValue("My count", "View value");
  await expect(popup.value("My count")).toHaveValue("0");
  await expect(popup.row("My missing").locator("[id^=copyBtn]")).toBeHidden();
  await popup.toggleValue("My missing", "View value");
  await expect(popup.row("My missing").locator(".badge")).toHaveText(["missing"]);
  await expect(popup.row("My missing").getByText("No value to show.")).toBeVisible();
  await expect(popup.value("My missing")).toBeHidden();
  await popup.toggleValue("My missing", "Hide value");
  await expect(popup.row("My missing").locator(".badge")).toBeHidden();
});

test("refresh picks up values changed by the page", async ({ site, popup }) => {
  await site.evaluate(() => localStorage.setItem("l", "before"));
  await popup.openOn(site);
  await popup.addEntry({ storage: "Local storage", key: "l", alias: "My local" });
  await expect(popup.value("My local")).toHaveValue("before");

  await site.evaluate(() => localStorage.setItem("l", "after"));
  await popup.page.locator("#refreshBtn").click();
  await expect(popup.value("My local")).toHaveValue("after");

  await popup.setValue("My local", "set in the popup");
  await expect.poll(() => site.evaluate(() => localStorage.getItem("l"))).toBe("set in the popup");
  await site.evaluate(() => localStorage.setItem("l", "changed again"));
  await popup.page.locator("#refreshBtn").click();
  await expect(popup.value("My local")).toHaveValue("changed again");
});

test("keeps entries after reopening, until they are removed", async ({ site, popup }) => {
  await popup.openOn(site);
  await popup.addEntry({ storage: "Session storage", key: "a", alias: "First" });
  await popup.addEntry({ storage: "Cookies", key: "b", alias: "Second" });

  await popup.openOn(site);
  await expect(popup.row("First")).toBeVisible();
  await expect(popup.row("Second")).toBeVisible();

  await popup.chooseAction("First", "Remove entry");
  await expect(popup.row("First")).toHaveCount(0);
  await popup.chooseAction("Second", "Remove entry");
  await expect(popup.page.locator("#emptyPage")).toBeVisible();
});

test("doesn't allow the same alias twice for a storage type", async ({ site, popup }) => {
  await popup.openOn(site);
  await popup.addEntry({ storage: "Local storage", key: "a", alias: "Token" });
  const message = popup.page.getByText("You already use this alias for this type of storage.");

  await popup.page.getByRole("button", { name: "Add entry" }).click();
  await popup.page.locator("label", { hasText: "Local storage" }).click();
  await popup.page.locator("#key").fill("b");
  await popup.page.locator("#alias").fill(" token ");
  await expect(message).toBeHidden();
  await popup.page.getByRole("button", { name: "Save" }).click();
  await expect(message).toBeVisible();

  // The message follows what's in the form.
  await popup.page.locator("#alias").fill("Other");
  await expect(message).toBeHidden();
  await popup.page.locator("#alias").fill("Token");
  await expect(message).toBeVisible();
  await popup.page.locator("label", { hasText: "Session storage" }).click();
  await expect(message).toBeHidden();

  await popup.page.getByRole("button", { name: "Save" }).click();
  await expect(popup.row("Token")).toHaveCount(2);
});

test("doesn't accept an alias with only spaces", async ({ site, popup }) => {
  await popup.openOn(site);
  await popup.page.getByRole("button", { name: "Add entry" }).click();
  await popup.page.locator("#key").fill("a");
  await popup.page.locator("#alias").fill("  ");
  await popup.page.getByRole("button", { name: "Save" }).click();
  await expect(popup.page.getByText("Please choose an alias for your entry.")).toBeVisible();
});

test("edits an entry without changing its place or the website's values", async ({ site, popup }) => {
  await site.evaluate(() => {
    localStorage.setItem("a", "local a");
    sessionStorage.setItem("user", '{"token":"abc"}');
  });
  await popup.openOn(site);
  await popup.addEntry({ storage: "Local storage", key: "a", alias: "First" });
  await popup.addEntry({ storage: "Local storage", key: "b", alias: "Second" });

  await popup.chooseAction("First", "Edit entry");
  await expect(popup.page.locator("#localStorage")).toBeChecked();
  await expect(popup.page.locator("#key")).toHaveValue("a");
  await expect(popup.page.locator("#subKey")).toHaveValue("");
  await expect(popup.page.locator("#alias")).toHaveValue("First");

  await popup.page.locator("label", { hasText: "Session storage" }).click();
  await popup.page.locator("#key").fill("user");
  await popup.page.locator("#subKey").fill("token");
  await popup.page.locator("#alias").fill("Edited");
  await popup.page.getByRole("button", { name: "Save" }).click();

  await expect(popup.value("Edited")).toHaveValue("abc");
  await popup.toggleValue("Edited", "View value");
  await expect(popup.row("Edited").locator(".badge")).toHaveText(["user", "token"]);
  await expect(popup.row("Edited").locator(".fa-folder-open")).toBeVisible();
  await expect(popup.page.locator("#entryList > li").first()).toContainText("Edited");
  await expect(popup.page.locator("#entryList > li")).toHaveCount(2);
  expect(await site.evaluate(() => [localStorage.getItem("a"), sessionStorage.getItem("user")])).toEqual([
    "local a",
    '{"token":"abc"}',
  ]);

  await popup.openOn(site);
  await expect(popup.value("Edited")).toHaveValue("abc");
});

test("shows the whole name of a long key", async ({ site, popup }) => {
  const key = "CognitoIdentityServiceProvider.4f8a1b2c3d4e5f6a7b8c9d0e1f.LastAuthUser";
  await site.evaluate((key) => localStorage.setItem(key, "user"), key);
  await popup.page.setViewportSize({ width: 432, height: 600 });
  await popup.openOn(site);
  await popup.addEntry({ storage: "Local storage", key, alias: "Long" });
  await expect(popup.value("Long")).toHaveValue("user");
  await popup.toggleValue("Long", "View value");
  await expect(popup.row("Long").getByText(key)).toBeVisible();

  const { width, contentWidth } = await popup.page
    .locator("section")
    .evaluate((section) => ({ width: section.clientWidth, contentWidth: section.scrollWidth }));
  expect(contentWidth).toBe(width);
});

test("names the buttons that only have an icon, and the parts of an entry", async ({ site, popup }) => {
  await popup.openOn(site);
  await popup.addEntry({ storage: "Local storage", key: "user", subKey: "token", alias: "Token" });
  const row = popup.row("Token");
  await expect(row.locator("[data-bs-toggle=dropdown]")).toHaveAccessibleName("More options");

  await popup.chooseAction("Token", "Set value");
  await row.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(popup.value("Token")).toBeHidden();

  await popup.chooseAction("Token", "Edit entry");
  await popup.page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(row).toBeVisible();

  await popup.toggleValue("Token", "View value");
  await expect(row.getByText("Sub-key", { exact: true })).toBeVisible();
});

test("cancelling the form forgets what was typed", async ({ site, popup }) => {
  await popup.openOn(site);
  await popup.addEntry({ storage: "Local storage", key: "a", alias: "First" });

  await popup.chooseAction("First", "Edit entry");
  await popup.page.locator("#alias").fill("Changed");
  await popup.page.locator("#cancelFormBtn").click();
  await expect(popup.row("First")).toBeVisible();

  await popup.page.getByRole("button", { name: "Add entry" }).click();
  await expect(popup.page.locator("#sessionStorage")).toBeChecked();
  await expect(popup.page.locator("#key")).toHaveValue("");
  await expect(popup.page.locator("#alias")).toHaveValue("");
});

test("keeps what was typed when the entry can't be saved", async ({ site, popup }) => {
  await popup.openOn(site);
  await popup.page.evaluate(() => {
    const save = chrome.storage.local.set;
    chrome.storage.local.set = () => {
      chrome.storage.local.set = save;
      return Promise.reject(new Error("can't save"));
    };
  });
  await popup.page.getByRole("button", { name: "Add entry" }).click();
  await popup.page.locator("#key").fill("a");
  await popup.page.locator("#alias").fill("First");

  await popup.page.getByRole("button", { name: "Save" }).click();
  await expect(popup.page.getByText("Couldn't save your entry.")).toBeVisible();
  await expect(popup.page.locator("#key")).toHaveValue("a");

  await popup.page.getByRole("button", { name: "Save" }).click();
  await expect(popup.row("First")).toBeVisible();
});

test("still works with entries saved by version 1.0.1", async ({ context, site, popup }) => {
  await site.evaluate(() => localStorage.setItem("user", '{"token":"abc"}'));
  await context.addCookies([{ name: "c", value: "old", domain: ".example.test", path: "/" }]);
  await popup.openOn(site);
  await popup.page.evaluate(() =>
    chrome.storage.local.set({
      storeItems: [
        { alias: "My sub-key", id: 1, key: "user", subKey: "token", type: "local" },
        { alias: "My cookie", id: 2, key: "c", type: "cookie" },
      ],
    }),
  );
  await popup.openOn(site);

  await expect(popup.value("My sub-key")).toHaveValue("abc");
  await expect(popup.value("My cookie")).toHaveValue("old");
  await popup.setValue("My cookie", "new");
  await expect
    .poll(async () => (await context.cookies()).map(({ domain, value }) => ({ domain, value })))
    .toEqual([{ domain: ".example.test", value: "new" }]);
});

test("saves entries on pages the extension can't access", async ({ context, popup }) => {
  const restrictedPage = await context.newPage();
  await restrictedPage.goto("chrome://version");
  await popup.openOn(restrictedPage);

  await popup.addEntry({ storage: "Local storage", key: "l", alias: "My local" });
  await popup.addEntry({ storage: "Session storage", key: "s", alias: "My session" });
  await expect(popup.row("My local")).toBeVisible();

  await expect(popup.page.getByText("Some values can't be read on this page.")).toBeVisible();

  await popup.setValue("My local", "can't be saved");
  await expect(popup.row("My local").getByRole("alert")).toHaveText("Couldn't save the value on this page.");
  await expect(popup.value("My local")).toBeEditable();
  await expect(popup.value("My local")).toHaveValue("can't be saved");
});

test("shows the saved value, also in other entries that contain it", async ({ site, popup }) => {
  await site.evaluate(() => localStorage.setItem("user", '{"token":"old"}'));
  await popup.openOn(site);
  await popup.addEntry({ storage: "Local storage", key: "user", alias: "Whole key" });
  await popup.addEntry({ storage: "Local storage", key: "user", subKey: "token", alias: "Only token" });

  await popup.toggleValue("Only token", "View value");
  await popup.setValue("Only token", "new");

  await expect(popup.value("Only token")).toBeVisible();
  await expect(popup.value("Only token")).toBeDisabled();
  await expect(popup.value("Only token")).toHaveValue("new");
  await expect(popup.value("Whole key")).toHaveValue('{"token":"new"}');
});

test("the buttons don't move when a value is shown or copied", async ({ site, popup }) => {
  await site.evaluate(() => localStorage.setItem("l", "local value"));
  await popup.openOn(site);
  await popup.addEntry({ storage: "Local storage", key: "l", alias: "My local" });
  await expect(popup.value("My local")).toHaveValue("local value");
  const positions = () =>
    popup
      .row("My local")
      .locator("[id^=copyBtn], [id^=viewBtn]")
      .evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect().x));
  const before = await positions();

  await popup.toggleValue("My local", "View value");
  await expect(popup.value("My local")).toBeVisible();
  expect(await positions()).toEqual(before);

  await popup.row("My local").getByRole("button", { name: "Copy value" }).click();
  await expect(popup.row("My local").locator(".fa-check")).toBeVisible();
  expect(await positions()).toEqual(before);
});

test("can't hide a value while it is being edited", async ({ site, popup }) => {
  await site.evaluate(() => localStorage.setItem("l", "local value"));
  await popup.openOn(site);
  await popup.addEntry({ storage: "Local storage", key: "l", alias: "My local" });
  await popup.toggleValue("My local", "View value");

  await popup.chooseAction("My local", "Set value");
  await expect(popup.row("My local").getByRole("button", { name: "View value" })).toBeDisabled();

  await popup.row("My local").getByRole("button", { name: "Apply" }).click();
  await expect(popup.row("My local").getByRole("button", { name: "Hide value" })).toBeEnabled();
});

test("keeps what is being typed when another entry is removed", async ({ site, popup }) => {
  await popup.openOn(site);
  await popup.addEntry({ storage: "Local storage", key: "a", alias: "First" });
  await popup.addEntry({ storage: "Local storage", key: "b", alias: "Second" });

  await popup.chooseAction("First", "Set value");
  await expect(popup.value("First")).toBeFocused();
  await popup.value("First").pressSequentially("draft");
  await popup.chooseAction("Second", "Remove entry");

  await expect(popup.row("Second")).toHaveCount(0);
  await expect(popup.value("First")).toBeEditable();
  await expect(popup.value("First")).toHaveValue("draft");
});

test("doesn't replace an object with text that isn't valid JSON", async ({ site, popup }) => {
  await site.evaluate(() => localStorage.setItem("user", '{"roles":["a"]}'));
  await popup.openOn(site);
  await popup.addEntry({ storage: "Local storage", key: "user", subKey: "roles", alias: "Roles" });
  await expect(popup.value("Roles")).toHaveValue('["a"]');

  await popup.setValue("Roles", '["a", "b"');
  await expect(popup.row("Roles").getByRole("alert")).toContainText("isn't valid JSON");
  expect(await site.evaluate(() => localStorage.getItem("user"))).toBe('{"roles":["a"]}');

  await popup.value("Roles").fill('["a", "b"]');
  await expect(popup.row("Roles").getByRole("alert")).toBeEmpty();
  await popup.row("Roles").getByRole("button", { name: "Apply" }).click();
  await expect.poll(() => site.evaluate(() => localStorage.getItem("user"))).toBe('{"roles":["a","b"]}');
});

test("doesn't replace text when setting its sub-key", async ({ site, popup }) => {
  await site.evaluate(() => localStorage.setItem("user", "hello"));
  await popup.openOn(site);
  await popup.addEntry({ storage: "Local storage", key: "user", subKey: "token", alias: "Token" });

  await popup.setValue("Token", "new");

  await expect(popup.row("Token").getByRole("alert")).toContainText("can't hold this sub-key");
  expect(await site.evaluate(() => localStorage.getItem("user"))).toBe("hello");
});

test("can't add an entry when the saved entries can't be read, so they aren't replaced", async ({ site, popup }) => {
  await popup.openOn(site);
  await popup.addEntry({ storage: "Local storage", key: "l", alias: "My local" });
  await popup.page.addInitScript(() => {
    if (sessionStorage.getItem("failed")) return;
    sessionStorage.setItem("failed", "once");
    chrome.storage.local.get = () => Promise.reject(new Error("can't read"));
  });

  await popup.page.reload();
  await expect(popup.page.getByText("Your entries couldn't be loaded")).toBeVisible();
  await expect(popup.page.getByRole("button", { name: "Add entry" })).toBeHidden();
  await expect(popup.page.locator("#emptyPage")).toBeHidden();

  await popup.page.reload();
  await expect(popup.row("My local")).toBeVisible();
});

test("can't add an entry until the saved entries are loaded", async ({ site, popup }) => {
  await popup.openOn(site);
  await holdBack(popup.page, "saved entries");
  await popup.page.reload();
  await expect(popup.page.getByRole("button", { name: "Add entry" })).toBeHidden();

  await letThrough(popup.page);
  await popup.addEntry({ storage: "Local storage", key: "l", alias: "My local" });
});

test("keeps the form open when the values finish loading", async ({ site, popup }) => {
  await site.evaluate(() => localStorage.setItem("l", "local value"));
  await popup.openOn(site);
  await popup.addEntry({ storage: "Local storage", key: "l", alias: "My local" });

  await holdBack(popup.page, "values");
  await popup.openOn(site);
  await popup.page.getByRole("button", { name: "Add entry" }).click();
  await expect(popup.value("My local")).toHaveValue("");

  await letThrough(popup.page);
  await expect(popup.value("My local")).toHaveValue("local value");
  await expect(popup.page.locator("#entryForm")).toBeVisible();
});

/** Makes the popup wait for `letThrough` before it gets the saved entries or their values, from its next load on. */
async function holdBack(page: Page, what: "saved entries" | "values") {
  await page.addInitScript((what) => {
    const released = new Promise((resolve) => addEventListener("let-through", resolve, { once: true }));
    const hold = (target: object, name: string) => {
      const original = Reflect.get(target, name);
      Reflect.set(target, name, async (...args: unknown[]) => {
        await released;
        return Reflect.apply(original, target, args);
      });
    };
    if (what === "saved entries") hold(chrome.storage.local, "get");
    else hold(chrome.scripting, "executeScript");
  }, what);
}

async function letThrough(page: Page) {
  await page.evaluate(() => dispatchEvent(new Event("let-through")));
}
