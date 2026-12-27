import { expect, test } from "@playwright/test";
import type { KeyValue, KeyValues } from "../src/core/keyValues";
import newPopup, { type PopupState } from "../src/core/popup";
import { type SavedKey, StorageType } from "../src/core/types";

const item = (id: number): SavedKey => ({ id, type: StorageType.LOCAL, key: `key ${id}`, alias: `alias ${id}` });

/** Starts the popup's logic without a browser. Each read of the values waits until the test answers it. */
function startPopup(...keys: SavedKey[]) {
  const states: PopupState[] = [];
  const reads: ((values: KeyValue[]) => void)[] = [];
  let changedElsewhere: (keys: SavedKey[]) => void = () => {};
  const keyValues: KeyValues = {
    get: () => new Promise((resolve) => reads.push(resolve)),
    set: async () => "saved",
  };
  const savedKeys = {
    getAll: async () => keys,
    save: async () => {},
    onChange: (listener: typeof changedElsewhere) => (changedElsewhere = listener),
  };
  const popup = newPopup(savedKeys, keyValues, (state) => states.push(state));
  void popup.load();

  return {
    popup,
    keyValues,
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
  const { id: _id, ...newKey } = item(5);
  void popup.addKey(newKey);

  await expect.poll(() => state().screen).toBe("list");
  expect(state().rows.map((row) => row.item)).toEqual([item(4), item(5)]);
});

test("an alias is taken by a key of the same type, until that key is deleted", async () => {
  const { popup, reads } = startPopup(item(1));
  await expect.poll(() => reads.length).toBe(1);

  expect(popup.isAliasTaken({ type: StorageType.LOCAL, alias: " ALIAS 1 " })).toBe(true);
  expect(popup.isAliasTaken({ type: StorageType.SESSION, alias: "alias 1" })).toBe(false);
  expect(popup.isAliasTaken({ type: StorageType.LOCAL, alias: "alias 2" })).toBe(false);

  void popup.deleteKey(1);
  await expect.poll(() => popup.isAliasTaken({ type: StorageType.LOCAL, alias: "alias 1" })).toBe(false);
});

test("keeps the open form and the draft when another window changes the keys", async () => {
  const { popup, state, reads, changeElsewhere } = startPopup(item(1), item(2));
  await expect.poll(() => reads.length).toBe(1);

  popup.editValue(1);
  popup.changeDraft(1, "draft");
  popup.openForm();
  changeElsewhere([item(1), item(3)]);

  expect(state().screen).toBe("form");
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

test("closes a viewed value that no longer exists, and says when values can't be read", async () => {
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
    rows: [{ mode: "closed", value: undefined }, { value: undefined }],
  });
});
