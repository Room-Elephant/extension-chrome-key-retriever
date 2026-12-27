export enum StorageType {
  LOCAL = "local",
  SESSION = "session",
  COOKIE = "cookie",
}

/** Where a value is in one of the storages of the host, the website in the open tab. */
export interface HostKey {
  key: string;
  /** Only for cookies. Without it, the most specific cookie the host can use is meant. */
  domain?: string;
}

export interface Entry extends HostKey {
  id: number;
  subKey?: string;
  type: StorageType;
  alias: string;
}

export type NewEntry = Omit<Entry, "id">;

/** Reads and writes the raw values of the host. All methods reject when that isn't possible. */
export interface HostStorage {
  /** Cookies with the same name are all in it, each with its domain. */
  getKeys(type: StorageType): Promise<HostKey[]>;
  /** Returns the values in the order of the keys, `undefined` for keys that don't exist. */
  getValues(type: StorageType, keys: HostKey[]): Promise<(string | undefined)[]>;
  setValue(type: StorageType, key: HostKey, value: string): Promise<void>;
}

export interface EntryStore {
  /** Rejects when the entries can't be read, which isn't the same as having none. */
  getAll(): Promise<Entry[]>;
  save(entries: Entry[]): Promise<void>;
  /** Also called for changes made by another window. */
  onChange(listener: (entries: Entry[]) => void): void;
}
