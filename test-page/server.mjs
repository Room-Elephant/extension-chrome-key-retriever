// A website to try Key Retriever on by hand: `node test-page/server.mjs`
import console from "node:console";
import { readFile } from "node:fs/promises";
import http from "node:http";
import process from "node:process";
import { URL } from "node:url";

// Browsers send *.localhost to this computer. The extra level allows cookies shared with a parent domain.
const PARENT = "key.localhost";
const HOST = `app.${PARENT}`;
const PORT = Number(process.env.PORT ?? 8099);

const COOKIES = [
  "cookie-text=cookie value; Path=/",
  "cookie-httponly=hidden from the page; Path=/; HttpOnly",
  'cookie-json={"token":"abc","name":"keep"}; Path=/',
  `cookie-domain=from the parent; Path=/; Domain=${PARENT}`,
  `cookie-domain=from the app; Path=/; Domain=${HOST}`,
  "cookie-path=whole site; Path=/",
  "cookie-path=only shop; Path=/shop",
];
const COOKIE_NAMES = [...new Set(COOKIES.map((cookie) => cookie.split("=")[0])), "cookie-missing", "cookie-other"];

function resetCookies() {
  const remove = COOKIE_NAMES.flatMap((name) =>
    ["", `; Domain=${HOST}`, `; Domain=${PARENT}`].flatMap((domain) =>
      ["/", "/shop"].map((path) => `${name}=; Path=${path}${domain}; Max-Age=0`),
    ),
  );
  return [...remove, ...COOKIES.map((cookie) => `${cookie}; Max-Age=86400`)];
}

const server = http.createServer(async (request, response) => {
  const path = request.url.split("?")[0];
  if (path.endsWith("/reset") && request.method === "POST") {
    response.writeHead(204, { "set-cookie": resetCookies() }).end();
  } else if (path.endsWith("/cookies")) {
    // The page can't see HttpOnly cookies, so the server tells what it got.
    response.writeHead(200, { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" });
    response.end(request.headers.cookie ?? "");
  } else if (path === "/blocked") {
    // A sandboxed page has no access to its own storage.
    response.writeHead(200, {
      "content-type": "text/html; charset=utf-8",
      "content-security-policy": "sandbox allow-scripts allow-top-navigation",
    });
    response.end(
      '<title>Blocked storage</title><body style="font: 1rem system-ui; margin: 3rem"><h1>This page can\'t use its storage</h1><p>Key Retriever should say that some values can\'t be read, and setting a local or session value should show an error.</p><p><a href="/">Back to the test page</a></p>',
    );
  } else if (path === "/" || path === "/shop") {
    response.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
    response.end(await readFile(new URL("index.html", import.meta.url)));
  } else {
    response.writeHead(404).end();
  }
});

server.listen(PORT, "127.0.0.1", () => console.log(`Test page: http://${HOST}:${PORT}/`));
