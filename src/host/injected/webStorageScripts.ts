// This code runs inside the host, the website in the open tab, and not in the extension.
// Chrome copies each function there on its own, so it can only use its arguments and what the website has:
// no imports, no `chrome`, and nothing else from this file.

type WebStorage = "localStorage" | "sessionStorage";

function listKeysInHost(storage: WebStorage): string[] | null {
  try {
    // Object.keys would miss keys with the name of a method or property of the storage, like "length".
    return Array.from({ length: window[storage].length }, (_, index) => window[storage].key(index) ?? "");
  } catch {
    return null;
  }
}

function readInHost(storage: WebStorage, keys: string[]): (string | null)[] | null {
  try {
    return keys.map((key) => window[storage].getItem(key));
  } catch {
    return null;
  }
}

function writeInHost(storage: WebStorage, key: string, value: string): boolean {
  try {
    window[storage].setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export { listKeysInHost, readInHost, writeInHost };
export type { WebStorage };
