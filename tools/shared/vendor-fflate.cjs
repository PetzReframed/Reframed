const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "../..");
const source = path.join(root, "node_modules", "fflate");
const metadata = JSON.parse(fs.readFileSync(path.join(source, "package.json"), "utf8"));
const version = require("../../package.json").devDependencies.fflate;
if (metadata.version !== version || metadata.license !== "MIT") {
  throw new Error(`Expected the pinned MIT-licensed fflate ${version} package.`);
}
const destination = path.join(root, "web", "vendor");
fs.mkdirSync(destination, { recursive: true });
fs.copyFileSync(path.join(source, "esm", "browser.js"), path.join(destination, "fflate.js"));
fs.copyFileSync(path.join(source, "LICENSE"), path.join(destination, "fflate.LICENSE"));
console.log(`Vendored fflate ${version} browser ESM and its MIT license.`);
