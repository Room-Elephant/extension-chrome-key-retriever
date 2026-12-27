const path = require("node:path");
const CopyPlugin = require("copy-webpack-plugin");
const CssMinimizerPlugin = require("css-minimizer-webpack-plugin");
const HtmlMinimizerPlugin = require("html-minimizer-webpack-plugin");
const TerserPlugin = require("terser-webpack-plugin");

const packageFolder = (name) => path.dirname(require.resolve(`${name}/package.json`));
const bootstrap = packageFolder("bootstrap");
const fontAwesome = packageFolder("@fortawesome/fontawesome-free");

// Copied as they are, so the stores can compare them with the originals.
const packageFiles = [
  { from: "css/bootstrap.min.css", context: `${bootstrap}/dist`, to: "assets/bootstrap/[name][ext]" },
  { from: "js/bootstrap.bundle.min.js", context: `${bootstrap}/dist`, to: "assets/bootstrap/[name][ext]" },
  // Only the solid icons are used.
  { from: "css/{fontawesome,solid}.min.css", context: fontAwesome, to: "assets/font-awesome/" },
  { from: "webfonts/fa-solid-900.woff2", context: fontAwesome, to: "assets/font-awesome/webfonts/" },
].map((files) => ({ ...files, info: { minimized: true } }));

const manifestChanges = { firefox: addFirefoxSettings, dev: markAsDev };

/** Builds the extension into `dist_<target>`. The target is "chrome", "firefox" or "dev", which is for Chrome too. */
function newConfig({ target }) {
  const isDev = target === "dev";

  return {
    mode: isDev ? "development" : "production",
    devtool: isDev && "inline-source-map",
    entry: { popup: "./src/popup.ts", import: "./src/import.ts" },
    output: {
      path: path.join(__dirname, `dist_${target}`),
      filename: "[name].js",
      clean: true,
    },
    resolve: { extensions: [".ts", ".js"] },
    module: {
      rules: [{ test: /\.ts$/, use: "ts-loader", exclude: /node_modules/ }],
    },
    plugins: [
      new CopyPlugin({
        patterns: [
          { from: "manifest.json", transform: manifestChanges[target] },
          { from: "src/*.{html,css}", to: "[name][ext]" },
          { from: "images", to: "images" },
          ...(isDev ? [{ from: "imagesDev", to: "images" }] : []),
          ...packageFiles,
        ],
      }),
    ],
    optimization: {
      minimizer: [new TerserPlugin(), new CssMinimizerPlugin(), new HtmlMinimizerPlugin()],
    },
  };
}

function addFirefoxSettings(content) {
  const manifest = JSON.parse(content.toString());
  manifest.browser_specific_settings = {
    gecko: {
      id: "key-retriever@room-elephant.com",
      // Tells Firefox that the extension doesn't collect data.
      data_collection_permissions: { required: ["none"] },
    },
  };
  return JSON.stringify(manifest, null, 2);
}

/** Tells the dev build apart from the released extension, when both are installed. */
function markAsDev(content) {
  const manifest = JSON.parse(content.toString());
  const icon = { 128: "images/iconDev.png" };
  manifest.name += " (dev)";
  manifest.action.default_title = manifest.name;
  manifest.action.default_icon = icon;
  manifest.icons = icon;
  return JSON.stringify(manifest, null, 2);
}

module.exports = newConfig;
