import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const read = name => fs.readFileSync(new URL("../../web/" + name, import.meta.url), "utf8");
const html = read("petz/image/index.html");
const css = read("petz/image/style.css");

const tags = source => [...source.matchAll(/<(\w+)([^>]*)>/g)].map(([, tag, attrs]) => ({
  tag,
  attributes: Object.fromEntries([...attrs.matchAll(/([\w:-]+)="([^"]*)"/g)].map(([, k, v]) => [k, v])),
}));

test("Petz Image Maker page is CSP-clean and loads only local assets", () => {
  assert.match(html, /^<!doctype html>\r?\n<html lang="en">/);
  assert.doesNotMatch(html, /<style|style=|\son\w+=/i);
  assert.match(html, /<title>Petz Image Maker · Reframed<\/title>/);
  assert.match(html, /<h1>Petz Image Maker<\/h1>/);
  const elements = tags(html);
  assert.deepEqual(
    elements.filter(e => e.tag === "script").map(e => e.attributes),
    [{ type: "module", src: "/petz/image/app.js" }],
  );
  const refs = elements
    .filter(e => e.tag !== "a")
    .flatMap(e => [e.attributes.href, e.attributes.src])
    .filter(Boolean);
  assert.deepEqual(refs, [
    "/petz/image/icon.png",
    "/shared/xp-window.css",
    "/petz/image/style.css",
    "/petz/image/app.js",
    "/petz/image/icon.png",
  ]);
  assert.doesNotMatch(css, /url\(|@import|https?:/i);
  assert.match(css, /image-rendering:\s*pixelated/);
});

test("Petz Image Maker exposes multi-pet tabs, clothes, wallpapers, playscenes, background upload, placement, and GIF/PNG/JXL download controls", () => {
  const ids = new Set(tags(html).map(e => e.attributes.id).filter(Boolean));
  for (const required of [
    "pet", "pet-count", "pet-bar", "pet-list", "active-pet-label", "move-back", "move-front", "clear-pets",
    "breed", "palette", "textures", "irises", "transparent", "reset-hex",
    "clothes", "worn-clothes", "clear-clothes", "cloth-upload", "cloth-category", "cloth-search", "cloth-list",
    "preset", "clip-search", "standing-only", "clip-list", "in-place",
    "view", "motion", "yaw", "pitch", "roll", "reset-angles", "expression", "blink",
    "background", "bg-color", "wallpaper", "playscene", "playscene-variant", "playscene-fixture", "bg-image", "remove-bg-image",
    "placement", "pet-scale", "pet-x", "pet-y", "center-pet",
    "scale", "speed-preset", "delay", "shadow",
    "stage", "canvas", "playback-pet", "toggle-play", "prev-frame", "next-frame", "toggle-play-all", "format", "download",
  ]) {
    assert.ok(ids.has(required), "Missing control #" + required);
  }
  assert.match(html, /<input id="pet"[^>]*\bmultiple\b/);
  assert.match(html, /up to 50 files/);
  assert.match(html, /JPEG XL \(still\)/);
  assert.doesNotMatch(html, /JPEG XL \(\.jxl/);
  const scaleValues = tags(html)
    .filter(e => e.tag === "input" && e.attributes.name === "scale")
    .map(e => e.attributes.value);
  assert.deepEqual(scaleValues, ["1", "2", "3", "4"]);
  const formatValues = tags(html)
    .filter(e => e.tag === "input" && e.attributes.name === "format")
    .map(e => e.attributes.value);
  assert.deepEqual(formatValues, ["gif", "png", "jxl"]);
  const bgValues = tags(html)
    .filter(e => e.tag === "option" && ["transparent", "solid", "tile", "playscene", "image"].includes(e.attributes.value))
    .map(e => e.attributes.value);
  assert.deepEqual(bgValues, ["transparent", "solid", "tile", "playscene", "image"]);
});

test("Petz Image Maker and Petz Player dock controls to the left edge of the browser without shifting or stretching", () => {
  const imageApp = read("petz/image/app.js");
  const playerCss = read("petz/player/style.css");
  const playerApp = read("petz/player/generator.js");
  for (const sheet of [css, playerCss]) {
    assert.match(sheet, /main\s*\{[^}]*max-width:\s*none;[^}]*width:\s*100%;[^}]*margin:\s*0;/);
    assert.match(sheet, /\.workspace\s*\{[^}]*grid-template-columns:\s*360px\s+minmax\(0,\s*1fr\);/);
  }
  assert.doesNotMatch(imageApp, /--window-width/);
  assert.doesNotMatch(playerApp, /--window-width/);
  assert.doesNotMatch(imageApp, /canvas\.style\.height\s*=/);
  assert.match(css, /#canvas\s*\{[^}]*max-width:\s*100%;[^}]*height:\s*auto;/);
});
