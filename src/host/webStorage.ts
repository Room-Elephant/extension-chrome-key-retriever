import { HostKey } from "../core/types";
import { listKeysInHost, readInHost, type WebStorage, writeInHost } from "./injected/webStorageScripts";

function webStorage(storage: WebStorage) {
  async function getKeys(tab: chrome.tabs.Tab): Promise<HostKey[]> {
    const [{ result }] = await chrome.scripting.executeScript({
      target: tabToTarget(tab),
      args: [storage],
      func: listKeysInHost,
    });
    if (!result) throw new Error(`The page doesn't allow reading its ${storage}`);

    return result.map((key) => ({ key }));
  }

  async function getValues(tab: chrome.tabs.Tab, keys: HostKey[]): Promise<(string | undefined)[]> {
    const [{ result }] = await chrome.scripting.executeScript({
      target: tabToTarget(tab),
      args: [storage, keys.map(({ key }) => key)],
      func: readInHost,
    });
    if (!result) throw new Error(`The page doesn't allow reading its ${storage}`);

    return result.map((value) => value ?? undefined);
  }

  async function setValue(tab: chrome.tabs.Tab, { key }: HostKey, value: string): Promise<void> {
    const [{ result }] = await chrome.scripting.executeScript({
      target: tabToTarget(tab),
      args: [storage, key, value],
      func: writeInHost,
    });
    if (!result) throw new Error(`The page doesn't allow changing its ${storage}`);
  }

  return { getKeys, getValues, setValue };
}

function tabToTarget(tab: chrome.tabs.Tab): chrome.scripting.InjectionTarget {
  if (tab.id === undefined) throw new Error("The active tab can't be accessed");
  return { tabId: tab.id };
}

export default webStorage;
