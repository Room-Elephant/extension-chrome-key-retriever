import { Entry, EntryStore } from "./core/types";

async function getAll(): Promise<Entry[]> {
  const { storeItems } = await chrome.storage.local.get<{ storeItems?: Entry[] }>(["storeItems"]);
  return storeItems ?? [];
}

async function save(storeItems: Entry[]) {
  await chrome.storage.local.set({ storeItems });
}

function onChange(listener: (entries: Entry[]) => void) {
  chrome.storage.onChanged.addListener((changes, namespace) => {
    if (namespace !== "local" || !changes.storeItems) return;
    listener((changes.storeItems.newValue as Entry[] | undefined) ?? []);
  });
}

const entryStore: EntryStore = { getAll, save, onChange };

export default entryStore;
