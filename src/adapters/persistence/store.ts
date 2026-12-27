import { Item } from "../../types/item";
import { StoredItem } from "../../domain/types";

function appStore(onStoreUpdate: (items: StoredItem[]) => Promise<void>) {
  let storeItems: Item[] = [];

  chrome.storage.onChanged.addListener((changes, namespace) => {
    if (namespace !== "local") return;
    if (!changes?.storeItems) return;

    storeItems = changes.storeItems.newValue as Item[];
    void onStoreUpdate(storeItems);
  });

  async function getItems() {
    try {
      const storeResult = await chrome.storage.local.get<{ storeItems?: Item[] }>(["storeItems"]);
      storeItems = storeResult["storeItems"] ?? [];
      return storeItems;
    } catch (e) {
      console.log("🐶 ~ could not get items from extension store:", e);
    }
  }

  async function addItem(newItem) {
    try {
      let lastId = getLastId();
      newItem.id = ++lastId;

      storeItems.push(newItem);

      return new Promise<void>((resolve) => {
        chrome.storage.local.set({ storeItems }, function () {
          resolve();
        });
      });
    } catch (e) {
      console.log("🐶 ~ could not add items to extension store:", e);
    }
  }

  async function removeItem(itemId) {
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
