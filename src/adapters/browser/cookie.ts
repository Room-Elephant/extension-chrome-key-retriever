import { PageKey } from "../../domain/types";

async function getCookies(tab: chrome.tabs.Tab, keys: PageKey[]): Promise<(string | undefined)[]> {
  const cookies = await getPageCookies(tab);
  return keys.map((key) => findCookie(cookies, key)?.value);
}

async function setCookie(tab: chrome.tabs.Tab, key: PageKey, value: string): Promise<boolean> {
  const existingCookie = findCookie(await getPageCookies(tab), key);
  const details = existingCookie
    ? cookieToDetails(existingCookie)
    : { name: key.key, domain: `.${key.domain ?? tabToUrl(tab).hostname}`, path: "/" };

  const cookie = await chrome.cookies.set({ ...details, url: tabToStringUrl(tab), value });
  return !!cookie;
}

/** The cookies the page can use. Cookies can share a name, the one with the most specific path comes first. */
async function getPageCookies(tab: chrome.tabs.Tab) {
  const cookies = await chrome.cookies.getAll({ url: tabToStringUrl(tab) });
  return cookies.sort((a, b) => b.path.length - a.path.length);
}

function findCookie(cookies: chrome.cookies.Cookie[], { key, domain }: PageKey) {
  // Cookies shared with subdomains have a dot before the domain.
  return cookies.find((cookie) => cookie.name === key && (!domain || cookie.domain.replace(/^\./, "") === domain));
}

function cookieToDetails({ hostOnly, session: _session, domain, ...details }: chrome.cookies.Cookie) {
  // A host-only cookie must be set without a domain, otherwise the browser creates a second cookie.
  return { ...details, domain: hostOnly ? undefined : domain };
}

function tabToStringUrl(tab: chrome.tabs.Tab) {
  // Cookies can be limited to a path, so keep it.
  const url = tabToUrl(tab);
  return `${url.protocol}//${url.hostname}${url.pathname}`;
}

function tabToUrl(tab: chrome.tabs.Tab) {
  return new URL(tab.url ?? "");
}

export { getCookies, setCookie };
