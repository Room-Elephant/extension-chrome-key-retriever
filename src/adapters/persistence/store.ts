import { KeyStore, StoredItem } from "../../domain/types";

function appStore(): KeyStore {
  async function getItems(): Promise<StoredItem[]> {
    try {
      const { storeItems } = await chrome.storage.local.get<{ storeItems?: StoredItem[] }>(["storeItems"]);
      return storeItems ?? [];
    } catch (e) {
      console.log("🐶 ~ could not get items from extension store:", e);
      return [];
    }
  }

  async function saveItems(storeItems: StoredItem[]) {
    await chrome.storage.local.set({ storeItems });
  }

  function onChange(listener: (items: StoredItem[]) => void) {
    chrome.storage.onChanged.addListener((changes, namespace) => {
      if (namespace !== "local" || !changes.storeItems) return;
      listener((changes.storeItems.newValue as StoredItem[] | undefined) ?? []);
    });
  }

  return {
    getItems,
    saveItems,
    onChange,
  };
}

export default appStore;
