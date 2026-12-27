import { NewStoredItem, StoredItem } from "../../domain/types";

function appStore(onStoreUpdate: (items: StoredItem[]) => Promise<void>) {
  let storeItems: StoredItem[] = [];

  chrome.storage.onChanged.addListener((changes, namespace) => {
    if (namespace !== "local") return;
    if (!changes?.storeItems) return;

    storeItems = (changes.storeItems.newValue as StoredItem[] | undefined) ?? [];
    void onStoreUpdate(storeItems);
  });

  async function getItems(): Promise<StoredItem[]> {
    try {
      const storeResult = await chrome.storage.local.get<{ storeItems?: StoredItem[] }>(["storeItems"]);
      storeItems = storeResult["storeItems"] ?? [];
      return storeItems;
    } catch (e) {
      console.log("🐶 ~ could not get items from extension store:", e);
      return [];
    }
  }

  async function addItem(newItem: NewStoredItem) {
    try {
      storeItems.push({ ...newItem, id: getLastId() + 1 });

      return new Promise<void>((resolve) => {
        chrome.storage.local.set({ storeItems }, function () {
          resolve();
        });
      });
    } catch (e) {
      console.log("🐶 ~ could not add items to extension store:", e);
    }
  }

  async function removeItem(itemId: number) {
    try {
      await chrome.storage.local.set({
        storeItems: storeItems.filter(({ id }) => itemId !== id),
      });
    } catch (e) {
      console.log("🐶 ~ could not delete items from extension store:", e);
    }
  }

  function getLastId() {
    return [...storeItems].sort((a, b) => a.id - b.id).at(-1)?.id || 0;
  }

  return {
    addItem,
    removeItem,
    getItems,
  };
}

export default appStore;
