import { expect, test } from "@playwright/test";
import { EMPTY_FIELDS, type KeyFields } from "../../src/core/keyForm";
import type { KeyValue, KeyValues } from "../../src/core/keyValues";
import newPopup, { type PopupState } from "../../src/core/popup";
import { type SavedKey, StorageType } from "../../src/core/types";

const item = (id: number): SavedKey => ({ id, type: StorageType.LOCAL, key: `key ${id}`, alias: `alias ${id}` });

const fields = (change: Partial<KeyFields>): KeyFields => ({
  ...EMPTY_FIELDS,
  type: StorageType.LOCAL,
  key: "key",
  alias: "alias",
  ...change,
});

/** Starts the popup's logic without a browser. Each read of the values waits until the test answers it. */
function startPopup(...keys: SavedKey[]) {
  const states: PopupState[] = [];
  const reads: ((values: KeyValue[]) => void)[] = [];
  let changedElsewhere: (keys: SavedKey[]) => void = () => {};
  const keyValues: KeyValues = {
    get: () => new Promise((resolve) => reads.push(resolve)),
    set: async () => "saved",
  };
  const saved: SavedKey[][] = [];
  const savedKeys = {
    getAll: async () => keys,
    save: async (keys: SavedKey[]) => void saved.push(keys),
    onChange: (listener: typeof changedElsewhere) => (changedElsewhere = listener),
  };
  const popup = newPopup(savedKeys, keyValues, (state) => states.push(state));
  void popup.load();

  return {
    popup,
    keyValues,
    savedKeys,
    saved,
    states,
    reads,
    state: () => states[states.length - 1],
    changeElsewhere: (keys: SavedKey[]) => changedElsewhere(keys),
  };
}

test("shows the keys before their values", async () => {
  const { state, states, reads } = startPopup(item(1));
  await expect.poll(() => reads.length).toBe(1);

  expect(states).toHaveLength(1);
  expect(state()).toMatchObject({ screen: "list", rows: [{ item: item(1), mode: "closed" }] });

  reads[0]([{ id: 1, value: "value" }]);
  await expect.poll(() => state().rows[0].value).toBe("value");
});

test("ignores a read that finishes after a newer one", async () => {
  const { popup, state, reads } = startPopup(item(1));
  await expect.poll(() => reads.length).toBe(1);
  const refreshed = popup.refresh();

  reads[1]([{ id: 1, value: "new" }]);
  await refreshed;
  reads[0]([{ id: 1, value: "old" }]);
  await new Promise((resolve) => setTimeout(resolve));

  expect(state().rows[0].value).toBe("new");
});

test("adding a key goes back to the list without waiting for the values", async () => {
  const { popup, state, reads } = startPopup(item(4));
  await expect.poll(() => reads.length).toBe(1);

  popup.openForm();
  popup.changeForm(fields({ key: "key 5", alias: " alias 5 " }));
  void popup.saveForm();

  await expect.poll(() => state().form).toBeUndefined();
  expect(state().rows.map((row) => row.item)).toEqual([item(4), item(5)]);
});

for (const { name, change, errors } of [
  { name: "no key", change: { key: "" }, errors: { key: "missing" } },
  { name: "an alias with only spaces", change: { alias: "  " }, errors: { alias: "missing" } },
  { name: "the alias of another key", change: { alias: " ALIAS 1 " }, errors: { alias: "taken" } },
  {
    name: "a wrong domain",
    change: { type: StorageType.COOKIE, domain: "not a domain" },
    errors: { domain: "invalid" },
  },
]) {
  test(`doesn't save a key with ${name}`, async () => {
    const { popup, state, saved, reads } = startPopup(item(1), item(2));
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

test("allows the alias of a key of another type, and ignores a domain that isn't for a cookie", async () => {
  const { popup, saved, reads } = startPopup(item(1));
  await expect.poll(() => reads.length).toBe(1);

  popup.openForm();
  popup.changeForm(fields({ type: StorageType.SESSION, alias: "alias 1", domain: "not a domain" }));
  void popup.saveForm();

  await expect.poll(() => saved.length).toBe(1);
  expect(saved[0]).toEqual([item(1), { id: 2, type: StorageType.SESSION, key: "key", alias: "alias 1" }]);
});

test("editing only the alias keeps the value, anything else reads it again", async () => {
  const { popup, state, reads } = startPopup(item(1), item(2));
  await expect.poll(() => reads.length).toBe(1);
  reads[0]([{ id: 1, value: "value" }, { id: 2 }]);
  await expect.poll(() => state().rows[0].value).toBe("value");
  popup.toggleValue(1);

  popup.openForm(1);
  popup.changeForm(fields({ key: "key 1", alias: "ALIAS 1" }));
  void popup.saveForm();
  await expect.poll(() => state().form).toBeUndefined();
  expect(state().rows).toMatchObject([
    { item: { ...item(1), alias: "ALIAS 1" }, value: "value", mode: "viewing" },
    { item: item(2) },
  ]);

  popup.openForm(1);
  popup.changeForm(fields({ key: "other", alias: "alias 1" }));
  void popup.saveForm();
  await expect.poll(() => state().form).toBeUndefined();
  expect(state().rows[0]).toEqual({ item: { ...item(1), key: "other" }, mode: "closed", draft: "" });
});

test("keeps an edited key that another window deletes", async () => {
  const { popup, saved, reads, changeElsewhere } = startPopup(item(1), item(2));
  await expect.poll(() => reads.length).toBe(1);

  popup.openForm(1);
  changeElsewhere([item(2)]);
  void popup.saveForm();

  await expect.poll(() => saved.length).toBe(1);
  expect(saved[0]).toEqual([item(2), item(1)]);
});

test("keeps the form when the key can't be saved", async () => {
  const { popup, savedKeys, state, reads } = startPopup(item(1));
  await expect.poll(() => reads.length).toBe(1);
  savedKeys.save = () => Promise.reject(new Error("can't save"));

  popup.openForm(1);
  popup.changeForm(fields({}));
  await popup.saveForm();
  expect(state()).toMatchObject({ form: { id: 1, fields: fields({}), saveFailed: true }, rows: [{ item: item(1) }] });

  popup.changeForm(fields({ alias: "other" }));
  expect(state().form?.saveFailed).toBe(false);
});

test("keeps the open form and the draft when another window changes the keys", async () => {
  const { popup, state, reads, changeElsewhere } = startPopup(item(1), item(2));
  await expect.poll(() => reads.length).toBe(1);

  popup.editValue(1);
  popup.changeDraft(1, "draft");
  popup.openForm();
  changeElsewhere([item(1), item(3)]);

  expect(state().form).toBeDefined();
  expect(state().rows).toMatchObject([
    { item: item(1), mode: "editing", draft: "draft" },
    { item: item(3), mode: "closed" },
  ]);
});

test("cancelling an edit forgets the draft and the error", async () => {
  const { popup, keyValues, state, reads } = startPopup(item(1));
  await expect.poll(() => reads.length).toBe(1);
  reads[0]([{ id: 1, value: "value" }]);
  await expect.poll(() => state().rows[0].value).toBe("value");
  keyValues.set = async () => "failed";

  popup.editValue(1);
  popup.changeDraft(1, "draft");
  await popup.saveValue(1);
  expect(state().rows[0]).toMatchObject({ mode: "editing", draft: "draft", value: "value", error: "failed" });

  popup.cancelEdit(1);
  expect(state().rows[0]).toMatchObject({ mode: "closed", error: undefined });
  popup.editValue(1);
  expect(state().rows[0].draft).toBe("value");
});

test("keeps a key open when its value no longer exists, and says when values can't be read", async () => {
  const { popup, state, reads } = startPopup(item(1), item(2));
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
