import { test as base } from "@playwright/test";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import http from "node:http";
import { type AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { Browser, Builder, By, until, type WebDriver, type WebElement } from "selenium-webdriver";
import { Context, type Driver, Options, ServiceBuilder } from "selenium-webdriver/firefox.js";

// Playwright can't open the pages of an extension in Firefox, so these tests use Selenium to control it.
// Playwright still runs them.

const EXTENSION_PATH = path.resolve("dist_firefox");
/** Firefox normally gives the extension a random one, and the address of the popup has it. */
const EXTENSION_UUID = "11111111-2222-4333-8444-555555555555";
const EXTENSION_URL = `moz-extension://${EXTENSION_UUID}`;
const SITE_HOST = "app.example.test";
const TIMEOUT = 5_000;

// Selenium sends usage statistics otherwise.
process.env.SE_AVOID_STATS ??= "true";

interface NewEntry {
  storage: "sessionStorage" | "localStorage" | "cookies";
  key: string;
  subKey?: string;
  domain?: string;
  alias: string;
}

/** The website that the popup is opened on. */
export class Site {
  constructor(
    private readonly driver: WebDriver,
    readonly tab: string,
    readonly url: string,
  ) {}

  /** Runs the code in the website, and then goes back to the tab that was used before. */
  async run<T>(use: (driver: WebDriver) => Promise<T>): Promise<T> {
    const previousTab = await this.driver.getWindowHandle();
    await this.driver.switchTo().window(this.tab);
    try {
      return await use(this.driver);
    } finally {
      await this.driver.switchTo().window(previousTab);
    }
  }

  async cookies() {
    const cookies = await this.run((driver) => driver.manage().getCookies());
    return cookies.map(({ name, value, domain, httpOnly }) => ({ name, value, domain, httpOnly }));
  }
}

export class Popup {
  constructor(
    private readonly driver: Driver,
    private readonly tab: string,
  ) {}

  /** Opens the popup in a tab while `site` is the active tab, as it is when the toolbar button is clicked. */
  async openOn(site: Site) {
    await this.goTo("popup.html");
    await this.driver.executeAsyncScript(async (url: string, done: () => void) => {
      const tabs = await chrome.tabs.query({});
      await chrome.tabs.update(tabs.find((tab) => tab.url === url)!.id!, { active: true });
      document.body.id = "before-reload";
      done();
      location.reload();
    }, site.url);
    // The popup asks for the active tab when it loads. Wait for that before taking the focus back.
    await this.driver.wait(until.elementLocated(By.css("body:not(#before-reload) #refreshBtn")), TIMEOUT);
    await this.waitUntilLoaded();
    await this.driver.switchTo().window(this.tab);
  }

  async goTo(page: "popup.html" | "import.html") {
    await this.driver.switchTo().window(this.tab);
    const url = `${EXTENSION_URL}/${page}`;
    // Selenium isn't allowed to open the pages of an extension, but Firefox's own code is.
    await this.driver.setContext(Context.CHROME);
    try {
      await this.driver.executeScript(
        `gBrowser.selectedBrowser.fixupAndLoadURIString(arguments[0], {
          triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
        });`,
        url,
      );
    } finally {
      await this.driver.setContext(Context.CONTENT);
    }
    await this.driver.wait(until.urlIs(url), TIMEOUT);
    await this.waitUntilLoaded();
  }

  async addEntry({ storage, key, subKey, domain, alias }: NewEntry) {
    await this.click("#addEntryBtn");
    await this.click(`label[for=${storage}]`);
    await this.fill("#key", key);
    if (subKey) await this.fill("#subKey", subKey);
    if (domain) await this.fill("#domain", domain);
    await this.fill("#alias", alias);
    await this.click("#saveEntryBtn");
    await this.row(alias);
  }

  /** Shows the value of an entry and returns it. */
  async view(alias: string) {
    await this.clickIn(alias, "[id^=viewBtn]");
    return this.value(alias);
  }

  async value(alias: string) {
    const row = await this.row(alias);
    return row.findElement(By.css("textarea")).getAttribute("value");
  }

  async setValue(alias: string, value: string) {
    await this.chooseAction(alias, "setBtn");
    const row = await this.row(alias);
    const textArea = await this.whenVisible(row.findElement(By.css("textarea")));
    await textArea.clear();
    await textArea.sendKeys(value);
    await this.clickIn(alias, ".btn-outline-success");
  }

  async removeEntry(alias: string) {
    await this.chooseAction(alias, "removeBtn");
  }

  async aliases() {
    const names = await this.driver.findElements(By.css("#entryList > li > div:first-child > div:first-child"));
    return Promise.all(names.map((name) => name.getText()));
  }

  async clickIn(alias: string, selector: string) {
    const row = await this.row(alias);
    await (await this.whenVisible(row.findElement(By.css(selector)))).click();
  }

  async click(selector: string) {
    await (await this.find(selector)).click();
  }

  async fill(selector: string, text: string) {
    await (await this.find(selector)).sendKeys(text);
  }

  find(selector: string) {
    return this.whenVisible(this.driver.findElement(By.css(selector)));
  }

  private async waitUntilLoaded() {
    await this.driver.wait(() => this.driver.executeScript(() => document.readyState === "complete"), TIMEOUT);
  }

  private async chooseAction(alias: string, button: "setBtn" | "removeBtn") {
    await this.clickIn(alias, ".dropdown > button");
    await this.clickIn(alias, `[id^=${button}]`);
  }

  private row(alias: string) {
    const xpath = `//ul[@id="entryList"]/li[.//*[text()="${alias}"]]`;
    return this.driver.wait(until.elementLocated(By.xpath(xpath)), TIMEOUT, `There is no entry "${alias}"`);
  }

  private whenVisible(element: WebElement) {
    return this.driver.wait(until.elementIsVisible(element), TIMEOUT);
  }
}

export const test = base.extend<{ downloads: string; siteUrl: string; firefox: Driver; site: Site; popup: Popup }>({
  // eslint-disable-next-line no-empty-pattern
  downloads: async ({}, use) => {
    const folder = await mkdtemp(path.join(os.tmpdir(), "key-retriever-"));
    await use(folder);
    await rm(folder, { recursive: true });
  },

  // eslint-disable-next-line no-empty-pattern
  siteUrl: async ({}, use) => {
    const server = http.createServer((_request, response) => {
      response.setHeader("content-type", "text/html");
      response.end("<title>Test site</title>");
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    await use(`http://${SITE_HOST}:${(server.address() as AddressInfo).port}/`);
    server.closeAllConnections();
    server.close();
  },

  firefox: async ({ downloads }, use) => {
    const manifest = JSON.parse(await readFile(path.join(EXTENSION_PATH, "manifest.json"), "utf8"));
    const { id } = manifest.browser_specific_settings.gecko;
    const options = new Options()
      .addArguments("-headless")
      .setPreference("extensions.webextensions.uuids", JSON.stringify({ [id]: EXTENSION_UUID }))
      .setPreference("network.dns.localDomains", SITE_HOST)
      .setPreference("browser.download.folderList", 2)
      .setPreference("browser.download.dir", downloads);
    const driver = (await new Builder()
      .forBrowser(Browser.FIREFOX)
      .setFirefoxOptions(options)
      .setFirefoxService(new ServiceBuilder().addArguments("--allow-system-access"))
      .build()) as Driver;
    try {
      await driver.installAddon(EXTENSION_PATH, true);
      await use(driver);
    } finally {
      await driver.quit();
    }
  },

  site: async ({ firefox, siteUrl }, use) => {
    await firefox.get(siteUrl);
    await use(new Site(firefox, await firefox.getWindowHandle(), siteUrl));
  },

  // Needs the site first, because the popup gets its own tab.
  popup: async ({ firefox, site }, use) => {
    await firefox.switchTo().newWindow("tab");
    const popup = new Popup(firefox, await firefox.getWindowHandle());
    await popup.openOn(site);
    await use(popup);
  },
});

export { expect } from "@playwright/test";
