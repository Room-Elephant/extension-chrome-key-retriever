const path = require("node:path");

const packageFolder = (name) => path.dirname(require.resolve(`${name}/package.json`));
const bootstrap = packageFolder("bootstrap");
const fontAwesome = packageFolder("@fortawesome/fontawesome-free");

/** The files of npm packages that popup.html and import.html load, for the CopyPlugin. */
module.exports = [
  { from: `${bootstrap}/dist/css/bootstrap.min.css`, to: "assets/bootstrap/" },
  { from: `${bootstrap}/dist/js/bootstrap.bundle.min.js`, to: "assets/bootstrap/" },
  // Only the solid and regular icons are used.
  ...["fontawesome", "solid", "regular"].map((name) => ({
    from: `${fontAwesome}/css/${name}.min.css`,
    to: "assets/font-awesome/css/",
  })),
  ...["fa-solid-900", "fa-regular-400"].map((name) => ({
    from: `${fontAwesome}/webfonts/${name}.woff2`,
    to: "assets/font-awesome/webfonts/",
  })),
];
