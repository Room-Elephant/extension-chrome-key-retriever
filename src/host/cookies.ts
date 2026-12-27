import { HostKey } from "../core/types";

async function getKeys(tab: chrome.tabs.Tab): Promise<HostKey[]> {
  const hostCookies = await getHostCookies(tab);
  return hostCookies.map((cookie) => ({ key: cookie.name, domain: getDomain(cookie) }));
}

async function getValues(tab: chrome.tabs.Tab, keys: HostKey[]): Promise<(string | undefined)[]> {
  const hostCookies = await getHostCookies(tab);
  return keys.map((key) => findCookie(hostCookies, key)?.value);
}

async function setValue(tab: chrome.tabs.Tab, key: HostKey, value: string): Promise<void> {
  const existingCookie = findCookie(await getHostCookies(tab), key);
  const details = existingCookie
    ? cookieToDetails(existingCookie)
    : { name: key.key, domain: `.${key.domain ?? tabToUrl(tab).hostname}`, path: "/" };

  const cookie = await chrome.cookies.set({ ...details, url: tabToStringUrl(tab), value });
  if (!cookie) throw new Error("The browser didn't accept the cookie");
}

/** The cookies the host can use, except partitioned ones. Those with the longest path come first. */
async function getHostCookies(tab: chrome.tabs.Tab) {
  const cookies = await chrome.cookies.getAll({ url: tabToStringUrl(tab) });
  return cookies.sort((a, b) => b.path.length - a.path.length); // Firefox only does this since version 133.
}

function findCookie(cookies: chrome.cookies.Cookie[], { key, domain }: HostKey) {
  return cookies.find((cookie) => cookie.name === key && (!domain || getDomain(cookie) === domain));
}

function getDomain({ domain }: chrome.cookies.Cookie) {
  return domain.replace(/^\./, ""); // Cookies shared with subdomains have a dot before the domain.
}

function cookieToDetails({ hostOnly, session: _session, domain, ...details }: chrome.cookies.Cookie) {
  // A host-only cookie must be set without a domain, otherwise the browser creates a second cookie.
  return { ...details, domain: hostOnly ? undefined : domain };
}

/** Keeps the path, because cookies can be limited to one. */
function tabToStringUrl(tab: chrome.tabs.Tab) {
  const url = tabToUrl(tab);
  return `${url.protocol}//${url.hostname}${url.pathname}`;
}

function tabToUrl(tab: chrome.tabs.Tab) {
  return new URL(tab.url ?? "");
}

const cookies = { getKeys, getValues, setValue };

export default cookies;
