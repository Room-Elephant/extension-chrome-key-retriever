import { KeyValues, SaveResult } from "./keyValues";
import { NewKey, SavedKey, SavedKeys } from "./types";

export interface Row {
  item: SavedKey;
  value?: string;
  mode: "closed" | "viewing" | "editing";
  /** What the user has typed while editing. */
  draft: string;
  error?: Exclude<SaveResult, "saved">;
}

export interface PopupState {
  /** "failed" when the saved keys can't be read. Adding a key then would replace all of them. */
  screen: "loading" | "failed" | "list" | "form";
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
    await setKeys(keys, "list");
  }

  function openForm() {
    update({ screen: "form" });
  }

  function closeForm() {
    update({ screen: "list" });
  }

  /** Keys of the same storage type need different aliases, otherwise they look the same in the list. */
  function isAliasTaken({ type, alias }: Pick<SavedKey, "type" | "alias">) {
    return state.rows.some(({ item }) => item.type === type && normalizeAlias(item.alias) === normalizeAlias(alias));
  }

  async function addKey(newKey: NewKey) {
    const keys = state.rows.map(({ item }) => item);
    const id = Math.max(0, ...keys.map((item) => item.id)) + 1;
    await saveKeys([...keys, { ...newKey, id }], "list");
  }

  async function deleteKey(id: number) {
    await saveKeys(state.rows.map(({ item }) => item).filter((item) => item.id !== id));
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
    const values = await keyValues.get(state.rows.map(({ item }) => item));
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

  async function saveKeys(keys: SavedKey[], screen?: PopupState["screen"]) {
    await savedKeys.save(keys);
    await setKeys(keys, screen);
  }

  async function setKeys(keys: SavedKey[], screen = state.screen) {
    // Reading the values can take a while, so show the keys first.
    update({
      screen,
      rows: keys.map((item) => {
        const row = state.rows.find((row) => row.item.id === item.id);
        return row ? { ...row, item } : { item, mode: "closed", draft: "" };
      }),
    });
    await refresh();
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
    isAliasTaken,
    addKey,
    deleteKey,
    toggleValue,
    editValue,
    cancelEdit,
    changeDraft,
    saveValue,
    refresh,
  };
}

function normalizeAlias(alias: string) {
  return alias.trim().toLowerCase();
}

export default popup;
export type Popup = ReturnType<typeof popup>;
