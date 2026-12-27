import { HostKey, HostStorage, Type } from "../core/types";
import { getCookies, setCookie } from "./cookies";
import { getWebStorageValues, setWebStorageValue } from "./webStorage";

/** The way in to the storage of the host: the website in the tab that is active when this is called. */
function newHostFacade(): HostStorage {
  const activeTab = getActiveTab();

  async function getValues(type: Type, keys: HostKey[]) {
    const tab = await activeTab;
    switch (type) {
      case Type.LOCAL:
        return getWebStorageValues(tab, "localStorage", keys);
      case Type.SESSION:
        return getWebStorageValues(tab, "sessionStorage", keys);
      case Type.COOKIE:
        return getCookies(tab, keys);
    }
  }

  async function setValue(type: Type, key: HostKey, value: string) {
    const tab = await activeTab;
    switch (type) {
      case Type.LOCAL:
        return setWebStorageValue(tab, "localStorage", key, value);
      case Type.SESSION:
        return setWebStorageValue(tab, "sessionStorage", key, value);
      case Type.COOKIE:
        return setCookie(tab, key, value);
    }
  }

  return {
    getValues,
    setValue,
  };
}

async function getActiveTab(): Promise<chrome.tabs.Tab> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

export default newHostFacade;
