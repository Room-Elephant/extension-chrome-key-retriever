import { parseCookieDomain } from "./cookieDomain";
import { NewKey, SavedKey, StorageType } from "./types";

/** What is in the form, as the user typed it. */
export interface KeyFields {
  type: StorageType;
  key: string;
  subKey: string;
  domain: string;
  alias: string;
}

/** Only has the fields that aren't right. */
export interface KeyErrors {
  key?: "missing";
  domain?: "invalid";
  alias?: "missing" | "taken";
}

const EMPTY_FIELDS: KeyFields = { type: StorageType.SESSION, key: "", subKey: "", domain: "", alias: "" };

function keyToFields({ type, key, subKey = "", domain = "", alias }: NewKey): KeyFields {
  return { type, key, subKey, domain, alias };
}

function fieldsToKey({ type, key, subKey, domain, alias }: KeyFields): NewKey {
  return {
    type,
    key,
    subKey: subKey || undefined,
    domain: type === StorageType.COOKIE ? parseCookieDomain(domain) : undefined,
    alias: alias.trim(),
  };
}

function findErrors({ type, key, domain, alias }: KeyFields, otherKeys: SavedKey[]): KeyErrors {
  const errors: KeyErrors = {};
  if (!key) errors.key = "missing";
  if (type === StorageType.COOKIE && domain.trim() && !parseCookieDomain(domain)) errors.domain = "invalid";

  // Keys of the same storage type need different aliases, otherwise they look the same in the list.
  const isTaken = otherKeys.some(
    (other) => other.type === type && normalizeAlias(other.alias) === normalizeAlias(alias),
  );
  if (!alias.trim()) errors.alias = "missing";
  else if (isTaken) errors.alias = "taken";
  return errors;
}

function nextId(keys: SavedKey[]): number {
  return Math.max(0, ...keys.map(({ id }) => id)) + 1;
}

function normalizeAlias(alias: string) {
  return alias.trim().toLowerCase();
}

export { EMPTY_FIELDS, fieldsToKey, findErrors, keyToFields, nextId };
