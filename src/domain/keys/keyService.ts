import { PageStorage, SaveResult, StoredItem, Type, ValueItem } from "../types";
import { getSubKey, setSubKey } from "./subKey";

function keyService(pageStorage: PageStorage) {
  async function getItemsValue(items: StoredItem[]): Promise<ValueItem[]> {
    const [local, session, cookie] = await Promise.all([
      getValuesOfType(items, Type.LOCAL),
      getValuesOfType(items, Type.SESSION),
      getValuesOfType(items, Type.COOKIE),
    ]);
    const values = { [Type.LOCAL]: local, [Type.SESSION]: session, [Type.COOKIE]: cookie };

    return items.map(({ id, type, key, subKey }) => {
      const valuesOfType = values[type];
      if (!valuesOfType) return { id, unreadable: true };

      const value = valuesOfType.get(key);
      return { id, value: subKey ? getSubKey(value, subKey) : value };
    });
  }

  async function setItemValue({ type, key, subKey }: StoredItem, text: string): Promise<SaveResult> {
    try {
      let value: string | undefined = text;
      if (subKey) {
        const currentValue = (await pageStorage.getValues(type, [key])).get(key);
        value = setSubKey(currentValue, subKey, text);
        if (value === undefined) return "invalid-json";
      }
      return (await pageStorage.setValue(type, key, value)) ? "saved" : "failed";
    } catch (e) {
      console.log(`🐶 ~ could not set ${type} value for key ${key}:`, e);
      return "failed";
    }
  }

  async function getValuesOfType(items: StoredItem[], type: Type): Promise<Map<string, string> | undefined> {
    const keys = items.filter((item) => item.type === type).map(({ key }) => key);
    if (!keys.length) return new Map();

    try {
      return await pageStorage.getValues(type, keys);
    } catch (e) {
      console.log(`🐶 ~ could not read ${type} values:`, e);
      return undefined;
    }
  }

  return {
    getItemsValue,
    setItemValue,
  };
}

export default keyService;
export type KeyService = ReturnType<typeof keyService>;
