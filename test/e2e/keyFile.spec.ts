import { readFile } from "node:fs/promises";
import { expect, test } from "./fixtures";
import { importKeys, keysToFile } from "../../src/core/keyFile";
import { type NewKey, type SavedKey, type SavedKeys, StorageType } from "../../src/core/types";

const token: NewKey = { type: StorageType.LOCAL, key: "user", subKey: "token", alias: "Token" };
const cookie: NewKey = { type: StorageType.COOKIE, key: "c", domain: "example.test", alias: "Cookie" };

function fakeSavedKeys(...keys: SavedKey[]) {
  const saves: SavedKey[][] = [];
  const savedKeys: SavedKeys = {
    getAll: async () => keys,
    save: async (keys) => void saves.push(keys),
    onChange: () => {},
  };
  return { savedKeys, saves };
}

test("imports exported keys after the ones that are there", async () => {
  const existing = { id: 7, type: StorageType.SESSION, key: "s", alias: "Token" };
  const { savedKeys, saves } = fakeSavedKeys(existing);

  expect(await importKeys(savedKeys, keysToFile([token, cookie]))).toEqual({ added: 2, skipped: [] });

  expect(saves).toEqual([[existing, { ...token, id: 8 }, { ...cookie, id: 9 }]]);
});

test("skips keys with an alias that is taken, also by another key in the file", async () => {
  const { savedKeys, saves } = fakeSavedKeys({ ...token, id: 1 });
  const file = keysToFile([{ ...token, alias: " token " }, cookie, { ...cookie, key: "other" }]);

  expect(await importKeys(savedKeys, file)).toEqual({ added: 1, skipped: ["token", "Cookie"] });
  expect(saves).toEqual([
    [
      { ...token, id: 1 },
      { ...cookie, id: 2 },
    ],
  ]);
});

for (const { name, text } of [
  { name: "text", text: "not json" },
  { name: "other JSON", text: '{"name":"something else"}' },
  { name: "null", text: "null" },
  { name: "a key without an alias", text: JSON.stringify({ keys: [token, { type: "local", key: "a" }] }) },
  { name: "an empty key", text: JSON.stringify({ keys: [{ ...token, key: "" }] }) },
  { name: "an unknown storage type", text: JSON.stringify({ keys: [{ ...token, type: "other" }] }) },
  { name: "a number as subkey", text: JSON.stringify({ keys: [{ ...token, subKey: 1 }] }) },
  { name: "a wrong domain", text: JSON.stringify({ keys: [{ ...cookie, domain: "not a domain" }] }) },
]) {
  test(`doesn't import a file with ${name}`, async () => {
    const { savedKeys, saves } = fakeSavedKeys();

    expect(await importKeys(savedKeys, text)).toEqual({ error: "not-a-key-file" });
    expect(saves).toEqual([]);
  });
}

test("says when the keys can't be read or saved", async () => {
  const { savedKeys, saves } = fakeSavedKeys();
  const fail = () => Promise.reject(new Error("no access"));

  expect(await importKeys({ ...savedKeys, getAll: fail }, keysToFile([token]))).toEqual({ error: "failed" });
  expect(await importKeys({ ...savedKeys, save: fail }, keysToFile([token]))).toEqual({ error: "failed" });
  expect(saves).toEqual([]);
});

test("exports the keys without their values, and imports them again", async ({ context, site, popup }) => {
  await site.evaluate(() => localStorage.setItem("user", '{"token":"secret"}'));
  await popup.openOn(site);
  await popup.page.locator("#menuBtn").click();
  await expect(popup.page.getByRole("button", { name: "Export entries" })).toBeDisabled();
  await popup.page.locator("#menuBtn").click();
  await popup.addKey({ storage: "Local storage", key: "user", subKey: "token", alias: "Token" });
  await popup.addKey({ storage: "Cookies", key: "c", domain: "example.test", alias: "Cookie" });
  await expect(popup.value("Token")).toHaveValue("secret");

  await popup.page.locator("#menuBtn").click();
  const downloading = popup.page.waitForEvent("download");
  await popup.page.getByRole("button", { name: "Export entries" }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe("key-retriever-keys.json");
  const file = await download.path();
  expect(JSON.parse(await readFile(file, "utf8"))).toEqual({ keys: [token, cookie] });

  await popup.chooseAction("Token", "Remove entry");
  await expect(popup.row("Token")).toHaveCount(0);
  await popup.page.locator("#menuBtn").click();
  const opening = context.waitForEvent("page");
  await popup.page.getByRole("link", { name: "Import entries" }).click();
  const importPage = await opening;
  await importPage.locator("#keyFile").setInputFiles(file);

  await expect(importPage.getByText("1 entry was added.")).toBeVisible();
  await expect(importPage.getByText("you already have entries with these aliases: Cookie.")).toBeVisible();
  // The popup that is still open shows it too.
  await expect(popup.row("Token")).toBeVisible();
  await expect(popup.page.locator("#keyList > li")).toHaveCount(2);

  await importPage
    .locator("#keyFile")
    .setInputFiles({ name: "other.json", mimeType: "application/json", buffer: Buffer.from("{}") });
  await expect(importPage.getByText("This isn't a file with entries")).toBeVisible();
  await expect(importPage.getByText("was added")).toBeHidden();
});
