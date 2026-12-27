import { KeyService } from "./keyService";
import { KeyStore, NewStoredItem, SaveResult, StoredItem } from "./types";

export interface Row {
  item: StoredItem;
  value?: string;
  mode: "closed" | "viewing" | "editing";
  /** What the user has typed while editing. */
  draft: string;
  error?: Exclude<SaveResult, "saved">;
}

export interface PopupState {
  page: "loading" | "list" | "form";
  rows: Row[];
  /** Some of the values couldn't be read from the page. */
  unreadable: boolean;
}

/** Everything the user can do in the popup. Calls `render` with the new state after each change. */
function popup(store: KeyStore, keys: KeyService, render: (state: PopupState) => void) {
  let state: PopupState = { page: "loading", rows: [], unreadable: false };
  let lastRead = 0;

  async function load() {
    store.onChange((items) => void setItems(items));
    await setItems(await store.getItems(), "list");
  }

  function openForm() {
    update({ page: "form" });
  }

  function closeForm() {
    update({ page: "list" });
  }

  /** Keys of the same storage type need different aliases, otherwise they look the same in the list. */
  function isAliasTaken({ type, alias }: Pick<StoredItem, "type" | "alias">) {
    return state.rows.some(({ item }) => item.type === type && normalizeAlias(item.alias) === normalizeAlias(alias));
  }

  async function addKey(newItem: NewStoredItem) {
    const items = state.rows.map(({ item }) => item);
    const id = Math.max(0, ...items.map((item) => item.id)) + 1;
    await saveItems([...items, { ...newItem, id }], "list");
  }

  async function deleteKey(id: number) {
    await saveItems(state.rows.map(({ item }) => item).filter((item) => item.id !== id));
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

    const result = await keys.setItemValue(row.item, row.draft);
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
    const values = await keys.getItemsValue(state.rows.map(({ item }) => item));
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

  async function saveItems(items: StoredItem[], page?: PopupState["page"]) {
    await store.saveItems(items);
    await setItems(items, page);
  }

  async function setItems(items: StoredItem[], page = state.page) {
    // Reading the values can take a while, so show the keys first.
    update({
      page,
      rows: items.map((item) => {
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
