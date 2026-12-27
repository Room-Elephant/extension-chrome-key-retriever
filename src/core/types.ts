export enum Type {
  LOCAL = "local",
  SESSION = "session",
  COOKIE = "cookie",
}

/** Where a value is in one of the page's storages. */
export interface PageKey {
  key: string;
  /** Only for cookies. Without it, the most specific cookie the page can use is meant. */
  domain?: string;
}

export interface StoredItem extends PageKey {
  id: number;
  subKey?: string;
  type: Type;
  alias: string;
}

export type NewStoredItem = Omit<StoredItem, "id">;

export interface ValueItem {
  id: number;
  /** Not set when the key doesn't exist, or when the page's storage can't be read. */
  value?: string;
  unreadable?: boolean;
}

export type SaveResult = "saved" | "failed" | "invalid-json";

/** Reads and writes the raw values of the page. Both methods reject when the page can't be accessed. */
export interface PageStorage {
  /** Returns the values in the order of the keys, `undefined` for keys that don't exist. */
  getValues(type: Type, keys: PageKey[]): Promise<(string | undefined)[]>;
  setValue(type: Type, key: PageKey, value: string): Promise<boolean>;
}

/** Keeps the user's keys. */
export interface KeyStore {
  getItems(): Promise<StoredItem[]>;
  saveItems(items: StoredItem[]): Promise<void>;
  /** Also called for changes made by another window. */
  onChange(listener: (items: StoredItem[]) => void): void;
}
