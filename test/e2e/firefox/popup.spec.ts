import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { Key } from "selenium-webdriver";
import { expect, test } from "./fixtures";

// The main actions, to find what only goes wrong in Firefox. The tests in Chromium have the details.

const TOMORROW = Math.floor(Date.now() / 1000) + 24 * 60 * 60;

test("reads and sets session and local storage", async ({ site, popup }) => {
  await site.run((driver) =>
    driver.executeScript(() => {
      sessionStorage.setItem("s", "old session");
      localStorage.setItem("user", '{"token":"old token","name":"keep"}');
    }),
  );
  await popup.addEntry({ storage: "sessionStorage", key: "s", alias: "Session" });
  await popup.addEntry({ storage: "localStorage", key: "user", subKey: "token", alias: "Token" });
  expect(await popup.view("Session")).toBe("old session");
  expect(await popup.view("Token")).toBe("old token");

  await popup.setValue("Session", "new session");
  await popup.setValue("Token", "new token");

  await expect
    .poll(() =>
      site.run((driver) =>
        driver.executeScript(() => [sessionStorage.getItem("s"), JSON.parse(localStorage.getItem("user")!)]),
      ),
    )
    .toEqual(["new session", { token: "new token", name: "keep" }]);
});

test("sets a cookie without changing its settings", async ({ site, popup }) => {
  await site.run((driver) =>
    driver.manage().addCookie({ name: "c", value: "old", domain: ".example.test", httpOnly: true, expiry: TOMORROW }),
  );
  await popup.addEntry({ storage: "cookies", key: "c", alias: "Cookie" });
  expect(await popup.view("Cookie")).toBe("old");

  await popup.setValue("Cookie", "new");

  await expect
    .poll(() => site.cookies())
    .toEqual([{ name: "c", value: "new", domain: ".example.test", httpOnly: true }]);
  const cookie = await site.run((driver) => driver.manage().getCookie("c"));
  expect(cookie?.expiry).toBe(TOMORROW);
});

test("keeps a cookie that is only for this host", async ({ site, popup }) => {
  await site.run((driver) => driver.executeScript(() => void (document.cookie = "c=old")));
  await popup.addEntry({ storage: "cookies", key: "c", alias: "Cookie" });

  await popup.setValue("Cookie", "new");

  expect(await popup.value("Cookie")).toBe("new");
  await expect
    .poll(() => site.cookies())
    .toEqual([{ name: "c", value: "new", domain: "app.example.test", httpOnly: false }]);
});

test("uses the cookie of the chosen domain", async ({ site, popup }) => {
  await site.run((driver) =>
    driver.executeScript(() => {
      document.cookie = "c=app; domain=app.example.test";
      document.cookie = "c=parent; domain=example.test";
    }),
  );
  await popup.addEntry({ storage: "cookies", key: "c", domain: "example.test", alias: "Parent" });
  expect(await popup.view("Parent")).toBe("parent");

  await popup.setValue("Parent", "new");

  await expect
    .poll(async () => (await site.cookies()).map(({ domain, value }) => `${domain} ${value}`).sort())
    .toEqual([".app.example.test app", ".example.test new"]);
});

test("creates a cookie that is missing", async ({ site, popup }) => {
  await popup.addEntry({ storage: "cookies", key: "c", alias: "Cookie" });

  await popup.setValue("Cookie", "created");

  expect(await popup.value("Cookie")).toBe("created");
  await expect
    .poll(() => site.cookies())
    .toEqual([{ name: "c", value: "created", domain: ".app.example.test", httpOnly: false }]);
});

test("refreshes and copies a value", async ({ site, popup }) => {
  await site.run((driver) => driver.executeScript(() => localStorage.setItem("l", "old")));
  await popup.addEntry({ storage: "localStorage", key: "l", alias: "Local" });
  expect(await popup.view("Local")).toBe("old");

  await site.run((driver) => driver.executeScript(() => localStorage.setItem("l", "new")));
  await popup.click("#refreshBtn");
  await expect.poll(() => popup.value("Local")).toBe("new");

  await popup.clickIn("Local", "[id^=copyBtn]");
  await popup.find("[id^=copyBtn][title=Copied]");
});

test("filters the keys of the website and fills the form with the chosen one", async ({ site, popup }) => {
  await site.run((driver) =>
    driver.executeScript(() => {
      sessionStorage.setItem("theme", "dark");
      sessionStorage.setItem("authUser", '{"name":"n","token":"abc"}');
    }),
  );
  await popup.click("#addEntryBtn");
  await popup.fill("#key", "auth");
  await expect(async () => {
    expect(await (await popup.find("#keySuggestions")).getText()).toBe("authUser");
  }).toPass({ timeout: 5_000 });

  await popup.click("#keySuggestions > li");
  await popup.fill("#subKey", "tok");
  await expect(async () => {
    expect(await (await popup.find("#subKeySuggestions")).getText()).toBe("token");
  }).toPass({ timeout: 5_000 });
  const field = await (await popup.find("#subKey")).getRect();
  const list = await (await popup.find("#subKeySuggestions")).getRect();
  expect(list.y).toBeCloseTo(field.y + field.height, 0);
  await popup.click("#subKeySuggestions > li");
  await popup.fill("#alias", "Token");
  await popup.click("#saveEntryBtn");

  expect(await popup.view("Token")).toBe("abc");
});

test("Tab goes from a long list of keys to the next field", async ({ site, popup, firefox }) => {
  await site.run((driver) =>
    driver.executeScript(() => {
      for (let i = 0; i < 50; i++) sessionStorage.setItem(`key ${i}`, "");
    }),
  );
  await popup.click("#addEntryBtn");
  await popup.click("#key");
  await popup.find("#keySuggestions > li");

  await popup.fill("#key", Key.TAB);

  expect(await firefox.switchTo().activeElement().getAttribute("id")).toBe("subKey");
});

test("exports the entries and imports them again", async ({ site, popup, downloads, firefox }) => {
  await site.run((driver) => driver.executeScript(() => localStorage.setItem("l", "value")));
  await popup.addEntry({ storage: "localStorage", key: "l", alias: "Local" });
  await popup.addEntry({ storage: "cookies", key: "c", domain: "example.test", alias: "Cookie" });

  await popup.click("#menuBtn");
  await popup.click("#exportBtn");
  await expect.poll(() => readdir(downloads)).toEqual(["key-retriever-keys.json"]);
  const file = path.join(downloads, "key-retriever-keys.json");
  expect(JSON.parse(await readFile(file, "utf8"))).toEqual({
    keys: [
      { type: "local", key: "l", alias: "Local" },
      { type: "cookie", key: "c", domain: "example.test", alias: "Cookie" },
    ],
  });

  await popup.removeEntry("Local");
  await expect.poll(() => popup.aliases()).toEqual(["Cookie"]);
  await popup.goTo("import.html");
  await popup.fill("#entryFile", file);
  await expect.poll(async () => (await popup.find("#added")).getText()).toBe("1 entry was added.");

  await popup.openOn(site);
  expect(await popup.aliases()).toEqual(["Cookie", "Local"]);
  expect(await popup.view("Local")).toBe("value");
  expect(await firefox.getCurrentUrl()).toContain("popup.html");
});
