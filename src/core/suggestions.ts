import { listSubKeys } from "./subKey";
import { HostKey, HostStorage, StorageType } from "./types";

export interface Label {
  name: string;
  /** Tells apart suggestions with the same name. */
  detail?: string;
}

/** The keys and sub-keys that the host has now, to choose from instead of typing one. */
function suggestions(hostStorage: HostStorage) {
  async function getKeys(type: StorageType): Promise<HostKey[]> {
    try {
      return toKeySuggestions(await hostStorage.getKeys(type));
    } catch (e) {
      console.log(`🐶 ~ could not list the ${type} keys:`, e);
      return [];
    }
  }

  async function getSubKeys(type: StorageType, key: HostKey): Promise<string[]> {
    if (!key.key) return [];
    try {
      const [value] = await hostStorage.getValues(type, [key]);
      return listSubKeys(value)
        .filter(canBeTyped)
        .sort((a, b) => a.localeCompare(b));
    } catch (e) {
      console.log(`🐶 ~ could not list the sub-keys of ${type} key ${key.key}:`, e);
      return [];
    }
  }

  return { getKeys, getSubKeys };
}

/** A text field removes line breaks, which makes it another name. */
function canBeTyped(name: string) {
  return name !== "" && !/[\r\n]/.test(name);
}

/** Only keeps the domain when it's needed to tell keys apart, because an entry with a domain doesn't work elsewhere. */
function toKeySuggestions(hostKeys: HostKey[]): HostKey[] {
  const domainsByKey = new Map<string, Set<string | undefined>>();
  for (const { key, domain } of hostKeys) {
    if (!canBeTyped(key)) continue;
    domainsByKey.set(key, (domainsByKey.get(key) ?? new Set()).add(domain));
  }
  return [...domainsByKey]
    .sort(([a], [b]) => a.localeCompare(b))
    .flatMap(([key, domains]) => (domains.size > 1 ? [...domains].map((domain) => ({ key, domain })) : [{ key }]));
}

function filterSuggestions<T>(suggestions: T[], text: string, getLabel: (suggestion: T) => Label): T[] {
  const searched = text.trim().toLowerCase();
  const matches = suggestions.filter((suggestion) => getLabel(suggestion).name.toLowerCase().includes(searched));
  if (matches.length !== 1) return matches;

  // When it is already typed nothing is left to choose, and the list would cover other fields.
  const { name, detail } = getLabel(matches[0]);
  return name === text && !detail ? [] : matches;
}

export default suggestions;
export { filterSuggestions };
export type Suggestions = ReturnType<typeof suggestions>;
