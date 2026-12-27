import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";
import tseslint from "typescript-eslint";

const extensionGlobals = ["chrome", "browser"];
// Everything that only exists in a page, like `document`, and what Node.js has too but `core` still shouldn't use.
const pageGlobals = [
  ...Object.keys(globals.browser).filter((name) => !(name in globals["shared-node-browser"])),
  "localStorage",
  "sessionStorage",
  "navigator",
  "fetch",
];

/** Limits what the files in a folder of `src` can use. */
function layer(folder, { globals, folders }) {
  return {
    files: [`src/${folder}/**/*.ts`],
    rules: {
      "no-restricted-globals": ["error", ...globals],
      "no-restricted-properties": ["error", ...globals.map((property) => ({ object: "globalThis", property }))],
      "no-restricted-imports": ["error", { patterns: folders.map((name) => `**/${name}/**`) }],
    },
  };
}

export default defineConfig([
  globalIgnores(["src/assets/", "dist_*/", "playwright-report/", "test-results/"]),
  js.configs.recommended,
  tseslint.configs.recommended,
  prettier,
  {
    files: ["webpack.*.js"],
    languageOptions: { sourceType: "commonjs", globals: globals.node },
    rules: { "@typescript-eslint/no-require-imports": "off" },
  },
  {
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" },
      ],
    },
  },
  layer("core", { globals: [...extensionGlobals, ...pageGlobals], folders: ["browser", "ui"] }),
  layer("ui", { globals: extensionGlobals, folders: ["browser"] }),
  layer("browser", { globals: ["document"], folders: ["ui"] }),
]);
