import { PageKey } from "../../domain/types";

type WebStorage = "localStorage" | "sessionStorage";

async function getWebStorageValues(
  tab: chrome.tabs.Tab,
  storage: WebStorage,
  keys: PageKey[],
): Promise<(string | undefined)[]> {
  const [{ result }] = await chrome.scripting.executeScript({
    target: tabToTarget(tab),
    args: [storage, keys.map(({ key }) => key)],
    func: readInPage,
  });
  if (!result) throw new Error(`The page doesn't allow reading its ${storage}`);

  return result.map((value) => value ?? undefined);
}

async function setWebStorageValue(
  tab: chrome.tabs.Tab,
  storage: WebStorage,
  { key }: PageKey,
  value: string,
): Promise<boolean> {
  const [{ result }] = await chrome.scripting.executeScript({
    target: tabToTarget(tab),
    args: [storage, key, value],
    func: writeInPage,
  });
  return result === true;
}

function tabToTarget(tab: chrome.tabs.Tab): chrome.scripting.InjectionTarget {
  if (tab.id === undefined) throw new Error("The active tab can't be accessed");
  return { tabId: tab.id };
}

// The functions below run inside the page, so they can't use anything from outside their own body.

function readInPage(storage: WebStorage, keys: string[]): (string | null)[] | null {
  try {
    return keys.map((key) => window[storage].getItem(key));
  } catch {
    return null;
  }
}

function writeInPage(storage: WebStorage, key: string, value: string): boolean {
  try {
    window[storage].setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export { getWebStorageValues, setWebStorageValue };
