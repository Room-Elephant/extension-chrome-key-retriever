/** Text strings are shown as they are, anything else as JSON. */
function getSubKey(value: string | undefined, subKey: string): string | undefined {
  const object = parseObject(value);
  if (!Object.hasOwn(object, subKey)) return undefined;

  const subValue = object[subKey];
  return typeof subValue === "string" ? subValue : JSON.stringify(subValue);
}

/** Returns nothing when the subkey holds an object or a list and the text isn't valid JSON. */
function setSubKey(value: string | undefined, subKey: string, text: string): string | undefined {
  const object = parseObject(value);
  const current = Object.hasOwn(object, subKey) ? object[subKey] : "";

  let subValue: unknown = text;
  // Keeps numbers, booleans and objects from turning into text when they're edited.
  if (typeof current !== "string") {
    try {
      subValue = JSON.parse(text);
    } catch {
      if (typeof current === "object" && current !== null) return undefined;
    }
  }
  return JSON.stringify(Object.assign(object, { [subKey]: subValue }));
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

export { getSubKey, setSubKey };
