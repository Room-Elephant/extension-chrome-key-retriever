import { SavedKeys, SavedKey } from "./core/types";

async function getAll(): Promise<SavedKey[]> {
  try {
    const { storeItems } = await chrome.storage.local.get<{ storeItems?: SavedKey[] }>(["storeItems"]);
    return storeItems ?? [];
  } catch (e) {
    console.log("🐶 ~ could not get the saved keys:", e);
    return [];
  }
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
