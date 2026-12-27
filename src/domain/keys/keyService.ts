import { PageStorage, StoredItem, Type, ValueItem } from "../types";

function keyService(pageStorage: PageStorage) {
  async function getItemsValue(items: StoredItem[]): Promise<ValueItem[]> {
    const [local, session, cookie] = await Promise.all([
      getValuesOfType(items, Type.LOCAL),
      getValuesOfType(items, Type.SESSION),
      getValuesOfType(items, Type.COOKIE),
    ]);
    const values = { [Type.LOCAL]: local, [Type.SESSION]: session, [Type.COOKIE]: cookie };

    return items.map(({ id, type, key, subKey }) => {
      const value = values[type].get(key);
      return { id, value: subKey ? getSubKey(value, subKey) : value };
    });
  }

  async function setItemValue({ type, key, subKey }: StoredItem, value: string): Promise<boolean> {
    try {
      if (!subKey) return await pageStorage.setValue(type, key, value);

      const currentValue = (await pageStorage.getValues(type, [key])).get(key);
      return await pageStorage.setValue(type, key, setSubKey(currentValue, subKey, value));
    } catch (e) {
      console.log(`🐶 ~ could not set ${type} value for key ${key}:`, e);
      return false;
    }
  }

  async function getValuesOfType(items: StoredItem[], type: Type): Promise<Map<string, string>> {
    const keys = items.filter((item) => item.type === type).map(({ key }) => key);
    if (!keys.length) return new Map();

    try {
      return await pageStorage.getValues(type, keys);
    } catch (e) {
      console.log(`🐶 ~ could not read ${type} values:`, e);
      return new Map();
    }
  }

  return {
    getItemsValue,
    setItemValue,
  };
}

function getSubKey(value: string | undefined, subKey: string): string | undefined {
  return parseObject(value)[subKey] as string | undefined;
}

function setSubKey(value: string | undefined, subKey: string, subKeyValue: string): string {
  return JSON.stringify(Object.assign(parseObject(value), { [subKey]: subKeyValue }));
}

/** Values that aren't a JSON object count as an empty one. */
function parseObject(value: string | undefined): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(value ?? "{}");
    return typeof parsed === "object" && parsed !== null ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export default keyService;
