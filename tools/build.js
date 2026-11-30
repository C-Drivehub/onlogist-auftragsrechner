// Builds dist/: copies src/, inlines CSS with embedded Manrope font, stamps the service worker version.
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const SRC = path.join(ROOT, "src");
const DIST = path.join(ROOT, "dist");
const FONT_DIR = path.join(ROOT, "node_modules/@fontsource-variable/manrope/files");
const FONT_FILES = { __FONT_LATIN__: "manrope-latin-wght-normal.woff2", __FONT_LATIN_EXT__: "manrope-latin-ext-wght-normal.woff2" };
const SKIP = new Set(["app.css.tpl"]);

fs.rmSync(DIST, { recursive: true, force: true });
fs.cpSync(SRC, DIST, { recursive: true, filter: source => !SKIP.has(path.basename(source)) });

let css = fs.readFileSync(path.join(SRC, "app.css.tpl"), "utf8");
for (const [placeholder, file] of Object.entries(FONT_FILES)) {
  css = css.replace(placeholder, fs.readFileSync(path.join(FONT_DIR, file)).toString("base64"));
}
const indexPath = path.join(DIST, "index.html");
fs.writeFileSync(indexPath, fs.readFileSync(indexPath, "utf8").replace("/* __CSS__ */", css));

const swPath = path.join(DIST, "sw.js");
const version = new Date().toISOString().replace(/[-:.TZ]/g, "").slice(0, 14);
fs.writeFileSync(swPath, fs.readFileSync(swPath, "utf8").replace("__BUILD_VERSION__", version));
// Leaflet is shipped with the app (no CDN).
const VENDOR_FILES = { "leaflet.js": "node_modules/leaflet/dist/leaflet.js", "leaflet.css": "node_modules/leaflet/dist/leaflet.css" };
fs.mkdirSync(path.join(DIST, "vendor"), { recursive: true });
for (const [target, source] of Object.entries(VENDOR_FILES)) fs.copyFileSync(path.join(ROOT, source), path.join(DIST, "vendor", target));
fs.writeFileSync(path.join(DIST, ".nojekyll"), "");
console.log(`dist built, version ${version}`);
