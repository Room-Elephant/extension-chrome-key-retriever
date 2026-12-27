import { parseCookieDomain } from "./cookieDomain";
import { Entry, NewEntry, StorageType } from "./types";

/** What is in the form, as the user typed it. */
export interface EntryFields {
  type: StorageType;
  key: string;
  subKey: string;
  domain: string;
  alias: string;
}

/** Only has the fields that aren't right. */
export interface EntryErrors {
  key?: "missing";
  domain?: "invalid";
  alias?: "missing" | "taken";
}

const EMPTY_FIELDS: EntryFields = { type: StorageType.SESSION, key: "", subKey: "", domain: "", alias: "" };

function entryToFields({ type, key, subKey = "", domain = "", alias }: NewEntry): EntryFields {
  return { type, key, subKey, domain, alias };
}

function fieldsToEntry({ type, key, subKey, domain, alias }: EntryFields): NewEntry {
  return {
    type,
    key,
    subKey: subKey || undefined,
    domain: type === StorageType.COOKIE ? parseCookieDomain(domain) : undefined,
    alias: alias.trim(),
  };
}

function findErrors({ type, key, domain, alias }: EntryFields, otherEntries: Entry[]): EntryErrors {
  const errors: EntryErrors = {};
  if (!key) errors.key = "missing";
  if (type === StorageType.COOKIE && domain.trim() && !parseCookieDomain(domain)) errors.domain = "invalid";

  // Entries of the same storage type need different aliases, otherwise they look the same in the list.
  const isTaken = otherEntries.some(
    (other) => other.type === type && normalizeAlias(other.alias) === normalizeAlias(alias),
  );
  if (!alias.trim()) errors.alias = "missing";
  else if (isTaken) errors.alias = "taken";
  return errors;
}

function nextId(entries: Entry[]): number {
  return Math.max(0, ...entries.map(({ id }) => id)) + 1;
}

function normalizeAlias(alias: string) {
  return alias.trim().toLowerCase();
}

export { EMPTY_FIELDS, entryToFields, fieldsToEntry, findErrors, nextId };
