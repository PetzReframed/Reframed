// The books and camera photos of a Babyz installation (BABYZ_GAME_DIR), read and written back by the house page's
// Local Files code (web/babyz/local-files-plan.mjs; babyz/photos-and-baby-book.md#local-files). The test skips without
// the installation, so this file stays out of the suites that allow no skipped test.
import assert from "node:assert/strict";
import {readdirSync, readFileSync} from "node:fs";
import {join} from "node:path";
import test from "node:test";
import {checkBitmap, gameBitmap, PHOTO_TAIL, readBabyBook, writeBabyBook} from "../../web/babyz/local-files-plan.mjs";

// The installation's own books and the camera's photos, where it keeps any.
const GAME = process.env.BABYZ_GAME_DIR;
function installedFiles() {
  const list = (folder, pattern) => {
    try {
      return readdirSync(folder, {withFileTypes: true}).filter(entry => entry.isFile() && pattern.test(entry.name))
        .map(entry => join(folder, entry.name));
    } catch {
      return [];
    }
  };
  let books = [];
  try {
    books = readdirSync(join(GAME, "Baby Book"), {withFileTypes: true}).filter(entry => entry.isDirectory())
      .flatMap(entry => list(join(GAME, "Baby Book", entry.name), /\.babybook$/i));
  } catch {
    // An installation without the folder keeps no book.
  }
  return {books, photos: list(join(GAME, "BabyPix"), /^babyz\d+\.bmp$/i)};
}
const installed = GAME ? installedFiles() : {books: [], photos: []};
test("the installation's books are read and written back as they came, and its photos have the camera's form",
  {skip: !GAME ? "Set BABYZ_GAME_DIR to read a Babyz installation's Baby Book and BabyPix files" :
    !installed.books.length && !installed.photos.length ?
      "The installation keeps no .babybook file in Baby Book and no camera photo in BabyPix" : false},
  () => {
    for (const path of installed.books) {
      const bytes = new Uint8Array(readFileSync(path));
      assert.deepEqual(writeBabyBook(readBabyBook(bytes)), bytes, path);
    }
    for (const path of installed.photos) {
      const bytes = new Uint8Array(readFileSync(path)), {width, height, bits} = checkBitmap(bytes);
      assert.equal(bits, 8, path);
      const made = gameBitmap(width, height, new Uint8Array(width * height * 4), bytes.subarray(54, 1078));
      assert.deepEqual(bytes.subarray(0, 54), made.subarray(0, 54), path);
      assert.ok(bytes.subarray(bytes.length - PHOTO_TAIL).every(byte => byte === 0), path);
    }
  });
