import { fieldsToKey, findErrors, keyToFields, nextId } from "./keyForm";
import { NewKey, SavedKeys, StorageType } from "./types";

export type ImportResult =
  | { added: number; /** The aliases of the keys that weren't added, because they are taken. */ skipped: string[] }
  | { error: "not-a-key-file" | "failed" };

/** The text of a file with the keys, but not their values. */
function keysToFile(keys: NewKey[]): string {
  const withoutIds = keys.map(({ type, key, subKey, domain, alias }) => ({ type, key, subKey, domain, alias }));
  return JSON.stringify({ keys: withoutIds }, null, 2);
}

/** Adds the keys of a file to the saved ones, without changing those. */
async function importKeys(savedKeys: SavedKeys, text: string): Promise<ImportResult> {
  const newKeys = readFile(text);
  if (!newKeys) return { error: "not-a-key-file" };

  try {
    const keys = [...(await savedKeys.getAll())];
    const skipped: string[] = [];
    let added = 0;
    for (const newKey of newKeys) {
      if (findErrors(keyToFields(newKey), keys).alias) {
        skipped.push(newKey.alias);
      } else {
        keys.push({ ...newKey, id: nextId(keys) });
        added++;
      }
    }
    if (added) await savedKeys.save(keys);
    return { added, skipped };
  } catch (e) {
    console.log("🐶 ~ could not import the keys:", e);
    return { error: "failed" };
  }
}

/** Returns nothing when any of the keys isn't right, so a file is never imported in part because of a mistake in it. */
function readFile(text: string): NewKey[] | undefined {
  try {
    const file: unknown = JSON.parse(text);
    if (!isObject(file) || !Array.isArray(file.keys) || !file.keys.every(isKey)) return undefined;
    return file.keys.map((key) => fieldsToKey(keyToFields(key)));
  } catch {
    return undefined;
  }
}

function isKey(key: unknown): key is NewKey {
  return (
    isObject(key) &&
    Object.values<unknown>(StorageType).includes(key.type) &&
    [key.key, key.alias, key.subKey ?? "", key.domain ?? ""].every((text) => typeof text === "string") &&
    !Object.keys(findErrors(keyToFields(key as unknown as NewKey), [])).length
  );
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export { importKeys, keysToFile };
