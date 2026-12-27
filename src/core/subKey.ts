/** Text strings are shown as they are, anything else as JSON. */
function getSubKey(value: string | undefined, subKey: string): string | undefined {
  const object = parseObject(value);
  if (!object || !Object.hasOwn(object, subKey)) return undefined;

  const subValue = object[subKey];
  return typeof subValue === "string" ? subValue : JSON.stringify(subValue);
}

/** Leaves out the positions of a list, because numbers don't help to choose one. */
function listSubKeys(value: string | undefined): string[] {
  const object = parseObject(value);
  return object && !Array.isArray(object) ? Object.keys(object) : [];
}

/** Refuses changes that would lose what the value or its sub-key holds now. */
function setSubKey(
  value: string | undefined,
  subKey: string,
  text: string,
): { value: string } | { error: "invalid-json" | "no-subkeys" } {
  const object = value === undefined ? {} : parseObject(value);
  if (!object) return { error: "no-subkeys" };
  // A list only has the positions it already holds.
  if (Array.isArray(object) && !Object.keys(object).includes(subKey)) return { error: "no-subkeys" };

  const current = Object.hasOwn(object, subKey) ? object[subKey] : "";
  let subValue: unknown = text;
  // Keeps numbers, booleans and objects from turning into text when they're edited.
  if (typeof current !== "string") {
    try {
      subValue = JSON.parse(text);
    } catch {
      if (typeof current === "object" && current !== null) return { error: "invalid-json" };
    }
  }
  return { value: JSON.stringify(Object.assign(object, { [subKey]: subValue })) };
}

/** Returns nothing for values that aren't a JSON object or list. */
function parseObject(value: string | undefined): Record<string, unknown> | undefined {
  try {
    const parsed: unknown = JSON.parse(value ?? "");
    return typeof parsed === "object" && parsed !== null ? (parsed as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}

export { getSubKey, listSubKeys, setSubKey };
