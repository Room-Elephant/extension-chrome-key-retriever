import { entryToFields, fieldsToEntry, findErrors, nextId } from "./entryForm";
import { EntryStore, NewEntry, StorageType } from "./types";

export type ImportResult =
  | { added: number; /** The aliases of the entries that weren't added, because they are taken. */ skipped: string[] }
  | { error: "not-an-entry-file" | "failed" };

/** The text of a file with the entries, but not their values. */
function entriesToFile(entries: NewEntry[]): string {
  const withoutIds = entries.map(({ type, key, subKey, domain, alias }) => ({ type, key, subKey, domain, alias }));
  return JSON.stringify({ keys: withoutIds }, null, 2);
}

/** Adds the entries of a file to the saved ones, without changing those. */
async function importEntries(entryStore: EntryStore, text: string): Promise<ImportResult> {
  const newEntries = readFile(text);
  if (!newEntries) return { error: "not-an-entry-file" };

  try {
    const entries = [...(await entryStore.getAll())];
    const skipped: string[] = [];
    let added = 0;
    for (const newEntry of newEntries) {
      if (findErrors(entryToFields(newEntry), entries).alias) {
        skipped.push(newEntry.alias);
      } else {
        entries.push({ ...newEntry, id: nextId(entries) });
        added++;
      }
    }
    if (added) await entryStore.save(entries);
    return { added, skipped };
  } catch (e) {
    console.log("🐶 ~ could not import the entries:", e);
    return { error: "failed" };
  }
}

/** Returns nothing when any of the entries isn't right, so a file is never imported in part because of a mistake in it. */
function readFile(text: string): NewEntry[] | undefined {
  try {
    const file: unknown = JSON.parse(text);
    if (!isObject(file) || !Array.isArray(file.keys) || !file.keys.every(isEntry)) return undefined;
    return file.keys.map((entry) => fieldsToEntry(entryToFields(entry)));
  } catch {
    return undefined;
  }
}

function isEntry(entry: unknown): entry is NewEntry {
  return (
    isObject(entry) &&
    Object.values<unknown>(StorageType).includes(entry.type) &&
    [entry.key, entry.alias, entry.subKey ?? "", entry.domain ?? ""].every((text) => typeof text === "string") &&
    !Object.keys(findErrors(entryToFields(entry as unknown as NewEntry), [])).length
  );
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export { entriesToFile, importEntries };
