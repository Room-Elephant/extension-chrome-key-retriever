async function getCookies(tab: chrome.tabs.Tab, keys: string[]): Promise<Map<string, string>> {
  const values = new Map<string, string>();
  for (const { name, value } of await findCookies(tab)) {
    if (keys.includes(name) && !values.has(name)) values.set(name, value);
  }
  return values;
}

async function setCookie(tab: chrome.tabs.Tab, key: string, value: string): Promise<boolean> {
  const existingCookie = (await findCookies(tab)).find(({ name }) => name === key);
  const details = existingCookie
    ? cookieToDetails(existingCookie)
    : { name: key, domain: tabToStringDomain(tab), path: "/" };

  const cookie = await chrome.cookies.set({ ...details, url: tabToStringUrl(tab), value });
  return !!cookie;
}

/** The cookies the page can use. Cookies can share a name, the one with the most specific path comes first. */
async function findCookies(tab: chrome.tabs.Tab) {
  const cookies = await chrome.cookies.getAll({ url: tabToStringUrl(tab) });
  return cookies.sort((a, b) => b.path.length - a.path.length);
}

function cookieToDetails({ hostOnly, session: _session, domain, ...details }: chrome.cookies.Cookie) {
  // A host-only cookie must be set without a domain, otherwise the browser creates a second cookie.
  return { ...details, domain: hostOnly ? undefined : domain };
}

function tabToStringUrl(tab: chrome.tabs.Tab) {
  // Cookies can be limited to a path, so keep it.
  const url = new URL(tab.url ?? "");
  return `${url.protocol}//${url.hostname}${url.pathname}`;
}

function tabToStringDomain(tab: chrome.tabs.Tab) {
  const url = new URL(tab.url ?? "");
  return `.${url.hostname}`;
}

export { getCookies, setCookie };
