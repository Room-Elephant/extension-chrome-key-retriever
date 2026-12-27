type WebStorage = "localStorage" | "sessionStorage";

async function getWebStorageValues(
  tab: chrome.tabs.Tab,
  storage: WebStorage,
  keys: string[],
): Promise<Map<string, string>> {
  const [{ result }] = await chrome.scripting.executeScript({
    target: tabToTarget(tab),
    args: [storage, keys],
    func: readInPage,
  });
  if (!result) throw new Error(`The page doesn't allow reading its ${storage}`);

  return new Map(result);
}

async function setWebStorageValue(
  tab: chrome.tabs.Tab,
  storage: WebStorage,
  key: string,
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

function readInPage(storage: WebStorage, keys: string[]): [string, string][] | null {
  try {
    return keys
      .map((key): [string, string | null] => [key, window[storage].getItem(key)])
      .filter((entry): entry is [string, string] => entry[1] !== null);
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
