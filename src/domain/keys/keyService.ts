import { PageStorage, SaveResult, StoredItem, Type, ValueItem } from "../types";
import { getSubKey, setSubKey } from "./subKey";

function keyService(pageStorage: PageStorage) {
  async function getItemsValue(items: StoredItem[]): Promise<ValueItem[]> {
    const values = await Promise.all(Object.values(Type).map((type) => getValuesOfType(items, type)));
    const valueById = new Map(values.flat().map((value) => [value.id, value]));
    return items.map(({ id }) => valueById.get(id) ?? { id });
  }

  async function setItemValue(item: StoredItem, text: string): Promise<SaveResult> {
    const { type, key, subKey } = item;
    try {
      let value: string | undefined = text;
      if (subKey) {
        const [currentValue] = await pageStorage.getValues(type, [item]);
        value = setSubKey(currentValue, subKey, text);
        if (value === undefined) return "invalid-json";
      }
      return (await pageStorage.setValue(type, item, value)) ? "saved" : "failed";
    } catch (e) {
      console.log(`🐶 ~ could not set ${type} value for key ${key}:`, e);
      return "failed";
    }
  }

  async function getValuesOfType(allItems: StoredItem[], type: Type): Promise<ValueItem[]> {
    const items = allItems.filter((item) => item.type === type);
    if (!items.length) return [];

    try {
      const values = await pageStorage.getValues(type, items);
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
    getItemsValue,
    setItemValue,
  };
}

export default keyService;
export type KeyService = ReturnType<typeof keyService>;
