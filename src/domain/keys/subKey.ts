/** Text strings are shown as they are, anything else as JSON. */
function getSubKey(value: string | undefined, subKey: string): string | undefined {
  const object = parseObject(value);
  if (!Object.hasOwn(object, subKey)) return undefined;

  const subValue = object[subKey];
  return typeof subValue === "string" ? subValue : JSON.stringify(subValue);
}

function setSubKey(value: string | undefined, subKey: string, text: string): string {
  const object = parseObject(value);
  const isText = !Object.hasOwn(object, subKey) || typeof object[subKey] === "string";

  return JSON.stringify(Object.assign(object, { [subKey]: isText ? text : parseOrKeepText(text) }));
}

/** Keeps numbers, booleans and objects from turning into text when they're edited. */
function parseOrKeepText(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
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
