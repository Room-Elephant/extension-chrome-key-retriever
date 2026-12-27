import { entriesToFile } from "./entryFile";
import { EMPTY_FIELDS, EntryErrors, EntryFields, entryToFields, fieldsToEntry, findErrors, nextId } from "./entryForm";
import { EntryValues, SaveResult } from "./entryValues";
import { Suggestions } from "./suggestions";
import { Entry, EntryStore, HostKey } from "./types";

export interface Row {
  entry: Entry;
  value?: string;
  mode: "closed" | "viewing" | "editing";
  draft: string;
  error?: Exclude<SaveResult, "saved">;
}

export interface Form {
  /** The entry that is being edited. Not set when adding one. */
  id?: number;
  fields: EntryFields;
  keySuggestions: HostKey[];
  subKeySuggestions: string[];
  /** Not set until the user tries to save. */
  errors?: EntryErrors;
  saveFailed: boolean;
}

export interface PopupState {
  /** "failed" when the saved entries can't be read. Adding an entry then would replace all of them. */
  screen: "loading" | "failed" | "list";
  /** Shown instead of the list while it is set. */
  form?: Form;
  rows: Row[];
  /** Some of the values couldn't be read from the host. */
  unreadable: boolean;
}

/** Everything the user can do in the popup. Calls `render` with the new state after each change. */
function popup(
  entryStore: EntryStore,
  entryValues: EntryValues,
  suggestions: Suggestions,
  render: (state: PopupState) => void,
) {
  let state: PopupState = { screen: "loading", rows: [], unreadable: false };
  let lastRead = 0;
  let lastKeysRead = 0;
  let lastSubKeysRead = 0;
  let lastOpenedForm = 0;

  async function load() {
    entryStore.onChange((entries) => void setEntries(entries));
    let entries: Entry[];
    try {
      entries = await entryStore.getAll();
    } catch (e) {
      console.log("🐶 ~ could not get the saved entries:", e);
      update({ screen: "failed" });
      return;
    }
    await setEntries(entries, { screen: "list" });
  }

  function openForm(id?: number) {
    lastOpenedForm++;
    const entry = getEntries().find((entry) => entry.id === id);
    const fields = entry ? entryToFields(entry) : EMPTY_FIELDS;
    update({ form: { id, fields, keySuggestions: [], subKeySuggestions: [], saveFailed: false } });
    void readKeys();
    void readSubKeys();
  }

  function closeForm() {
    update({ form: undefined });
  }

  function changeForm(fields: EntryFields) {
    const { form } = state;
    if (!form) return;
    const isOtherType = fields.type !== form.fields.type;
    const isOtherKey = isOtherType || fields.key !== form.fields.key || fields.domain !== form.fields.domain;
    update({
      form: {
        ...form,
        fields,
        keySuggestions: isOtherType ? [] : form.keySuggestions,
        subKeySuggestions: isOtherKey ? [] : form.subKeySuggestions,
        errors: form.errors && findFormErrors(form.id, fields),
        saveFailed: false,
      },
    });
    if (isOtherType) void readKeys();
    if (isOtherKey) void readSubKeys();
  }

  function chooseKey({ key, domain = "" }: HostKey) {
    if (state.form) changeForm({ ...state.form.fields, key, domain });
  }

  function chooseSubKey(subKey: string) {
    if (state.form) changeForm({ ...state.form.fields, subKey });
  }

  async function readKeys() {
    if (!state.form) return;
    const read = ++lastKeysRead;
    const keySuggestions = await suggestions.getKeys(state.form.fields.type);
    // The form can be closed by now, or show another type of storage.
    if (read !== lastKeysRead || !state.form) return;
    update({ form: { ...state.form, keySuggestions } });
  }

  async function readSubKeys() {
    if (!state.form) return;
    const read = ++lastSubKeysRead;
    const { fields } = state.form;
    if (findErrors(fields, []).domain) return; // It would read a cookie of another domain.
    const { type, key, domain } = fieldsToEntry(fields);
    const subKeySuggestions = await suggestions.getSubKeys(type, { key, domain });
    // The form can be closed by now, or have another key.
    if (read !== lastSubKeysRead || !state.form) return;
    update({ form: { ...state.form, subKeySuggestions } });
  }

  async function saveForm() {
    const { form } = state;
    if (!form) return;

    const errors = findFormErrors(form.id, form.fields);
    if (Object.keys(errors).length) {
      update({ form: { ...form, errors } });
      return;
    }

    const openedForm = lastOpenedForm;
    const entries = getEntries();
    const id = form.id ?? nextId(entries);
    const savedEntry = { ...fieldsToEntry(form.fields), id };
    // An entry can be removed in another window while it is being edited, so it isn't always there to replace.
    const newEntries = entries.some((entry) => entry.id === id)
      ? entries.map((entry) => (entry.id === id ? savedEntry : entry))
      : [...entries, savedEntry];
    try {
      await entryStore.save(newEntries);
    } catch (e) {
      console.log("🐶 ~ could not save the entry:", e);
      const { form } = state; // It can have changed while saving, be closed, or be another one.
      if (form && openedForm === lastOpenedForm)
        update({ form: { ...form, errors: findFormErrors(form.id, form.fields), saveFailed: true } });
      return;
    }
    await setEntries(newEntries, openedForm === lastOpenedForm ? { form: undefined } : {});
  }

  function findFormErrors(id: number | undefined, fields: EntryFields) {
    return findErrors(
      fields,
      getEntries().filter((entry) => entry.id !== id),
    );
  }

  async function removeEntry(id: number) {
    const entries = getEntries().filter((entry) => entry.id !== id);
    await entryStore.save(entries);
    await setEntries(entries);
  }

  function exportEntries() {
    return entriesToFile(getEntries());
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
    const row = state.rows.find(({ entry }) => entry.id === id);
    if (!row) return;

    const result = await entryValues.set(row.entry, row.draft);
    if (result !== "saved") {
      updateRow(id, () => ({ error: result }));
      return;
    }
    updateRow(id, () => ({ mode: "viewing", value: row.draft }));
    // Other entries can show the same value, or a part of it.
    await refresh();
  }

  async function refresh() {
    void readKeys();
    void readSubKeys();
    const read = ++lastRead;
    const values = await entryValues.get(getEntries());
    if (read !== lastRead) return; // A newer read has started, these values can be old.

    const valueById = new Map(values.map(({ id, value }) => [id, value]));
    update({
      unreadable: values.some(({ unreadable }) => unreadable),
      rows: state.rows.map((row) => ({ ...row, value: valueById.get(row.entry.id) })),
    });
  }

  async function setEntries(entries: Entry[], change: Partial<PopupState> = {}) {
    // Reading the values can take a while, so show the entries first.
    update({
      ...change,
      rows: entries.map((entry) => {
        const row = state.rows.find((row) => row.entry.id === entry.id);
        return row && haveSameValue(row.entry, entry) ? { ...row, entry } : { entry, mode: "closed", draft: "" };
      }),
    });
    await refresh();
  }

  function getEntries() {
    return state.rows.map(({ entry }) => entry);
  }

  function updateRow(id: number, change: (row: Row) => Partial<Row>) {
    update({ rows: state.rows.map((row) => (row.entry.id === id ? { ...row, ...change(row) } : row)) });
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
    chooseKey,
    chooseSubKey,
    saveForm,
    removeEntry,
    exportEntries,
    toggleValue,
    editValue,
    cancelEdit,
    changeDraft,
    saveValue,
    refresh,
  };
}

/** Whether both point to the same value, so an open row can stay open after an edit. */
function haveSameValue(a: Entry, b: Entry) {
  return a.type === b.type && a.key === b.key && a.subKey === b.subKey && a.domain === b.domain;
}

export default popup;
export type Popup = ReturnType<typeof popup>;
