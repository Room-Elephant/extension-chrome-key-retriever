# Key Retriever

A Manifest V3 browser extension for Chrome and Firefox. Its popup shows and changes chosen values of the open website's session storage, local storage and cookies.

`CONTRIBUTING.md` has the setup, the folders, the test page and the releases. This file only adds to it.

## Commands

```sh
npm run prettier && npm run lint && npm run typecheck
npm run buildFirefox && npm run lintFirefox   # Mozilla's linter
npm run test:e2e                              # builds dist_chrome, then runs the Chromium tests
npm run test:firefox                          # builds dist_firefox, then runs the Firefox tests

# A single test or file
npm run test:e2e -- -g "reads, views and copies values"
npm run test:e2e -- cookies.spec
npm run test:firefox -- -g "sets a cookie"
```

The tests use the built extension, so running `playwright test` directly tests the last build. Run the two browsers one after the other, because too many Firefox windows at once make its tests unreliable.

## Architecture

Everything goes in one direction: a click calls an action of `src/core/popup.ts`, which makes a new `PopupState` and calls `render(state)`. The views in `src/ui` draw that state and never change it themselves.

- `render` always draws the whole state, on every change. This is on purpose: it's simple, and fast enough for hundreds of entries. `popupView.ts` updates the existing elements of an entry instead of creating new ones, because fields would lose the focus and the cursor.
- `suggestionInput.ts` is the exception to views only drawing the state: it keeps whether its list is open and which suggestion is highlighted, because nothing else needs to know.
- After an `await` in `popup.ts`, read `state` again. The form can have changed, been closed or been replaced by another one.
- `src/core` gets what it needs through the interfaces in `core/types.ts` (`EntryStore`, `HostStorage`). `src/popup.ts` and `src/import.ts` connect them to the real ones. This is why `popup.spec.ts` can test it with fakes, without a browser page.
- The `layer(...)` rules in `eslint.config.mjs` enforce which folder can import or use what. If one fails, move the code instead of turning the rule off.
- The functions in `src/host/injected` are copied into the website one by one. They can only use their arguments and what the website has.

## Things to know

- The user's entries are in `chrome.storage.local` under `storeItems`. Never rename it or its fields, or users lose their entries. The test "still works with entries saved by version 1.0.1" guards this.
- An "entry" is what the user saves in Key Retriever, and a "key" or "sub-key" is the name of the item on the website.
- Firefox and Chrome can behave differently. Check a claim about browsers in both before relying on it or writing it in a comment.
- The tests open the popup in a tab, not from the toolbar. What depends on the real popup has to be checked by hand: for example, Escape always closes it in Firefox, but in Chrome the page can prevent that.
- In layout tests, make the window 400 pixels wide before measuring. It's much wider by default, and then the storage buttons don't wrap like they do in the popup.

## Conventions

- Write no comment by default. Add one only for a reason the code can't show, such as a browser's behaviour. If a comment would explain or excuse confusing code, fix the code instead. Use `/** */` for a whole declaration, without tags, and `//` for a step inside a function.
- When a change adds or changes something users can see, update the test page in `test/page` too: a key in `CASES` if it needs new data, or a step in `STEPS`. It's for what is worth trying by hand, not a copy of the automated tests.
- `README.md` is for users of the extension. Technical content goes in `CONTRIBUTING.md`.
- Every pull request gets a label (`enhancement`, `bug`, `infra`, `documentation`, `refactor`, and also `dependencies` for updates) and links its related issues, with `Closes #N` only when it resolves them completely. Pull requests are squash-merged.
- SonarCloud's check can pass with open issues. Fix those too before calling a pull request ready:

  ```sh
  curl -s "https://sonarcloud.io/api/issues/search?componentKeys=room-elephant_extension-chrome-key-retriever&pullRequest=<number>&resolved=false"
  ```
