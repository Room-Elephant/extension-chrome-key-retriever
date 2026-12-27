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
// In the extension these are the popup's own, not the website's.
const popupGlobals = ["document", "window", "localStorage", "sessionStorage"];

/** Limits what some files of `src` can use. */
function layer(files, { globals, imports }) {
  return {
    files: [`src/${files}`],
    rules: {
      "no-restricted-globals": ["error", ...globals],
      "no-restricted-properties": ["error", ...globals.map((property) => ({ object: "globalThis", property }))],
      "no-restricted-imports": ["error", { patterns: imports }],
    },
  };
}

export default defineConfig([
  globalIgnores(["dist_*/", "playwright-report/", "test-results/"]),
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
  layer("core/**/*.ts", {
    globals: [...extensionGlobals, ...pageGlobals],
    imports: ["**/host/**", "**/savedKeys", "**/ui/**"],
  }),
  layer("ui/**/*.ts", { globals: extensionGlobals, imports: ["**/host/**", "**/savedKeys"] }),
  layer("savedKeys.ts", { globals: popupGlobals, imports: ["**/host/**", "**/ui/**"] }),
  layer("host/*.ts", { globals: popupGlobals, imports: ["**/injected/**", "**/savedKeys", "**/ui/**"] }),
  // The only file that sends the injected code to the website.
  layer("host/webStorage.ts", { globals: popupGlobals, imports: ["**/savedKeys", "**/ui/**"] }),
  layer("{popup,import}.ts", { globals: extensionGlobals, imports: ["**/injected/**"] }),
  layer("host/injected/**/*.ts", { globals: extensionGlobals, imports: [] }),
  {
    // Chrome copies each function to the website on its own, without the rest of the file.
    files: ["src/host/injected/**/*.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "ImportDeclaration[importKind!='type']",
          message: "Injected functions can't use imports, only `import type`.",
        },
        {
          selector:
            ":matches(Program, Program > ExportNamedDeclaration) > :matches(VariableDeclaration, ClassDeclaration, TSEnumDeclaration)",
          message: "Injected functions can't use anything declared outside of them.",
        },
      ],
    },
  },
]);
