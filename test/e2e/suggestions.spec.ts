import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import newSuggestions from "../../src/core/suggestions";
import { StorageType } from "../../src/core/types";

const options = (page: Page) => page.getByRole("option");

test("lists the keys of the chosen storage and filters them while typing", async ({ site, popup }) => {
  await site.evaluate(() => {
    sessionStorage.setItem("session", "");
    for (const key of ["theme", "authToken", "length", "AUTH_refresh"]) localStorage.setItem(key, `${key} value`);
  });
  await popup.openOn(site);
  const { page } = popup;
  await page.getByRole("button", { name: "Add entry" }).click();
  await expect(options(page)).toHaveCount(0);

  await page.locator("#key").click();
  await expect(options(page)).toHaveText(["session"]);

  await page.locator("label", { hasText: "Local storage" }).click();
  await page.locator("#key").click();
  await expect(options(page)).toHaveCount(4);
  await page.locator("#key").pressSequentially("auth");
  await expect(options(page)).toHaveCount(2);

  await options(page).filter({ hasText: "authToken" }).click();
  await expect(options(page)).toHaveCount(0);
  await expect(page.locator("#key")).toHaveValue("authToken");
  await expect(page.locator("#alias")).toHaveValue("");

  await page.locator("#alias").fill("My token");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(popup.value("My token")).toHaveValue("authToken value");
});

test("a key that doesn't exist yet can be typed and saved", async ({ site, popup }) => {
  await site.evaluate(() => sessionStorage.setItem("auth", "other"));
  await popup.openOn(site);
  const { page } = popup;
  await page.getByRole("button", { name: "Add entry" }).click();

  await page.locator("#key").pressSequentially("aut");
  await expect(options(page)).toHaveText(["auth"]);
  // Doesn't choose the suggestion, because it isn't selected.
  await page.locator("#key").press("Enter");
  await expect(page.locator("#key")).toHaveValue("aut");
  await page.locator("#key").pressSequentially("o");
  await expect(options(page)).toHaveCount(0);
  await page.locator("#alias").fill("New");
  await page.getByRole("button", { name: "Save" }).click();

  await popup.setValue("New", "created");
  await expect.poll(() => site.evaluate(() => sessionStorage.getItem("auto"))).toBe("created");
});

test("a key can be chosen with the keyboard", async ({ site, popup }) => {
  await site.evaluate(() => ["a", "b", "c"].forEach((key) => sessionStorage.setItem(key, "")));
  await popup.openOn(site);
  const { page } = popup;
  await page.getByRole("button", { name: "Add entry" }).click();
  const key = page.getByRole("combobox", { name: "Key *" });
  await key.focus();
  await expect(options(page)).toHaveText(["a", "b", "c"]);

  await key.press("Escape");
  await expect(key).toHaveAttribute("aria-expanded", "false");
  await key.press("ArrowDown");
  await key.press("ArrowDown");
  await expect(page.getByRole("option", { selected: true })).toHaveText("b");
  await expect(key).toHaveAttribute("aria-activedescendant", "keySuggestion-1");
  await key.press("Enter");

  await expect(key).toHaveValue("b");
  await expect(key).toBeFocused();
  await expect(options(page)).toHaveCount(0);
});

test("only fills the domain of cookies that share a name", async ({ context, site, popup }) => {
  const cookie = { value: "v", path: "/", httpOnly: true };
  await context.addCookies([
    { ...cookie, name: "single", domain: ".example.test" },
    { ...cookie, name: "shared", domain: "app.example.test" },
    { ...cookie, name: "shared", domain: ".example.test" },
    { ...cookie, name: "elsewhere", domain: "other.test" },
  ]);
  await popup.openOn(site);
  const { page } = popup;
  await page.getByRole("button", { name: "Add entry" }).click();
  await page.locator("label", { hasText: "Cookies" }).click();
  await page.locator("#key").click();
  await expect(options(page)).toHaveCount(3);

  await page.getByRole("option", { name: "shared example.test", exact: true }).click();
  await expect(page.locator("#domain")).toHaveValue("example.test");

  await page.locator("#key").fill("sin");
  await options(page).click();
  await expect(page.locator("#key")).toHaveValue("single");
  await expect(page.locator("#domain")).toHaveValue("");
});

test("a long list doesn't make the popup taller, and its last key can be reached", async ({ site, popup }) => {
  await site.evaluate(() => {
    for (let i = 10; i < 60; i++) sessionStorage.setItem(`key ${i}`, "");
  });
  await popup.openOn(site);
  const { page } = popup;
  await page.getByRole("button", { name: "Add entry" }).click();
  const height = () =>
    page.evaluate(() => [document.body.offsetHeight, document.querySelector("section")!.scrollHeight]);
  const closed = await height();

  await page.locator("#key").click();
  await expect(options(page)).toHaveCount(50);
  expect(await height()).toEqual(closed);
  await page.setViewportSize({ width: 400, height: closed[0] });
  await page.locator("#key").press("ArrowUp");
  await expect(options(page).last()).toBeInViewport();
});

test("the list doesn't cover the next field when the whole key is typed", async ({ site, popup }) => {
  await site.evaluate(() => sessionStorage.setItem("user", ""));
  await popup.openOn(site);
  const { page } = popup;
  await page.getByRole("button", { name: "Add entry" }).click();

  await page.locator("#key").pressSequentially("use");
  await expect(options(page)).toHaveText(["user"]);
  await page.locator("#key").press("r");
  await expect(options(page)).toHaveCount(0);

  await page.locator("#subKey").click();
  await expect(page.locator("#subKey")).toBeFocused();
});

test("doesn't suggest keys with a line break, because a text field removes it", async ({ site, popup }) => {
  await site.evaluate(() => ["a\nb", "a\rb", "ab c"].forEach((key) => sessionStorage.setItem(key, "")));
  await popup.openOn(site);
  await popup.page.getByRole("button", { name: "Add entry" }).click();

  await popup.page.locator("#key").click();
  await expect(options(popup.page)).toHaveText(["ab c"]);
});

test("a click on a key still chooses it when the popup is drawn again meanwhile", async ({ site, popup }) => {
  await site.evaluate(() => sessionStorage.setItem("user", ""));
  await popup.openOn(site);
  const { page } = popup;
  await page.getByRole("button", { name: "Add entry" }).click();
  await page.locator("#key").click();

  await options(page).hover();
  await page.mouse.down();
  await page.locator("#alias").dispatchEvent("input");
  await page.mouse.up();

  await expect(page.locator("#key")).toHaveValue("user");
});

test("only takes the keys of the keyboard that it uses", async ({ site, popup }) => {
  await site.evaluate(() => sessionStorage.setItem("user", ""));
  await popup.openOn(site);
  const { page } = popup;
  await page.getByRole("button", { name: "Add entry" }).click();
  const isTaken = (init: { key: string; shiftKey?: boolean; isComposing?: boolean }) =>
    page
      .locator("#key")
      .evaluate(
        (input, init) => !input.dispatchEvent(new KeyboardEvent("keydown", { cancelable: true, ...init })),
        init,
      );

  await page.locator("#key").fill("other");
  for (const key of ["ArrowUp", "ArrowDown", "Enter", "Escape"]) expect(await isTaken({ key }), key).toBe(false);

  await page.locator("#key").fill("us");
  await expect(options(page)).toHaveCount(1);
  expect(await isTaken({ key: "ArrowUp", shiftKey: true })).toBe(false);
  expect(await isTaken({ key: "ArrowDown", isComposing: true })).toBe(false);
  expect(await isTaken({ key: "ArrowDown" })).toBe(true);
  expect(await isTaken({ key: "Enter", isComposing: true })).toBe(false);
  expect(await isTaken({ key: "Enter" })).toBe(true);
  await expect(page.locator("#key")).toHaveValue("user");
});

test("refreshing also reads the keys again", async ({ site, popup }) => {
  await popup.openOn(site);
  const { page } = popup;
  await page.getByRole("button", { name: "Add entry" }).click();
  await site.evaluate(() => sessionStorage.setItem("new", ""));

  await page.locator("#refreshBtn").click();
  await page.locator("#key").click();

  await expect(options(page)).toHaveText(["new"]);
});

test("a long list can be left with Tab, and starts at the top again while typing", async ({ site, popup }) => {
  await site.evaluate(() => {
    for (let i = 10; i < 60; i++) sessionStorage.setItem(`key ${i}`, "");
  });
  await popup.openOn(site);
  const { page } = popup;
  await page.getByRole("button", { name: "Add entry" }).click();
  await page.locator("#key").click();
  await expect(options(page)).toHaveCount(50);

  await page.locator("#key").press("ArrowUp");
  await expect(options(page).last()).toBeInViewport();
  await page.locator("#key").press("k");
  await expect(options(page).first()).toBeInViewport();

  await page.locator("#key").press("Tab");
  await expect(page.locator("#subKey")).toBeFocused();
});

test("refreshing keeps the selected key when the keys are the same", async ({ site, popup }) => {
  await site.evaluate(() => ["a", "b"].forEach((key) => sessionStorage.setItem(key, "")));
  await popup.openOn(site);
  const { page } = popup;
  await page.getByRole("button", { name: "Add entry" }).click();
  await page.locator("#key").click();
  await expect(options(page)).toHaveCount(2);
  await page.locator("#key").press("ArrowDown");

  // Nothing shows when the same keys have been read again, so give it some time.
  await page.evaluate(async () => {
    document.getElementById("refreshBtn")!.click();
    await new Promise((resolve) => setTimeout(resolve, 500));
  });

  await expect(page.getByRole("option", { selected: true })).toHaveText("a");
});

test("shows all the spaces of a key", async ({ site, popup }) => {
  await site.evaluate(() => sessionStorage.setItem("a  b", ""));
  await popup.openOn(site);
  await popup.page.getByRole("button", { name: "Add entry" }).click();
  await popup.page.locator("#key").click();

  await expect(options(popup.page)).toHaveCount(1);
  await expect.poll(() => options(popup.page).evaluate((option) => (option as HTMLElement).innerText)).toBe("a  b");
});

test("opening the list filters it by the text that the field already has", async ({ site, popup }) => {
  await site.evaluate(() => {
    for (const key of ["user", "username", "theme"]) localStorage.setItem(key, '{"count":1,"country":2,"name":3}');
  });
  await popup.openOn(site);
  await popup.addEntry({ storage: "Local storage", key: "user", subKey: "count", alias: "My key" });
  await popup.chooseAction("My key", "Edit entry");
  const { page } = popup;

  await page.locator("#key").click();
  await expect(options(page)).toHaveText(["user", "username"]);
  await page.locator("#key").press("Tab");
  await expect(options(page)).toHaveText(["count", "country"]);

  await page.locator("#subKey").fill("name");
  await page.locator("#alias").focus();
  await page.locator("#subKey").click();
  await expect(page.locator("#subKey")).toBeFocused();
  await expect(options(page)).toHaveCount(0);

  await page.locator("#subKey").fill("");
  await expect(options(page)).toHaveCount(3);
});

test("lists the sub-keys of the key, and any other can be typed", async ({ site, popup }) => {
  await site.evaluate(() => {
    localStorage.setItem("user", JSON.stringify({ token: "abc", name: "keep", "": "empty", "a\nb": 1 }));
  });
  await popup.openOn(site);
  const { page } = popup;
  await page.getByRole("button", { name: "Add entry" }).click();
  await page.locator("label", { hasText: "Local storage" }).click();
  const subKey = page.getByRole("combobox", { name: "Sub-key" });

  await page.locator("#key").fill("user");
  await subKey.click();
  await expect(options(page)).toHaveText(["name", "token"]);
  await subKey.pressSequentially("TOK");
  await options(page).click();
  await expect(subKey).toHaveValue("token");
  await page.locator("#alias").fill("Token");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(popup.value("Token")).toHaveValue("abc");

  await popup.addEntry({ storage: "Local storage", key: "user", subKey: "tok", alias: "New" });
  await popup.setValue("New", "created");
  await expect
    .poll(() => site.evaluate(() => JSON.parse(localStorage.getItem("user") ?? "null")))
    .toEqual({ token: "abc", name: "keep", "": "empty", "a\nb": 1, tok: "created" });
});

test("lists the sub-keys of the cookie with the chosen domain", async ({ context, site, popup }) => {
  await context.addCookies([
    { name: "c", value: '{"app":1}', domain: "app.example.test", path: "/" },
    { name: "c", value: '{"parent":1}', domain: ".example.test", path: "/" },
  ]);
  await popup.openOn(site);
  const { page } = popup;
  await page.getByRole("button", { name: "Add entry" }).click();
  await page.locator("label", { hasText: "Cookies" }).click();
  await page.locator("#key").click();
  await page.getByRole("option", { name: "c example.test", exact: true }).click();

  await page.locator("#subKey").click();
  await expect(options(page)).toHaveText(["parent"]);
});

test("a long list of sub-keys fits below the field", async ({ site, popup }) => {
  await site.evaluate(() => {
    const names = Array.from({ length: 50 }, (_, index) => [`name ${index + 10}`, index]);
    sessionStorage.setItem("user", JSON.stringify(Object.fromEntries(names)));
  });
  await popup.openOn(site);
  const { page } = popup;
  await page.getByRole("button", { name: "Add entry" }).click();
  await page.locator("#key").fill("user");
  const height = () =>
    page.evaluate(() => [document.body.offsetHeight, document.querySelector("section")!.scrollHeight]);
  await page.setViewportSize({ width: 400, height: 600 });
  const closed = await height();
  await page.setViewportSize({ width: 400, height: closed[0] });

  await page.locator("#subKey").click();
  await expect(options(page)).toHaveCount(50);
  expect(await height()).toEqual(closed);
  await expect(page.locator("#subKeySuggestions")).toBeInViewport({ ratio: 1 });
  const field = (await page.locator("#subKey").boundingBox())!;
  const list = (await page.locator("#subKeySuggestions").boundingBox())!;
  expect(list.y).toBeCloseTo(field.y + field.height, 0);
  expect([list.x, list.width]).toEqual([field.x, field.width]);
  await page.locator("#subKey").press("ArrowUp");
  await expect(options(page).last()).toBeInViewport();
});

for (const { name, value, subKeys } of [
  { name: "an object", value: '{"b":1,"a":{"c":2}}', subKeys: ["a", "b"] },
  { name: "a list", value: '["a","b"]', subKeys: [] },
  { name: "text", value: "not json", subKeys: [] },
  { name: "null", value: "null", subKeys: [] },
  { name: "a missing key", value: undefined, subKeys: [] },
]) {
  test(`suggests the right sub-keys for ${name}`, async () => {
    const { getSubKeys } = newSuggestions({
      getKeys: () => Promise.reject(new Error("not used")),
      getValues: async () => [value],
      setValue: () => Promise.reject(new Error("not used")),
    });
    expect(await getSubKeys(StorageType.LOCAL, { key: "key" })).toEqual(subKeys);
  });
}

test("the list stays below its field when the form scrolls", async ({ context, site, popup }) => {
  await context.addCookies([{ name: "c", value: "v", domain: "app.example.test", path: "/" }]);
  await popup.openOn(site);
  const { page } = popup;
  await page.setViewportSize({ width: 400, height: 600 });
  await page.getByRole("button", { name: "Add entry" }).click();
  await page.locator("label", { hasText: "Cookies" }).click();
  // The form only scrolls with all of its errors.
  await page.locator("#domain").fill("not a domain");
  await page.getByRole("button", { name: "Save" }).click();
  await page.locator("#key").click();
  await expect(options(page)).toHaveCount(1);

  const scrolled = await page.locator("section").evaluate((section) => {
    section.scrollTop = section.scrollHeight;
    return section.scrollTop;
  });
  expect(scrolled).toBeGreaterThan(0);

  const distance = async () => {
    const field = (await page.locator("#key").boundingBox())!;
    return (await page.locator("#keySuggestions").boundingBox())!.y - field.y - field.height;
  };
  await expect.poll(distance).toBeCloseTo(0, 0);
});
