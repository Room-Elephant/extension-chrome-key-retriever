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
  value?: string;
}

export type NewStoredItem = Omit<StoredItem, "id" | "value">;

export type ValueItem = Pick<StoredItem, "id" | "value">;

/** Reads and writes the raw values of the page. Both methods reject when the page can't be accessed. */
export interface PageStorage {
  /** Keys that don't exist are left out of the result. */
  getValues(type: Type, keys: string[]): Promise<Map<string, string>>;
  setValue(type: Type, key: string, value: string): Promise<boolean>;
}
