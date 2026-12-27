import { Entry, HostStorage, StorageType } from "./types";
import { getSubKey, setSubKey } from "./subKey";

export interface EntryValue {
  id: number;
  /** Not set when the key doesn't exist, or when the host's storage can't be read. */
  value?: string;
  unreadable?: boolean;
}

export type SaveResult = "saved" | "failed" | "invalid-json" | "no-subkeys";

/** Reads and sets the values of the entries, or the part of the value that a sub-key points to. */
function entryValues(hostStorage: HostStorage) {
  async function get(entries: Entry[]): Promise<EntryValue[]> {
    const values = await Promise.all(Object.values(StorageType).map((type) => getValuesOfType(entries, type)));
    const valueById = new Map(values.flat().map((value) => [value.id, value]));
    return entries.map(({ id }) => valueById.get(id) ?? { id });
  }

  async function set(entry: Entry, text: string): Promise<SaveResult> {
    const { type, key, subKey } = entry;
    try {
      let value = text;
      if (subKey) {
        const [currentValue] = await hostStorage.getValues(type, [entry]);
        const result = setSubKey(currentValue, subKey, text);
        if ("error" in result) return result.error;
        value = result.value;
      }
      await hostStorage.setValue(type, entry, value);
      return "saved";
    } catch (e) {
      console.log(`🐶 ~ could not set ${type} value for key ${key}:`, e);
      return "failed";
    }
  }

  async function getValuesOfType(allEntries: Entry[], type: StorageType): Promise<EntryValue[]> {
    const entries = allEntries.filter((entry) => entry.type === type);
    if (!entries.length) return [];

    try {
      const values = await hostStorage.getValues(type, entries);
      return entries.map(({ id, subKey }, index) => {
        const value = values[index];
        return { id, value: subKey ? getSubKey(value, subKey) : value };
      });
    } catch (e) {
      console.log(`🐶 ~ could not read ${type} values:`, e);
      return entries.map(({ id }) => ({ id, unreadable: true }));
    }
  }

  return {
    get,
    set,
  };
}

export default entryValues;
export type EntryValues = ReturnType<typeof entryValues>;
