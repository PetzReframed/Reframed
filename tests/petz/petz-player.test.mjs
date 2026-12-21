import test from "node:test";
import assert from "node:assert/strict";
import { playerPackage } from "../../web/petz/player/package.js";

const image = "data:image/png;base64,AA==";
const wallpaper = "data:image/jpeg;base64,AQ==";
const keys = ["idle", "walk", "walkLeft", "pet", "play", "playLeft", "drink", "drinkLeft"];
function fixture() {
  const frame = { width: 120, height: 104, columns: 3, count: 8, image, model: "private-model" };
  const clips = Object.fromEntries(keys.map(key => [key, { ...frame }]));
  return { clips: { ...clips, extra: "private-clip" }, toys: [image, image, image, "private-toy"],
    file: "private-save", name: "private-name", appearance: { adult: "private-layers" } };
}

test("the sandboxed block contains the whole offline document and only the selected pictures", () => {
  for (const size of [400, 500, 600]) {
    const { html, block } = playerPackage(fixture(), size === 400 ? null : wallpaper, size);
    assert.ok(block.startsWith('<iframe title="Petz Player" sandbox="allow-scripts"'));
    assert.ok(block.includes(`width="${size}" height="${size}"`));
    const encoded = block.match(/srcdoc="([^"]*)"><\/iframe>$/)[1];
    assert.doesNotMatch(block, /[^ -~]/);
    const decoded = encoded.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
      .replaceAll("&quot;", '"').replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&");
    assert.equal(decoded, html);
    assert.equal(html.includes(wallpaper), size !== 400);
    assert.equal(html.split(image).length - 1, keys.length + 3);
    assert.doesNotMatch(html, /private-|[.]pet\b|https?:|fetch\(|XMLHttpRequest|localStorage|indexedDB/);
    assert.match(html, /default-src 'none'/);
  }
});

test("arbitrary markup and file references cannot become player assets", () => {
  assert.throws(() => playerPackage(fixture(), null, '400"><script>'));
  for (const invalid of ["data:image/svg+xml;base64,AA==", image + "</script>", "file.pet", "blob:photo"]) {
    const source = fixture();
    assert.throws(() => playerPackage(source, invalid, 400));
    source.clips.walk.image = invalid;
    assert.throws(() => playerPackage(source, null, 400));
  }
});
