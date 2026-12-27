import { HostKey, HostStorage, Type } from "../core/types";
import { getCookies, setCookie } from "./cookies";
import { getWebStorageValues, setWebStorageValue } from "./webStorage";

/** The way in to the storage of the host: the website in the tab that is active when this is called. */
function newHostFacade(): HostStorage {
  const activeTabs = chrome.tabs.query({ active: true, currentWindow: true });

  async function getValues(type: Type, keys: HostKey[]) {
    const tab = await getTab();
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
    const tab = await getTab();
    switch (type) {
      case Type.LOCAL:
        return setWebStorageValue(tab, "localStorage", key, value);
      case Type.SESSION:
        return setWebStorageValue(tab, "sessionStorage", key, value);
      case Type.COOKIE:
        return setCookie(tab, key, value);
    }
  }

  /** The website can move to another address while the popup is open, so get the tab again each time. */
  async function getTab() {
    const [tab] = await activeTabs;
    if (tab?.id === undefined) throw new Error("There is no active tab");
    return chrome.tabs.get(tab.id);
  }

  return {
    getValues,
    setValue,
  };
}

export default newHostFacade;
