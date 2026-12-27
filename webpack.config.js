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
  // Only the solid and regular icons are used.
  { from: "css/{fontawesome,solid,regular}.min.css", context: fontAwesome, to: "assets/font-awesome/" },
  { from: "webfonts/fa-{solid-900,regular-400}.woff2", context: fontAwesome, to: "assets/font-awesome/" },
].map((files) => ({ ...files, info: { minimized: true } }));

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
          { from: "manifest.json", transform: target === "firefox" ? addFirefoxSettings : undefined },
          { from: "src/*.{html,css}", to: "[name][ext]" },
          { from: "images", to: "images" },
          // Replaces some of the images, to tell the dev build apart.
          ...(isDev ? [{ from: "imagesDev", to: "images", force: true }] : []),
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

module.exports = newConfig;
