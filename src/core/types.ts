export enum Type {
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

export interface SavedKey extends HostKey {
  id: number;
  subKey?: string;
  type: Type;
  alias: string;
}

export type NewKey = Omit<SavedKey, "id">;

export interface KeyValue {
  id: number;
  /** Not set when the key doesn't exist, or when the host's storage can't be read. */
  value?: string;
  unreadable?: boolean;
}

export type SaveResult = "saved" | "failed" | "invalid-json" | "no-subkeys";

/** Reads and writes the raw values of the host. Both methods reject when the host can't be accessed. */
export interface HostStorage {
  /** Returns the values in the order of the keys, `undefined` for keys that don't exist. */
  getValues(type: Type, keys: HostKey[]): Promise<(string | undefined)[]>;
  setValue(type: Type, key: HostKey, value: string): Promise<boolean>;
}

/** Keeps the user's keys. */
export interface SavedKeys {
  /** Rejects when the keys can't be read, which isn't the same as having none. */
  getAll(): Promise<SavedKey[]>;
  save(keys: SavedKey[]): Promise<void>;
  /** Also called for changes made by another window. */
  onChange(listener: (keys: SavedKey[]) => void): void;
}
