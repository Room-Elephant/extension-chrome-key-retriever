import { expect, test } from "@playwright/test";
import { EMPTY_FIELDS, type EntryFields } from "../../src/core/entryForm";
import type { EntryValue, EntryValues } from "../../src/core/entryValues";
import newPopup, { type PopupState } from "../../src/core/popup";
import { type Entry, type HostKey, StorageType } from "../../src/core/types";

const entry = (id: number): Entry => ({ id, type: StorageType.LOCAL, key: `key ${id}`, alias: `alias ${id}` });

const fields = (change: Partial<EntryFields>): EntryFields => ({
  ...EMPTY_FIELDS,
  type: StorageType.LOCAL,
  key: "key",
  alias: "alias",
  ...change,
});

/** Starts the popup's logic without a browser. Each read of the values waits until the test answers it. */
function startPopup(...entries: Entry[]) {
  const states: PopupState[] = [];
  const reads: ((values: EntryValue[]) => void)[] = [];
  let changedElsewhere: (entries: Entry[]) => void = () => {};
  const entryValues: EntryValues = {
    get: () => new Promise((resolve) => reads.push(resolve)),
    set: async () => "saved",
  };
  const suggestionReads: { type: StorageType; answer: (keys: HostKey[]) => void }[] = [];
  const subKeyReads: { key: HostKey; answer: (subKeys: string[]) => void }[] = [];
  const suggestions = {
    getKeys: (type: StorageType) => new Promise<HostKey[]>((answer) => suggestionReads.push({ type, answer })),
    getSubKeys: (_type: StorageType, key: HostKey) =>
      new Promise<string[]>((answer) => subKeyReads.push({ key, answer })),
  };
  const saved: Entry[][] = [];
  const entryStore = {
    getAll: async () => entries,
    save: async (entries: Entry[]): Promise<void> => void saved.push(entries),
    onChange: (listener: typeof changedElsewhere) => (changedElsewhere = listener),
  };
  const popup = newPopup(entryStore, entryValues, suggestions, (state) => states.push(state));
  void popup.load();

  return {
    popup,
    entryValues,
    entryStore,
    saved,
    states,
    reads,
    suggestionReads,
    subKeyReads,
    state: () => states[states.length - 1],
    changeElsewhere: (entries: Entry[]) => changedElsewhere(entries),
  };
}

test("shows the entries before their values", async () => {
  const { state, states, reads } = startPopup(entry(1));
  await expect.poll(() => reads.length).toBe(1);

  expect(states).toHaveLength(1);
  expect(state()).toMatchObject({ screen: "list", rows: [{ entry: entry(1), mode: "closed" }] });

  reads[0]([{ id: 1, value: "value" }]);
  await expect.poll(() => state().rows[0].value).toBe("value");
});

test("ignores a read that finishes after a newer one", async () => {
  const { popup, state, reads } = startPopup(entry(1));
  await expect.poll(() => reads.length).toBe(1);
  const refreshed = popup.refresh();

  reads[1]([{ id: 1, value: "new" }]);
  await refreshed;
  reads[0]([{ id: 1, value: "old" }]);
  await new Promise((resolve) => setTimeout(resolve));

  expect(state().rows[0].value).toBe("new");
});

test("adding an entry goes back to the list without waiting for the values", async () => {
  const { popup, state, reads } = startPopup(entry(4));
  await expect.poll(() => reads.length).toBe(1);

  popup.openForm();
  popup.changeForm(fields({ key: "key 5", alias: " alias 5 " }));
  void popup.saveForm();

  await expect.poll(() => state().form).toBeUndefined();
  expect(state().rows.map((row) => row.entry)).toEqual([entry(4), entry(5)]);
});

for (const { name, change, errors } of [
  { name: "no key", change: { key: "" }, errors: { key: "missing" } },
  { name: "an alias with only spaces", change: { alias: "  " }, errors: { alias: "missing" } },
  { name: "the alias of another entry", change: { alias: " ALIAS 1 " }, errors: { alias: "taken" } },
  {
    name: "a wrong domain",
    change: { type: StorageType.COOKIE, domain: "not a domain" },
    errors: { domain: "invalid" },
  },
]) {
  test(`doesn't save an entry with ${name}`, async () => {
    const { popup, state, saved, reads } = startPopup(entry(1), entry(2));
    await expect.poll(() => reads.length).toBe(1);

    for (const id of [undefined, 2]) {
      popup.openForm(id);
      popup.changeForm(fields(change));
      expect(state().form?.errors).toBeUndefined();
      await popup.saveForm();
      expect(state().form).toMatchObject({ fields: fields(change), errors });

      popup.changeForm(fields({}));
      expect(state().form?.errors).toEqual({});
    }
    expect(saved).toEqual([]);
  });
}

test("allows the alias of an entry of another type, and ignores a domain that isn't for a cookie", async () => {
  const { popup, saved, reads } = startPopup(entry(1));
  await expect.poll(() => reads.length).toBe(1);

  popup.openForm();
  popup.changeForm(fields({ type: StorageType.SESSION, alias: "alias 1", domain: "not a domain" }));
  void popup.saveForm();

  await expect.poll(() => saved.length).toBe(1);
  expect(saved[0]).toEqual([entry(1), { id: 2, type: StorageType.SESSION, key: "key", alias: "alias 1" }]);
});

test("editing only the alias keeps the value, anything else reads it again", async () => {
  const { popup, state, reads } = startPopup(entry(1), entry(2));
  await expect.poll(() => reads.length).toBe(1);
  reads[0]([{ id: 1, value: "value" }, { id: 2 }]);
  await expect.poll(() => state().rows[0].value).toBe("value");
  popup.toggleValue(1);

  popup.openForm(1);
  popup.changeForm(fields({ key: "key 1", alias: "ALIAS 1" }));
  void popup.saveForm();
  await expect.poll(() => state().form).toBeUndefined();
  expect(state().rows).toMatchObject([
    { entry: { ...entry(1), alias: "ALIAS 1" }, value: "value", mode: "viewing" },
    { entry: entry(2) },
  ]);

  popup.openForm(1);
  popup.changeForm(fields({ key: "other", alias: "alias 1" }));
  void popup.saveForm();
  await expect.poll(() => state().form).toBeUndefined();
  expect(state().rows[0]).toEqual({ entry: { ...entry(1), key: "other" }, mode: "closed", draft: "" });
});

test("keeps an edited entry that another window removes", async () => {
  const { popup, saved, reads, changeElsewhere } = startPopup(entry(1), entry(2));
  await expect.poll(() => reads.length).toBe(1);

  popup.openForm(1);
  changeElsewhere([entry(2)]);
  void popup.saveForm();

  await expect.poll(() => saved.length).toBe(1);
  expect(saved[0]).toEqual([entry(2), entry(1)]);
});

test("keeps the form when the entry can't be saved", async () => {
  const { popup, entryStore, state, reads } = startPopup(entry(1));
  await expect.poll(() => reads.length).toBe(1);
  entryStore.save = () => Promise.reject(new Error("can't save"));

  popup.openForm(1);
  popup.changeForm(fields({}));
  await popup.saveForm();
  expect(state()).toMatchObject({ form: { id: 1, fields: fields({}), saveFailed: true }, rows: [{ entry: entry(1) }] });

  popup.changeForm(fields({ alias: "other" }));
  expect(state().form?.saveFailed).toBe(false);
});

test("a failed save keeps what changed in the form while saving", async () => {
  const { popup, entryStore, state, suggestionReads } = startPopup();
  await expect.poll(() => state()?.screen).toBe("list");
  let failSave = () => {};
  entryStore.save = () => new Promise((_, reject) => (failSave = () => reject(new Error("can't save"))));

  popup.openForm();
  popup.changeForm(fields({ type: StorageType.SESSION }));
  const saved = popup.saveForm();
  suggestionReads[0].answer([{ key: "session" }]);
  await expect.poll(() => state().form?.keySuggestions).toEqual([{ key: "session" }]);
  popup.changeForm(fields({ type: StorageType.SESSION, alias: "typed later" }));
  failSave();
  await saved;

  expect(state().form).toMatchObject({
    fields: { alias: "typed later" },
    keySuggestions: [{ key: "session" }],
    saveFailed: true,
  });
});

for (const { result, finish } of [
  { result: "works", finish: () => {} },
  {
    result: "fails",
    finish: () => {
      throw new Error("can't save");
    },
  },
]) {
  test(`a save that ${result} doesn't change a form that was opened later`, async () => {
    const { popup, entryStore, state } = startPopup();
    await expect.poll(() => state()?.screen).toBe("list");
    let finishSave = () => {};
    entryStore.save = () => new Promise<void>((resolve) => (finishSave = resolve)).then(finish);

    popup.openForm();
    popup.changeForm(fields({}));
    void popup.saveForm();
    popup.closeForm();
    popup.openForm();
    const { form } = state();
    finishSave();
    await new Promise((resolve) => setTimeout(resolve));

    expect(state().form).toEqual(form);
  });
}

test("keeps the open form and the draft when another window changes the entries", async () => {
  const { popup, state, reads, changeElsewhere } = startPopup(entry(1), entry(2));
  await expect.poll(() => reads.length).toBe(1);

  popup.editValue(1);
  popup.changeDraft(1, "draft");
  popup.openForm();
  changeElsewhere([entry(1), entry(3)]);

  expect(state().form).toBeDefined();
  expect(state().rows).toMatchObject([
    { entry: entry(1), mode: "editing", draft: "draft" },
    { entry: entry(3), mode: "closed" },
  ]);
});

test("cancelling an edit forgets the draft and the error", async () => {
  const { popup, entryValues, state, reads } = startPopup(entry(1));
  await expect.poll(() => reads.length).toBe(1);
  reads[0]([{ id: 1, value: "value" }]);
  await expect.poll(() => state().rows[0].value).toBe("value");
  entryValues.set = async () => "failed";

  popup.editValue(1);
  popup.changeDraft(1, "draft");
  await popup.saveValue(1);
  expect(state().rows[0]).toMatchObject({ mode: "editing", draft: "draft", value: "value", error: "failed" });

  popup.cancelEdit(1);
  expect(state().rows[0]).toMatchObject({ mode: "closed", error: undefined });
  popup.editValue(1);
  expect(state().rows[0].draft).toBe("value");
});

test("keeps an entry open when its value no longer exists, and says when values can't be read", async () => {
  const { popup, state, reads } = startPopup(entry(1), entry(2));
  await expect.poll(() => reads.length).toBe(1);
  reads[0]([
    { id: 1, value: "a" },
    { id: 2, value: "b" },
  ]);
  await expect.poll(() => state().rows[0].value).toBe("a");
  popup.toggleValue(1);

  const refreshed = popup.refresh();
  reads[1]([{ id: 1 }, { id: 2, unreadable: true }]);
  await refreshed;

  expect(state()).toMatchObject({
    unreadable: true,
    rows: [{ mode: "viewing", value: undefined }, { value: undefined }],
  });
});

test("ignores the keys of a storage that is no longer chosen", async () => {
  const { popup, state, suggestionReads } = startPopup();
  await expect.poll(() => state()?.screen).toBe("list");

  popup.openForm();
  popup.changeForm(fields({ type: StorageType.COOKIE }));
  expect(suggestionReads.map(({ type }) => type)).toEqual([StorageType.SESSION, StorageType.COOKIE]);
  suggestionReads[1].answer([{ key: "cookie" }]);
  await expect.poll(() => state().form?.keySuggestions).toEqual([{ key: "cookie" }]);
  suggestionReads[0].answer([{ key: "session" }]);
  await new Promise((resolve) => setTimeout(resolve));

  expect(state().form).toMatchObject({ keySuggestions: [{ key: "cookie" }], fields: { key: "key", alias: "alias" } });
});

test("doesn't suggest the sub-keys of another cookie while the domain is wrong", async () => {
  const { popup, state, subKeyReads } = startPopup();
  await expect.poll(() => state()?.screen).toBe("list");
  const typed = fields({ type: StorageType.COOKIE });

  popup.openForm();
  popup.changeForm(typed);
  popup.changeForm({ ...typed, domain: "example..test" });
  for (const { answer } of subKeyReads) answer(["token"]);
  await new Promise((resolve) => setTimeout(resolve));

  expect(state().form?.subKeySuggestions).toEqual([]);
});

test("choosing a key replaces the domain too, and nothing else", async () => {
  const { popup, state } = startPopup();
  await expect.poll(() => state()?.screen).toBe("list");
  const typed = fields({ type: StorageType.COOKIE, subKey: "sub-key" });

  popup.openForm();
  popup.changeForm(typed);
  popup.chooseKey({ key: "a", domain: "example.test" });
  expect(state().form?.fields).toEqual({ ...typed, key: "a", domain: "example.test" });
  popup.chooseKey({ key: "b" });
  expect(state().form?.fields).toEqual({ ...typed, key: "b", domain: "" });
});

test("reads the sub-keys again when the key or its domain changes, and ignores older reads", async () => {
  const { popup, state, subKeyReads } = startPopup();
  await expect.poll(() => state()?.screen).toBe("list");
  const typed = fields({ type: StorageType.COOKIE, key: "user" });

  popup.openForm();
  popup.changeForm(typed);
  popup.changeForm({ ...typed, domain: ".example.test" });
  popup.changeForm({ ...typed, domain: ".example.test", alias: "other", subKey: "t" });
  expect(subKeyReads.map(({ key }) => key)).toEqual([
    { key: "", domain: undefined },
    { key: "user", domain: undefined },
    { key: "user", domain: "example.test" },
  ]);

  subKeyReads[2].answer(["token"]);
  await expect.poll(() => state().form?.subKeySuggestions).toEqual(["token"]);
  subKeyReads[1].answer(["old"]);
  await new Promise((resolve) => setTimeout(resolve));
  expect(state().form?.subKeySuggestions).toEqual(["token"]);

  popup.chooseSubKey("token");
  expect(state().form).toMatchObject({ fields: { key: "user", subKey: "token" }, subKeySuggestions: ["token"] });
  popup.changeForm({ ...typed, key: "users" });
  expect(state().form?.subKeySuggestions).toEqual([]);

  const reads = subKeyReads.length;
  void popup.refresh();
  expect(subKeyReads).toHaveLength(reads + 1);
});
