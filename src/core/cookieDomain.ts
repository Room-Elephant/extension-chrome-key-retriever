/** Turns what the user typed into a domain the way browsers write it. Returns nothing if it isn't a domain. */
function parseCookieDomain(text: string): string | undefined {
  const withoutSchemeAndDot = text
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/^\./, "");
  try {
    const { hostname } = new URL(`http://${withoutSchemeAndDot}`);
    // Some browsers accept spaces and other characters that a domain can't have.
    return hostname.split(".").every((label) => /^[\w-]+$/.test(label)) ? hostname : undefined;
  } catch {
    return undefined;
  }
}

export { parseCookieDomain };
