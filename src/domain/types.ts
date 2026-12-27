export enum Type {
  LOCAL = "local",
  SESSION = "session",
  COOKIE = "cookie",
}

export interface StoredItem {
  id: number;
  key: string;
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
  /** Keys that don't exist are left out of the result. */
  getValues(type: Type, keys: string[]): Promise<Map<string, string>>;
  setValue(type: Type, key: string, value: string): Promise<boolean>;
}

/** Keeps the user's keys. */
export interface KeyStore {
  getItems(): Promise<StoredItem[]>;
  saveItems(items: StoredItem[]): Promise<void>;
  /** Also called for changes made by another window. */
  onChange(listener: (items: StoredItem[]) => void): void;
}
