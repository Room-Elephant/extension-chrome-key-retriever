import { HostKey } from "../core/types";
import { readInHost, type WebStorage, writeInHost } from "./injected/webStorageScripts";

async function getWebStorageValues(
  tab: chrome.tabs.Tab,
  storage: WebStorage,
  keys: HostKey[],
): Promise<(string | undefined)[]> {
  const [{ result }] = await chrome.scripting.executeScript({
    target: tabToTarget(tab),
    args: [storage, keys.map(({ key }) => key)],
    func: readInHost,
  });
  if (!result) throw new Error(`The page doesn't allow reading its ${storage}`);

  return result.map((value) => value ?? undefined);
}

async function setWebStorageValue(
  tab: chrome.tabs.Tab,
  storage: WebStorage,
  { key }: HostKey,
  value: string,
): Promise<boolean> {
  const [{ result }] = await chrome.scripting.executeScript({
    target: tabToTarget(tab),
    args: [storage, key, value],
    func: writeInHost,
  });
  return result === true;
}

function tabToTarget(tab: chrome.tabs.Tab): chrome.scripting.InjectionTarget {
  if (tab.id === undefined) throw new Error("The active tab can't be accessed");
  return { tabId: tab.id };
}

export { getWebStorageValues, setWebStorageValue };
