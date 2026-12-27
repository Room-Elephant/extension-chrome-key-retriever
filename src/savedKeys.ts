import { SavedKeys, SavedKey } from "./core/types";

async function getAll(): Promise<SavedKey[]> {
  const { storeItems } = await chrome.storage.local.get<{ storeItems?: SavedKey[] }>(["storeItems"]);
  return storeItems ?? [];
}

async function save(storeItems: SavedKey[]) {
  await chrome.storage.local.set({ storeItems });
}

function onChange(listener: (keys: SavedKey[]) => void) {
  chrome.storage.onChanged.addListener((changes, namespace) => {
    if (namespace !== "local" || !changes.storeItems) return;
    listener((changes.storeItems.newValue as SavedKey[] | undefined) ?? []);
  });
}

const savedKeys: SavedKeys = { getAll, save, onChange };

export default savedKeys;
