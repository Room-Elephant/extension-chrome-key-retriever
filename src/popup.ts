import appPage from "./page";
import browserFacade from "./adapters/browser/browserFacade";
import appStore from "./adapters/persistence/store";
import keyService from "./domain/keys/keyService";
import { NewStoredItem, StoredItem } from "./domain/types";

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

async function onStoreUpdate(items: StoredItem[]) {
  if (!items.length) {
    page.show(page.PAGES.EMPTY);
    return;
  }
  page.renderPresentationList(items);
  // Reading the values can take a while. Don't change the page after it, the user may have opened the form.
  page.show(page.PAGES.LIST);
  page.renderValueElements({ itemValues: await keys.getItemsValue(items) });
}

function onSaveItem(formData: NewStoredItem) {
  store.addItem(formData);
}

function onDeleteKeys(itemId: number) {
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
