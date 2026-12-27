import { expect, test as base, type BrowserContext, type Locator, type Page } from "@playwright/test";
import path from "node:path";

export const SITE_URL = "http://app.example.test/";

const EXTENSION_PATH = path.resolve("dist_chrome");

type StorageName = "Session storage" | "Local storage" | "Cookies";

interface NewKey {
  storage: StorageName;
  key: string;
  subKey?: string;
  domain?: string;
  alias: string;
}

export class Popup {
  constructor(
    readonly page: Page,
    private readonly url: string,
  ) {}

  /** Opens the popup in a tab while `target` is the active tab, as it is when the toolbar button is clicked. */
  async openOn(target: Page) {
    if (this.page.url() !== this.url) await this.page.goto(this.url);
    await target.bringToFront();
    await expect.poll(() => this.activeTabUrl()).toBe(target.url());

    await this.page.reload();
    // The popup asks for the active tab when it loads. Wait for that before taking the focus back.
    await this.activeTabUrl();
    await this.page.bringToFront();
  }

  row(alias: string): Locator {
    return this.page.locator("#keyList > li").filter({ hasText: alias });
  }

  value(alias: string): Locator {
    return this.row(alias).locator("textarea");
  }

  async addKey({ storage, key, subKey, domain, alias }: NewKey) {
    await this.page.getByRole("button", { name: "Add key" }).click();
    await this.page.locator("#keyForm label", { hasText: storage }).click();
    await this.page.locator("#key").fill(key);
    if (subKey) await this.page.locator("#subKey").fill(subKey);
    if (domain) await this.page.locator("#domain").fill(domain);
    await this.page.locator("#alias").fill(alias);
    await this.page.getByRole("button", { name: "Save" }).click();
    await expect(this.row(alias)).toBeVisible();
  }

  async chooseAction(alias: string, action: "Set value" | "Edit key" | "Delete key") {
    await this.row(alias).locator(".dropdown > button").click();
    await this.row(alias).getByRole("button", { name: action }).click();
  }

  async toggleValue(alias: string, action: "View value" | "Hide value") {
    await this.row(alias).getByRole("button", { name: action }).click();
  }

  async setValue(alias: string, value: string) {
    await this.chooseAction(alias, "Set value");
    await this.value(alias).fill(value);
    await this.row(alias).getByRole("button", { name: "Apply" }).click();
  }

  private activeTabUrl() {
    return this.page.evaluate(async () => (await chrome.tabs.query({ active: true, currentWindow: true }))[0].url);
  }
}

async function getExtensionId(context: BrowserContext): Promise<string> {
  const page = await context.newPage();
  await page.goto("chrome://extensions");
  const id = await page.evaluate(async () => {
    // @ts-expect-error developerPrivate only exists on chrome://extensions
    const extensions: { id: string; name: string }[] = await chrome.developerPrivate.getExtensionsInfo();
    return extensions.find(({ name }) => name === "Key Retriever")?.id;
  });
  await page.close();
  if (!id) throw new Error(`Extension not loaded from ${EXTENSION_PATH}. Run "npm run buildChrome" first.`);
  return id;
}

export const test = base.extend<{ context: BrowserContext; site: Page; popup: Popup }>({
  // Extensions only load in a persistent context. An empty path gives each test its own new profile.
  context: async ({ playwright }, use) => {
    const context = await playwright.chromium.launchPersistentContext("", {
      channel: "chromium",
      args: [`--disable-extensions-except=${EXTENSION_PATH}`, `--load-extension=${EXTENSION_PATH}`],
    });
    await context.route(`${SITE_URL}**`, (route) =>
      route.fulfill({ contentType: "text/html", body: "<title>Test site</title>" }),
    );
    await use(context);
    await context.close();
  },

  site: async ({ context }, use) => {
    const site = await context.newPage();
    await site.goto(SITE_URL);
    await use(site);
  },

  popup: async ({ context }, use) => {
    const id = await getExtensionId(context);
    const page = await context.newPage();
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await use(new Popup(page, `chrome-extension://${id}/popup.html`));

    expect(errors, "uncaught errors in the popup").toEqual([]);
  },
});

export { expect };
