import { PageKey, PageStorage, Type } from "../../domain/types";
import { getCookies, setCookie } from "./cookie";
import { getActiveTab } from "./tab";
import { getWebStorageValues, setWebStorageValue } from "./webStorage";

/** Gives access to the storage of the tab that is active when this is called. */
function browserFacade(): PageStorage {
  const activeTab = getActiveTab();

  async function getValues(type: Type, keys: PageKey[]) {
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

  async function setValue(type: Type, key: PageKey, value: string) {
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

export default browserFacade;
