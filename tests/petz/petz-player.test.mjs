import test from "node:test";
import assert from "node:assert/strict";
import { playerPackage } from "../../web/petz/player/package.js";
import { playerHex, HexFileError } from "../../web/petz/player/hex.js";
import { playerDefinitions } from "../../web/petz/player/saved-colors.js";
import { CHECK_PALETTE, paletteBitmap, makeHexedBreed } from "./custom-breed-fixture.mjs";
import { gameFilesAvailable, gameFile } from "./game-files.mjs";

const image = "data:image/png;base64,AA==";
const wallpaper = "data:image/jpeg;base64,AQ==";
const keys = ["idle", "walk", "walkLeft", "pet", "play", "playLeft", "drink", "drinkLeft"];
function fixture() {
  const frame = { width: 120, height: 104, columns: 3, count: 8, image, model: "private-model" };
  const clips = Object.fromEntries(keys.map(key => [key, { ...frame }]));
  return { clips: { ...clips, extra: "private-clip" }, toys: [image, image, image, "private-toy"],
    file: "private-save", name: "private-name", appearance: { adult: "private-layers" },
    notices: ["private-texture.bmp"], custom: { bytes: "private-breed" }, paletteOverride: ["private-palette"] };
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

const pet = { species: "cat", adult: "[Species]\n1\n[Palette]\nCool\n[Texture List]\n\\Art\\Textures\\Coat.bmp 1\nEye.bmp 0 256 256" };
const bitmap = name => new File([paletteBitmap(CHECK_PALETTE)], name);

test("Petz Player resolves a palette separately from texture names, without fetching missing files", async () => {
  const textures = [bitmap("COAT.BMP"), bitmap("eye.bmp"), bitmap("extra.bmp")];
  const hex = await playerHex(pet, { palette: bitmap("Other.bmp"), textures, enableTransparency: true, texturedIrises: true });
  assert.equal(hex.paletteOverride.length, 256);
  assert.equal(hex.paletteOverride[140], "#ff00c8");
  assert.equal(hex.texturedIrises && hex.enableTransparency, true);
  assert.deepEqual([...hex.pictures.keys()], ["COAT", "EYE"]);
  assert.deepEqual(hex.pictures.get("EYE"), paletteBitmap(CHECK_PALETTE));
  assert.equal(hex.notices.length, 1);
  assert.match(hex.notices[0], /extra\.bmp/);
  const missing = await playerHex(pet, {});
  assert.match(missing.notices[0], /Cool\.bmp/);
  assert.equal(missing.pictures.size, 0);
});

test("Petz Player checks the companion file bounds and rejects ambiguous or damaged bitmaps", async () => {
  const damaged = new File(["bad"], "coat.bmp");
  const large = { size: 8 * 1024 * 1024 + 1, name: "Large.bmp", arrayBuffer: () => assert.fail("oversize file read") };
  for (const options of [{ palette: damaged }, { textures: [damaged] }, { palette: large }, { breed: damaged },
    { textures: [bitmap("coat.bmp"), bitmap("COAT.bmp")] }, { textures: Array(65).fill(damaged) },
    { textures: Array(4).fill(large) }]) await assert.rejects(playerHex(pet, options), HexFileError);
});

test("Petz Player uses a breed's embedded bitmaps and declaration, with explicit files and the save taking priority",
  { skip: !gameFilesAvailable && "Imported resources unavailable" }, async () => {
    const bytes = makeHexedBreed(gameFile("Resource/Catz/Calico.cat"), {
      parentName: "Calico", name: "Hexcat", id: 21001, lnz: { CA: text => text + "\r\n[Palette]\r\nWarm\r\n" },
    });
    const breed = new File([bytes], "Hexcat.cat");
    const hex = await playerHex(pet, { breed });
    assert.equal(hex.custom.parent, "Calico");
    assert.ok(hex.pictures.has("JESTER"));
    assert.match(hex.notices[0], /Cool\.bmp/);
    const override = await playerHex({ species: "cat", adult: "[Species]\n1\n[Texture List]\nJester.bmp 0" },
      { breed, textures: [bitmap("jester.bmp")] });
    assert.deepEqual(override.pictures.get("JESTER"), paletteBitmap(CHECK_PALETTE));
    assert.match(override.notices[0], /Warm\.bmp/);
    await assert.rejects(playerHex({ species: "dog", adult: "[Species]\n2" }, { breed }), /breed file for this dog/);
  });

test("player definition overrides apply to base and added balls before saved paint", () => {
  const text = ["[Ballz Info]", "15 1 0 0 1 0 0 -1", "[Add Ball]", "0 1 2 3 25 1 0 1 0 0 9 0 0",
    "[Color Info Override]", "0 60 0 1", "1 30 0 0", "1 40", "[Outline Color Override]", "1 9",
    "[Add Ball Override]", "1 -5 6 7", "[Fuzz Override]", "0 3"].join("\n");
  const { adult, juvenile } = playerDefinitions({ appearance: { adult: { text }, juvenile: { text },
    ballColors: new Map([[0, 75]]), eyelidOverride: null } });
  assert.equal(adult, juvenile);
  assert.match(adult, /75 1 0 3 1 0 0 1\n/);
  assert.match(adult, /0 -5 6 7 40 248 0 1 0 0 9 0 0 0\n/);
});
