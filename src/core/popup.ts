import { EMPTY_FIELDS, fieldsToKey, findErrors, KeyErrors, KeyFields, keyToFields } from "./keyForm";
import { KeyValues, SaveResult } from "./keyValues";
import { SavedKey, SavedKeys } from "./types";

export interface Row {
  item: SavedKey;
  value?: string;
  mode: "closed" | "viewing" | "editing";
  /** What the user has typed while editing. */
  draft: string;
  error?: Exclude<SaveResult, "saved">;
}

/** The form to add or edit a key. */
export interface Form {
  /** The key that is being edited. Not set when adding one. */
  id?: number;
  fields: KeyFields;
  /** Not set until the user tries to save. */
  errors?: KeyErrors;
  saveFailed: boolean;
}

export interface PopupState {
  /** "failed" when the saved keys can't be read. Adding a key then would replace all of them. */
  screen: "loading" | "failed" | "list";
  /** Shown instead of the list while it is set. */
  form?: Form;
  rows: Row[];
  /** Some of the values couldn't be read from the host. */
  unreadable: boolean;
}

/** Everything the user can do in the popup. Calls `render` with the new state after each change. */
function popup(savedKeys: SavedKeys, keyValues: KeyValues, render: (state: PopupState) => void) {
  let state: PopupState = { screen: "loading", rows: [], unreadable: false };
  let lastRead = 0;

  async function load() {
    savedKeys.onChange((keys) => void setKeys(keys));
    let keys: SavedKey[];
    try {
      keys = await savedKeys.getAll();
    } catch (e) {
      console.log("🐶 ~ could not get the saved keys:", e);
      update({ screen: "failed" });
      return;
    }
    await setKeys(keys, { screen: "list" });
  }

  /** Opens an empty form, or the one of an existing key. */
  function openForm(id?: number) {
    const item = getKeys().find((item) => item.id === id);
    update({ form: { id, fields: item ? keyToFields(item) : EMPTY_FIELDS, saveFailed: false } });
  }

  function closeForm() {
    update({ form: undefined });
  }

  function changeForm(fields: KeyFields) {
    const { form } = state;
    if (!form) return;
    update({ form: { ...form, fields, errors: form.errors && findFormErrors(form.id, fields), saveFailed: false } });
  }

  async function saveForm() {
    const { form } = state;
    if (!form) return;

    const errors = findFormErrors(form.id, form.fields);
    if (Object.keys(errors).length) {
      update({ form: { ...form, errors } });
      return;
    }

    const keys = getKeys();
    const id = form.id ?? Math.max(0, ...keys.map((item) => item.id)) + 1;
    const savedKey = { ...fieldsToKey(form.fields), id };
    // A key can be deleted in another window while it is being edited, so it isn't always there to replace.
    const newKeys = keys.some((item) => item.id === id)
      ? keys.map((item) => (item.id === id ? savedKey : item))
      : [...keys, savedKey];
    try {
      await savedKeys.save(newKeys);
    } catch (e) {
      console.log("🐶 ~ could not save the key:", e);
      update({ form: { ...form, errors, saveFailed: true } });
      return;
    }
    await setKeys(newKeys, { form: undefined });
  }

  function findFormErrors(id: number | undefined, fields: KeyFields) {
    return findErrors(
      fields,
      getKeys().filter((item) => item.id !== id),
    );
  }

  async function deleteKey(id: number) {
    const keys = getKeys().filter((item) => item.id !== id);
    await savedKeys.save(keys);
    await setKeys(keys);
  }

  function toggleValue(id: number) {
    updateRow(id, ({ mode }) => ({ mode: mode === "closed" ? "viewing" : "closed", error: undefined }));
  }

  function editValue(id: number) {
    updateRow(id, ({ value = "" }) => ({ mode: "editing", draft: value, error: undefined }));
  }

  function cancelEdit(id: number) {
    updateRow(id, () => ({ mode: "closed", error: undefined }));
  }

  function changeDraft(id: number, draft: string) {
    updateRow(id, () => ({ draft, error: undefined }));
  }

  async function saveValue(id: number) {
    const row = state.rows.find(({ item }) => item.id === id);
    if (!row) return;

    const result = await keyValues.set(row.item, row.draft);
    if (result !== "saved") {
      updateRow(id, () => ({ error: result }));
      return;
    }
    updateRow(id, () => ({ mode: "viewing", value: row.draft }));
    // Other keys can show the same value, or a part of it.
    await refresh();
  }

  async function refresh() {
    const read = ++lastRead;
    const values = await keyValues.get(getKeys());
    if (read !== lastRead) return; // A newer read has started, these values can be old.

    const valueById = new Map(values.map(({ id, value }) => [id, value]));
    update({
      unreadable: values.some(({ unreadable }) => unreadable),
      rows: state.rows.map((row) => {
        const value = valueById.get(row.item.id);
        const nothingToView = row.mode === "viewing" && value === undefined;
        return { ...row, value, mode: nothingToView ? "closed" : row.mode };
      }),
    });
  }

  async function setKeys(keys: SavedKey[], change: Partial<PopupState> = {}) {
    // Reading the values can take a while, so show the keys first.
    update({
      ...change,
      rows: keys.map((item) => {
        const row = state.rows.find((row) => row.item.id === item.id);
        return row && haveSameValue(row.item, item) ? { ...row, item } : { item, mode: "closed", draft: "" };
      }),
    });
    await refresh();
  }

  function getKeys() {
    return state.rows.map(({ item }) => item);
  }

  function updateRow(id: number, change: (row: Row) => Partial<Row>) {
    update({ rows: state.rows.map((row) => (row.item.id === id ? { ...row, ...change(row) } : row)) });
  }

  function update(change: Partial<PopupState>) {
    state = { ...state, ...change };
    render(state);
  }

  return {
    load,
    openForm,
    closeForm,
    changeForm,
    saveForm,
    deleteKey,
    toggleValue,
    editValue,
    cancelEdit,
    changeDraft,
    saveValue,
    refresh,
  };
}

/** Not when an edit made the key point to something else. */
function haveSameValue(a: SavedKey, b: SavedKey) {
  return a.type === b.type && a.key === b.key && a.subKey === b.subKey && a.domain === b.domain;
}

export default popup;
export type Popup = ReturnType<typeof popup>;
