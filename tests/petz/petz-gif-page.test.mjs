import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const read = name => fs.readFileSync(new URL("../../web/" + name, import.meta.url), "utf8");
const html = read("petz/gif/index.html");
const css = read("petz/gif/style.css");

const tags = source => [...source.matchAll(/<(\w+)([^>]*)>/g)].map(([, tag, attrs]) => ({
  tag,
  attributes: Object.fromEntries([...attrs.matchAll(/([\w:-]+)="([^"]*)"/g)].map(([, k, v]) => [k, v])),
}));

test("Petz GIF Maker page is CSP-clean and loads only local assets", () => {
  assert.match(html, /^<!doctype html>\r?\n<html lang="en">/);
  assert.doesNotMatch(html, /<style|style=|\son\w+=/i);
  const elements = tags(html);
  assert.deepEqual(
    elements.filter(e => e.tag === "script").map(e => e.attributes),
    [{ type: "module", src: "/petz/gif/app.js" }],
  );
  const refs = elements
    .filter(e => e.tag !== "a")
    .flatMap(e => [e.attributes.href, e.attributes.src])
    .filter(Boolean);
  assert.deepEqual(refs, [
    "/petz/gif/icon.png",
    "/shared/xp-window.css",
    "/petz/gif/style.css",
    "/petz/gif/app.js",
    "/petz/gif/icon.png",
  ]);
  assert.doesNotMatch(css, /url\(|@import|https?:/i);
  assert.match(css, /image-rendering:\s*pixelated/);
});

test("Petz GIF Maker exposes pet, hex, animation, camera, appearance, and GIF download controls", () => {
  const ids = new Set(tags(html).map(e => e.attributes.id).filter(Boolean));
  for (const required of [
    "pet", "breed", "palette", "textures", "irises", "transparent", "reset-hex",
    "preset", "clip-search", "standing-only", "clip-list", "in-place",
    "view", "motion", "yaw", "pitch", "roll", "reset-angles", "expression", "blink",
    "background", "bg-color", "scale", "speed-preset", "delay", "shadow",
    "stage", "canvas", "toggle-play", "prev-frame", "next-frame", "download",
  ]) {
    assert.ok(ids.has(required), "Missing control #" + required);
  }
  const scaleValues = tags(html)
    .filter(e => e.tag === "input" && e.attributes.name === "scale")
    .map(e => e.attributes.value);
  assert.deepEqual(scaleValues, ["1", "2", "3", "4"]);
});

test("Petz GIF Maker and Petz Player expand the window box for wide previews without stretching the canvas", () => {
  const gifApp = read("petz/gif/app.js");
  const playerCss = read("petz/player/style.css");
  const playerApp = read("petz/player/generator.js");
  assert.match(css, /main\s*\{\s*max-width:\s*var\(--window-width,\s*840px\);/);
  assert.match(playerCss, /main\s*\{\s*max-width:\s*var\(--window-width,\s*840px\);/);
  assert.match(gifApp, /--window-width/);
  assert.match(playerApp, /--window-width/);
  assert.doesNotMatch(gifApp, /canvas\.style\.height\s*=/);
  assert.match(css, /#canvas\s*\{[^}]*max-width:\s*100%;[^}]*height:\s*auto;/);
});
