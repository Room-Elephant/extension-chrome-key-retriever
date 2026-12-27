async function getCookies(tab: chrome.tabs.Tab, keys: string[]): Promise<Map<string, string>> {
  const cookies = await chrome.cookies.getAll({ url: tabToStringUrl(tab) });

  const values = new Map<string, string>();
  for (const { name, value } of cookies) {
    // Cookies can share a name. The browser lists the most specific one first.
    if (keys.includes(name) && !values.has(name)) values.set(name, value);
  }
  return values;
}

async function setCookie(tab: chrome.tabs.Tab, key: string, value: string): Promise<boolean> {
  const url = tabToStringUrl(tab);
  const existingCookie = await chrome.cookies.get({ name: key, url });
  const details = existingCookie ? cookieToDetails(existingCookie) : { name: key, domain: tabToStringDomain(tab) };

  const cookie = await chrome.cookies.set({ ...details, url, value });
  return !!cookie;
}

function cookieToDetails({ hostOnly, session: _session, domain, ...details }: chrome.cookies.Cookie) {
  // A host-only cookie must be set without a domain, otherwise the browser creates a second cookie.
  return { ...details, domain: hostOnly ? undefined : domain };
}

function tabToStringUrl(tab: chrome.tabs.Tab) {
  const url = new URL(tab.url ?? "");
  return `${url.protocol}//${url.hostname}`;
}

function tabToStringDomain(tab: chrome.tabs.Tab) {
  const url = new URL(tab.url ?? "");
  return `.${url.hostname}`;
}

export { getCookies, setCookie };
