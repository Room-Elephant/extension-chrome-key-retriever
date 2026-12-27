import appPage from "./page";
import browserFacade from "./adapters/browser/browserFacade";
import appStore from "./adapters/persistence/store";
import keyService from "./domain/keys/keyService";
import { StoredItem } from "./domain/types";
import { Item } from "./types/item";

const store = appStore(onStoreUpdate);
const keys = keyService(browserFacade());
const page = appPage({
  storeSave: onSaveItem,
  storeDelete: onDeleteKeys,
  storeSet: onSetItemValue,
  refreshValues: onRefreshValues,
});

document.addEventListener("DOMContentLoaded", async function () {
  onStoreUpdate(await store.getItems());
});

async function onStoreUpdate(items: Item[]) {
  if (!items?.length) {
    page.show(page.PAGES.EMPTY);
    return;
  }
  page.renderPresentationList(items);
  page.renderValueElements({ itemValues: await keys.getItemsValue(items) });
  page.show(page.PAGES.LIST);
}

function onSaveItem(formData) {
  store.addItem(formData);
}

function onDeleteKeys(itemId) {
  store.removeItem(itemId);
}

async function onSetItemValue(item: StoredItem, value: string) {
  const saved = await keys.setItemValue(item, value);
  if (!saved) return;

  page.renderValueElements({ newValue: { id: item.id, value } });
}

async function onRefreshValues(items: StoredItem[]) {
  page.renderValueElements({ itemValues: await keys.getItemsValue(items) });
}
