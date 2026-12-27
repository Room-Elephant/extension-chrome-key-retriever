import { HostStorage, SaveResult, SavedKey, Type, KeyValue } from "./types";
import { getSubKey, setSubKey } from "./subKey";

function keyValues(hostStorage: HostStorage) {
  async function get(items: SavedKey[]): Promise<KeyValue[]> {
    const values = await Promise.all(Object.values(Type).map((type) => getValuesOfType(items, type)));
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
      return (await hostStorage.setValue(type, item, value)) ? "saved" : "failed";
    } catch (e) {
      console.log(`🐶 ~ could not set ${type} value for key ${key}:`, e);
      return "failed";
    }
  }

  async function getValuesOfType(allItems: SavedKey[], type: Type): Promise<KeyValue[]> {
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
