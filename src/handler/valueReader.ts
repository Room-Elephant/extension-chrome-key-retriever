import { executeRequest, getSessionValue, getLocalValue } from "./operation/remote";
import { getCookie } from "./operation/cookie";
import { StoredItem } from "../types/storedItem";

async function getSessionValues(tab: chrome.tabs.Tab, sessionStoreItems: StoredItem[]): Promise<StoredItem[]> {
  try {
    return (await executeRequest(tab, [sessionStoreItems], getSessionValue)) as StoredItem[];
  } catch (e) {
    console.log("🐶 ~ could not read session values:", e);
  }
  return sessionStoreItems;
}

async function getLocalValues(tab: chrome.tabs.Tab, localStoreItems: StoredItem[]): Promise<StoredItem[]> {
  try {
    return (await executeRequest(tab, [localStoreItems], getLocalValue)) as StoredItem[];
  } catch (e) {
    console.log("🐶 ~ could not read local values:", e);
  }
  return localStoreItems;
}

async function getCookieValues(tab: chrome.tabs.Tab, cookieStoreItems: StoredItem[]): Promise<StoredItem[]> {
  try {
    return await getCookie(tab, cookieStoreItems);
  } catch (e) {
    console.log("🐶 ~ could not read cookie values:", e);
  }

  return cookieStoreItems;
}

export { getSessionValues, getLocalValues, getCookieValues };
