import { HostStorage, SavedKey, StorageType } from "./types";
import { getSubKey, setSubKey } from "./subKey";

export interface KeyValue {
  id: number;
  /** Not set when the key doesn't exist, or when the host's storage can't be read. */
  value?: string;
  unreadable?: boolean;
}

export type SaveResult = "saved" | "failed" | "invalid-json" | "no-subkeys";

/** Reads and sets the values of the saved keys, or the part of the value that a subkey points to. */
function keyValues(hostStorage: HostStorage) {
  async function get(items: SavedKey[]): Promise<KeyValue[]> {
    const values = await Promise.all(Object.values(StorageType).map((type) => getValuesOfType(items, type)));
    const valueById = new Map(values.flat().map((value) => [value.id, value]));
    return items.map(({ id }) => valueById.get(id) ?? { id });
  }

  async function set(item: SavedKey, text: string): Promise<SaveResult> {
    const { type, key, subKey } = item;
    try {
      let value = text;
      if (subKey) {
        const [currentValue] = await hostStorage.getValues(type, [item]);
        const result = setSubKey(currentValue, subKey, text);
        if ("error" in result) return result.error;
        value = result.value;
      }
      await hostStorage.setValue(type, item, value);
      return "saved";
    } catch (e) {
      console.log(`🐶 ~ could not set ${type} value for key ${key}:`, e);
      return "failed";
    }
  }

  async function getValuesOfType(allItems: SavedKey[], type: StorageType): Promise<KeyValue[]> {
    const items = allItems.filter((item) => item.type === type);
    if (!items.length) return [];

    try {
      const values = await hostStorage.getValues(type, items);
      return items.map(({ id, subKey }, index) => {
        const value = values[index];
        return { id, value: subKey ? getSubKey(value, subKey) : value };
      });
    } catch (e) {
      console.log(`🐶 ~ could not read ${type} values:`, e);
      return items.map(({ id }) => ({ id, unreadable: true }));
    }
  }

  return {
    get,
    set,
  };
}

export default keyValues;
export type KeyValues = ReturnType<typeof keyValues>;
