import { expect, test } from "@playwright/test";
import newEntryValues from "../../src/core/entryValues";
import { type HostStorage, type Entry, StorageType } from "../../src/core/types";

function fakeStorage(values: Record<string, string>) {
  const stored = new Map(Object.entries(values));
  const storage: HostStorage = {
    getKeys: async () => [...stored.keys()].map((key) => ({ key })),
    getValues: async (type, keys) => keys.map(({ key }) => stored.get(`${type}:${key}`)),
    setValue: async (type, { key }, value) => {
      stored.set(`${type}:${key}`, value);
    },
  };
  return { storage, stored };
}

const entry = (id: number, type: StorageType, key: string, subKey?: string): Entry => ({
  id,
  type,
  key,
  subKey,
  alias: key,
});

test("matches values to entries by type, key and sub-key", async () => {
  const { storage } = fakeStorage({
    "local:a": "local a",
    "session:a": "session a",
    "cookie:user": '{"token":"abc"}',
    "local:text": "not json",
    "local:null": "null",
  });

  const values = await newEntryValues(storage).get([
    entry(1, StorageType.LOCAL, "a"),
    entry(2, StorageType.SESSION, "a"),
    entry(3, StorageType.COOKIE, "user", "token"),
    entry(4, StorageType.COOKIE, "user"),
    entry(5, StorageType.LOCAL, "missing"),
    entry(6, StorageType.LOCAL, "missing", "token"),
    entry(7, StorageType.LOCAL, "text", "token"),
    entry(8, StorageType.LOCAL, "null", "token"),
  ]);

  expect(values).toEqual([
    { id: 1, value: "local a" },
    { id: 2, value: "session a" },
    { id: 3, value: "abc" },
    { id: 4, value: '{"token":"abc"}' },
    { id: 5, value: undefined },
    { id: 6, value: undefined },
    { id: 7, value: undefined },
    { id: 8, value: undefined },
  ]);
});

for (const { name, before, after } of [
  { name: "keeps the other sub-keys", before: '{"token":"old","name":"keep"}', after: '{"token":"new","name":"keep"}' },
  { name: "adds a missing sub-key", before: '{"name":"keep"}', after: '{"name":"keep","token":"new"}' },
  { name: "creates a missing key", before: undefined, after: '{"token":"new"}' },
]) {
  test(`setting a sub-key ${name}`, async () => {
    const { storage, stored } = fakeStorage(before === undefined ? {} : { "local:user": before });

    expect(await newEntryValues(storage).set(entry(1, StorageType.LOCAL, "user", "token"), "new")).toBe("saved");

    expect(stored.get("local:user")).toBe(after);
  });
}

for (const { name, before, subKey } of [
  { name: "text", before: "not json", subKey: "token" },
  { name: "JSON text", before: '"text"', subKey: "token" },
  { name: "null", before: "null", subKey: "token" },
  { name: "a list, by name", before: "[1,2]", subKey: "token" },
  { name: "a list, by its length", before: "[1,2]", subKey: "length" },
  { name: "a list, by a position it doesn't have", before: "[1,2]", subKey: "5" },
]) {
  test(`refuses to set a sub-key of ${name}`, async () => {
    const { storage, stored } = fakeStorage({ "local:user": before });

    expect(await newEntryValues(storage).set(entry(1, StorageType.LOCAL, "user", subKey), "1")).toBe("no-subkeys");

    expect(stored.get("local:user")).toBe(before);
  });
}

test("sets a position of a list", async () => {
  const { storage, stored } = fakeStorage({ "local:list": '["a","b"]' });

  expect(await newEntryValues(storage).set(entry(1, StorageType.LOCAL, "list", "1"), "new")).toBe("saved");

  expect(stored.get("local:list")).toBe('["a","new"]');
});

for (const { type, before, shown, typed, after } of [
  { type: "text", before: '"5"', shown: "5", typed: "6", after: '"6"' },
  { type: "a number", before: "5", shown: "5", typed: "6", after: "6" },
  { type: "zero", before: "0", shown: "0", typed: "1", after: "1" },
  { type: "a boolean", before: "false", shown: "false", typed: "true", after: "true" },
  { type: "null", before: "null", shown: "null", typed: "text", after: '"text"' },
  { type: "empty text", before: '""', shown: "", typed: "text", after: '"text"' },
  { type: "an object", before: '{"a":1}', shown: '{"a":1}', typed: '{"a":2}', after: '{"a":2}' },
  { type: "a list", before: "[1,2]", shown: "[1,2]", typed: "[3]", after: "[3]" },
]) {
  test(`shows a sub-key with ${type} and keeps its type when set`, async () => {
    const { storage, stored } = fakeStorage({ "local:user": `{"sub":${before}}` });
    const subKeyEntry = entry(1, StorageType.LOCAL, "user", "sub");

    expect(await newEntryValues(storage).get([subKeyEntry])).toEqual([{ id: 1, value: shown }]);
    await newEntryValues(storage).set(subKeyEntry, typed);

    expect(stored.get("local:user")).toBe(`{"sub":${after}}`);
  });
}

test("doesn't overwrite a key when its current value can't be read", async () => {
  const { storage, stored } = fakeStorage({ "local:user": '{"name":"keep"}' });
  storage.getValues = () => Promise.reject(new Error("no access"));

  expect(await newEntryValues(storage).set(entry(1, StorageType.LOCAL, "user", "token"), "new")).toBe("failed");

  expect(stored.get("local:user")).toBe('{"name":"keep"}');
});

test("still returns the other types when one can't be read", async () => {
  const { storage } = fakeStorage({ "cookie:c": "cookie" });
  const getValues = storage.getValues;
  storage.getValues = (type, keys) =>
    type === StorageType.COOKIE ? getValues(type, keys) : Promise.reject(new Error("no access"));

  const values = await newEntryValues(storage).get([
    entry(1, StorageType.LOCAL, "l"),
    entry(2, StorageType.COOKIE, "c"),
  ]);

  expect(values).toEqual([
    { id: 1, unreadable: true },
    { id: 2, value: "cookie" },
  ]);
});
