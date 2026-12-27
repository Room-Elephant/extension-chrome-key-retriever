
<div align="center">
	<img src="https://repository-images.githubusercontent.com/658112380/1ca66916-3b00-43e2-84fd-9e1379a3d7bb"  width="200"  />
	<h1>Key Retriever</h1>
	<p>🔮 Choose what to watch of your session, local or cookie storage keys/sub keys.</p>
</div>
<br/>

# ⚡️ Get it now on: 
<a href="https://chromewebstore.google.com/detail/key-retriever/fohkmpiceldnikhpoohmddgbodbnhmfl"  target="_blank">
  <img  src="https://developer.chrome.com/static/docs/webstore/branding/image/206x58-chrome-web-bcb82d15b2486.png"  width="200"  />
</a>
<a href="https://addons.mozilla.org/en-US/firefox/addon/key-retriever/"  target="_blank">
  <img  src="https://blog.mozilla.org/addons/files/2015/11/get-the-addon.png"  height="56"  />
</a>


<br/>

# 🐶 Description
Tired of scavenging daily your dev console for your most used keys? Look no further! With Key Retriever extension, you're just one click away from accessing your most important session, local, or cookie storage keys.

Say goodbye to console struggles! Choose and add your keys to Key Retriever, and watch the magic unfold. Easily view, copy, or modify their values, all without sifting through the dev console chaos.

Oh, and there's more! No more JSON digging for a single key - Key Retriever lets you map those sub keys directly. And for those pesky unreadable names, don't fret! Give them aliases for a clear understanding of what each key represents.

![Key Retriever preview](./docs/KeyRetriever-preview.png)

🎨 You can check other promotional material [here](docs/)

<br/>

# 🗃️ Supported storage types

&nbsp;&nbsp;&nbsp;&nbsp; 🗂️ Session storage

&nbsp;&nbsp;&nbsp;&nbsp; 📦 Local storage

&nbsp;&nbsp;&nbsp;&nbsp; 🍪 Cookies - including http only cookies

<br/>

# 🚀 Features

&nbsp;&nbsp;&nbsp;&nbsp; 😎 **List**: Watch your chosen keys of session/local/cookie storage

&nbsp;&nbsp;&nbsp;&nbsp; 🪄 **JSON**: You can even select a sub key inside a JSON value

&nbsp;&nbsp;&nbsp;&nbsp; 🌐 **Domain**: Choose which domain's cookie to use when several share a name

&nbsp;&nbsp;&nbsp;&nbsp; 💅 **Alias**: Give relevant names to your chosen keys.

&nbsp;&nbsp;&nbsp;&nbsp; 🛠️ **Edit**: Change a key after adding it.

&nbsp;&nbsp;&nbsp;&nbsp; 📤 **Export and import**: Save your keys to a file, to use them in another browser or share them. The values aren't included.

&nbsp;&nbsp;&nbsp;&nbsp; ✅ **Copy**: Save the key value directly to your clipboard.

&nbsp;&nbsp;&nbsp;&nbsp; 👀 **View**: Quickly check your key value.

&nbsp;&nbsp;&nbsp;&nbsp; ✏️ **Modify**: Set or update the original value.

<br/>

# ⚙️ Enhancements and issues

For any enhancement or issue you can open a new ticket [here](https://github.com/Room-Elephant/extension-chrome-key-retriever/issues/new).

<br/>

# 🥷 Contributors

 <div> 
  <a href="https://github.com/JPedroBorges" data-hovercard-type="user" data-hovercard-url="/users/JPedroBorges/hovercard" data-octo-click="hovercard-link-click" data-octo-dimensions="link_type:self">
    <img src="https://avatars.githubusercontent.com/u/12955328?s=64&amp;v=4" alt="@JPedroBorges" size="32" height="32" width="32" style=" border-radius: 50%;">
  </a>
  <a href="https://github.com/Marianarodrigues7" data-hovercard-type="user" data-hovercard-url="/users/Marianarodrigues7/hovercard" data-octo-click="hovercard-link-click" data-octo-dimensions="link_type:self">
    <img src="https://avatars.githubusercontent.com/u/29409357?s=64&amp;v=4" alt="@Marianarodrigues7" size="32" height="32" width="32" style=" border-radius: 50%;">
  </a>
  <a href="https://github.com/rubenfranca" data-hovercard-type="user" data-hovercard-url="/users/rubenfranca/hovercard" data-octo-click="hovercard-link-click" data-octo-dimensions="link_type:self">
    <img src="https://avatars.githubusercontent.com/u/22746695?s=64&amp;v=4" alt="@rubenfranca" size="32" height="32" width="32" style=" border-radius: 50%;">
  </a>
</div>
<br/>

# 🙇 Thanks to

Extension icon by Chanut-is-Industries and you can find it at <a  href="https://www.flaticon.com/free-icons/golden-retriever"  title="golden retriever icons">Golden retriever icons</a> on Flaticon

Empty page image by brgfx and you can find it at <a  href="https://www.freepik.com/free-vector/dog-digging-dirt-white-background_18973243.htm#query=golden%20retriever%20bone&position=26&from_view=search&track=ais">Image by brgfx</a> on Freepik

<br/>

# 🏗️ Code structure

The host is the website in the open tab. `src/host` is about the host, but only `src/host/injected` runs in it. Everything else runs in the extension.

- `src/core`: the rules, and the state and actions of the popup. It doesn't know about the browser or the host, so it can be tested without them.
- `src/ui`: draws the state and passes on what the user does.
- `src/savedKeys.ts`: keeps the user's list of keys, in the extension's own storage.
- `src/host`: reads and writes the host's cookies, local storage and session storage.
- `src/host/injected`: the functions that `src/host/webStorage.ts` sends to the host.
- `src/popup.ts`: connects all of them for the popup.
- `src/import.ts`: the same for the page to import keys, which opens in a tab.

`npm run lint` fails when a folder uses something it shouldn't.

<br/>

# 🧪 Browser tests

The tests install the Chrome build in Chromium and use the popup on a test page. Chromium only needs to be installed once.

```sh
npm ci
npx playwright install chromium
npm run test:e2e
```

<br/>

# 🔬 Test page

A website with one example of each kind of key, to try the extension by hand, for example before a release. It says what to add and what Key Retriever should show.

```sh
npm run testPage
```

Then open http://app.key.localhost:8099/.

<br/>

# 📦 Releasing

Push a tag with the new version, and GitHub builds the extension and publishes the release with the Chrome and Firefox ZIPs:

```sh
git tag v1.2.3
git push origin v1.2.3
```

The version comes from the tag, so nothing needs to change in the code. A tag like `v1.2.3-beta` publishes a pre-release. Upload the ZIPs to the stores by hand.
