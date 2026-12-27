import { HostKey, HostStorage, StorageType } from "./types";

/** The keys that the host has now, to choose from instead of typing one. */
function keySuggestions(hostStorage: HostStorage) {
  async function get(type: StorageType): Promise<HostKey[]> {
    try {
      return toSuggestions(await hostStorage.getKeys(type));
    } catch (e) {
      console.log(`🐶 ~ could not list the ${type} keys:`, e);
      return [];
    }
  }

  return { get };
}

/** Only keeps the domain when it's needed to tell keys apart, because an entry with a domain doesn't work elsewhere. */
function toSuggestions(hostKeys: HostKey[]): HostKey[] {
  const domainsByKey = new Map<string, Set<string | undefined>>();
  for (const { key, domain } of hostKeys) {
    if (!key) continue; // An entry can't have an empty key.
    if (/[\r\n]/.test(key)) continue; // The text field would remove the line break, which makes it another key.
    domainsByKey.set(key, (domainsByKey.get(key) ?? new Set()).add(domain));
  }
  return [...domainsByKey]
    .sort(([a], [b]) => a.localeCompare(b))
    .flatMap(([key, domains]) => (domains.size > 1 ? [...domains].map((domain) => ({ key, domain })) : [{ key }]));
}

function filterSuggestions(suggestions: HostKey[], text: string): HostKey[] {
  const searched = text.trim().toLowerCase();
  const matches = suggestions.filter(({ key }) => key.toLowerCase().includes(searched));
  // Nothing is left to choose, and the list would cover the fields below it.
  const isTyped = matches.length === 1 && matches[0].key === text && !matches[0].domain;
  return isTyped ? [] : matches;
}

export default keySuggestions;
export { filterSuggestions };
export type KeySuggestions = ReturnType<typeof keySuggestions>;
