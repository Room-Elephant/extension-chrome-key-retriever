# Contributing

You need the Node.js version in `.nvmrc`. Install the dependencies first:

```sh
npm ci --ignore-scripts
```

## Trying your changes

```sh
npm run watchDev
```

This builds the extension into `dist_dev`, and again after each change. In Chrome, open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and choose `dist_dev`. Reload the extension there after a change.

To have something to try it on, start the test page in another terminal:

```sh
npm run testPage
```

Then open http://app.key.localhost:8099/. It has one example of each kind of key, and says what to add and what Key Retriever should show.

## Building a release

```sh
npm run buildChrome
npm run buildFirefox
```

The results are in `dist_chrome` and `dist_firefox`.

To get exactly the same files as a published version, first set `"version"` in `manifest.json` to that version, for example `"1.1.0"`. It is `0.0.0` in the code, because the release workflow takes it from the git tag.

## Code structure

The host is the website in the open tab. `src/host` is about the host, but only `src/host/injected` runs in it. Everything else runs in the extension.

- `src/core`: the rules, and the state and actions of the popup. It doesn't know about the browser or the host, so it can be tested without them.
- `src/ui`: draws the state and passes on what the user does.
- `src/entryStore.ts`: keeps the user's entries, in the extension's own storage.
- `src/host`: reads and writes the host's cookies, local storage and session storage.
- `src/host/injected`: the functions that `src/host/webStorage.ts` sends to the host.
- `src/popup.ts`: connects all of them for the popup.
- `src/import.ts`: the same for the page to import entries, which opens in a tab.

`npm run lint` fails when a folder uses something it shouldn't.

## Checks

```sh
npm run prettier
npm run lint
npm run typecheck
npm run buildFirefox && npm run lintFirefox
```

`lintFirefox` runs the same checks as the Firefox add-ons site on `dist_firefox`. Only errors make it fail. The two warnings about `innerHTML` come from Bootstrap.

## Browser tests

Most tests install the Chrome build in Chromium and use the popup on a test page. Chromium only needs to be installed once.

```sh
npx playwright install chromium
npm run test:e2e
```

A few tests in `test/e2e/firefox` do the main actions in Firefox, to find what only goes wrong there. Playwright can't open the popup in Firefox, so they use Selenium to control it. Selenium uses the Firefox that you have, or downloads one.

```sh
npm run test:firefox
```

## Releasing

Try the extension on the test page first. Then push a tag with the new version, and GitHub builds the extension and publishes the release with the Chrome and Firefox ZIPs:

```sh
git tag v1.2.3
git push origin v1.2.3
```

The version comes from the tag, so nothing needs to change in the code. A tag like `v1.2.3-beta` publishes a pre-release. Upload the ZIPs to the stores by hand.

Mozilla also asks for the source code. Upload the "Source code (zip)" of the release, and point the reviewer to "Building a release" in this file.
