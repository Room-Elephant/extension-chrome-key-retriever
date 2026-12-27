import { HostStorage, StorageType } from "../core/types";
import cookies from "./cookies";
import webStorage from "./webStorage";

const storages = {
  [StorageType.LOCAL]: webStorage("localStorage"),
  [StorageType.SESSION]: webStorage("sessionStorage"),
  [StorageType.COOKIE]: cookies,
};

/** The way in to the storage of the host: the website in the tab that is active when this is called. */
function newHostFacade(): HostStorage {
  const activeTabs = chrome.tabs.query({ active: true, currentWindow: true });

  /** The website can move to another address while the popup is open, so get the tab again each time. */
  async function getTab() {
    const [tab] = await activeTabs;
    if (tab?.id === undefined) throw new Error("There is no active tab");
    return chrome.tabs.get(tab.id);
  }

  return {
    getKeys: async (type) => storages[type].getKeys(await getTab()),
    getValues: async (type, keys) => storages[type].getValues(await getTab(), keys),
    setValue: async (type, key, value) => storages[type].setValue(await getTab(), key, value),
  };
}

export default newHostFacade;
