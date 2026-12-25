// The Picture Gallery of a prepared Babyz page (babyz/photos-and-baby-book.md). The photos are kept in Babyz's own
// database (storage.mjs BABYZ_GALLERY_DATABASE) in the gallery Oddballz keeps its photos in
// (../shared/browser-game-photo-gallery.js: Petz 5's photo record and its JPEG XL codec), and the Picture Gallery button
// beside Back Up and Restore opens the shared panel in the page's dialog (../shared/browser-photo-library.js), as
// Oddballz's File > Picture Gallery... does. A photo is named as BabyPhotos::GetUniquePhotoName (VA 0x503cd3) names its
// bitmap, babyz<n> with the first free number below 256, the default of Max Auto Save Photos (CDlgGlobals::CDlgGlobals,
// VA 0x4cd739), and kept as a JPEG XL file, babyz<n>.jxl.
// The page loads these shared modules by the paths the game's server serves them at, not through its import map
// (tools/babyz/page_modules.py): the codec finds its worker and its WebAssembly beside its own module (import.meta.url),
// and a module of the map is a data URL or a file among the page's assets. A page opened from disk therefore keeps no
// photo and shows no Picture Gallery (storage-page.mjs).
import {checkBitmap, gameBitmap, gamePalette, PHOTO_NAME_LIMIT} from "./local-files-plan.mjs";
import {BABYZ_GALLERY_DATABASE, babyzGalleryExists, babyzPreferences} from "./storage.mjs";

export const BABYZ_PHOTO_PREFIX = "babyz", BABYZ_PHOTO_LIMIT = 256;
const IDS = Object.freeze({open: "babyz-photos-open", dialog: "babyz-photos", status: "babyz-photos-status",
  close: "babyz-photos-close"});
// A shared module, by its name, from where the game's server serves it.
export const loadShared = name => import("/shared/" + name);

// The photo store of Back Up and Restore (backup.mjs). open({create}) answers the store, or null when this browser has
// no Babyz photos and create is false; that answer loads and makes nothing. entries(list, files) is the store's check
// of a backup's photos (browserPhotoBackupEntries), so that a page without the store loads none of it.
export function babyzPhotoStore({indexedDB, load = loadShared}) {
  return {
    async open({create = false} = {}) {
      if (!create && !await babyzGalleryExists(indexedDB)) return null;
      const {openBrowserNativePhotoStorage} = await load("browser-native-photo-storage.js");
      return openBrowserNativePhotoStorage({name: BABYZ_GALLERY_DATABASE, indexedDB});
    },
    async entries(list, files) {
      const {browserPhotoBackupEntries} = await load("browser-native-photo-storage.js");
      return browserPhotoBackupEntries(list, files);
    },
  };
}

// The gallery's data: Babyz's photos, numbered babyz<n>.jxl below BABYZ_PHOTO_LIMIT.
export async function createBabyzPhotoGallery({indexedDB, load = loadShared}) {
  const {createGamePhotoGallery} = await load("browser-game-photo-gallery.js");
  return createGamePhotoGallery({name: BABYZ_GALLERY_DATABASE, prefix: BABYZ_PHOTO_PREFIX, limit: BABYZ_PHOTO_LIMIT,
    indexedDB});
}

// The camera and Baby Book can use the original indexed format when it
// preserves every colour. A live drawing can also contain off-palette pixels.
export async function cameraBitmap({width, height, rgba}, colors, load) {
  if (colors) {
    const palette = gamePalette(colors), available = new Set();
    for (let i = 0; i < palette.length; i += 4) {
      available.add(palette[i + 2] << 16 | palette[i + 1] << 8 | palette[i]);
    }
    let i = 0;
    while (i < rgba.length && available.has(rgba[i] << 16 | rgba[i + 1] << 8 | rgba[i + 2])) i += 4;
    if (i === rgba.length) return gameBitmap(width, height, rgba, palette);
  }
  const {browserPictureGalleryBmp} = await load("browser-picture-gallery.js");
  return browserPictureGalleryBmp(width, height, rgba);
}

// Keep other pages' filenames free. A numbered copy from a previous import
// can serve the same bitmap again. Gallery IDs cover the original bitmap bytes.
export async function galleryBitmapName({name, bytes}, photos, load, reserved = new Set(), pending) {
  const original = photos.get(name.toLowerCase());
  if (!original && !pending) return name;
  const {localFileDigest} = await load("browser-local-files-store-core.js");
  const id = await localFileDigest(bytes);
  if (original && !original.damaged && original.id === id) return name;
  const stem = name.slice(0, -4);
  const numbered = number => {
    const suffix = ` (${number}).bmp`;
    return stem.slice(0, PHOTO_NAME_LIMIT - suffix.length) + suffix;
  };
  // A lower number may have been deleted. Check the loaded catalog for a
  // matching copy before filling any gap, without opening the pictures.
  let copy = Infinity;
  for (const [key, item] of photos) {
    if (item.damaged || item.id !== id || reserved.has(key)) continue;
    const number = Number(/ \((\d+)\)\.bmp$/.exec(key)?.[1]);
    if (number >= 2 && number < copy && numbered(number).toLowerCase() === key) copy = number;
  }
  if (copy < Infinity) return numbered(copy);
  for (let number = 2; ; number++) {
    const candidate = numbered(number), key = candidate.toLowerCase();
    if (!reserved.has(key) && !photos.has(key)) return candidate;
  }
}

// The gallery's pixel reader handles JPEG XL and PNG. The Baby Book and picture frames use
// the browser's decoder for the original Windows bitmaps that File Manager keeps intact.
export async function galleryBitmap(doc, shelf, item) {
  return decodeBitmap(doc, await shelf.file(item));
}

export function decodeBitmap(doc, bytes) {
  checkBitmap(bytes);
  const view = doc.defaultView ?? globalThis;
  return view.createImageBitmap(new view.Blob([bytes], {type: "image/bmp"}));
}

// The Picture Gallery button, shown when the page binds it. Its first press loads the shared modules and the language
// catalog, binds the dialog and opens it; later presses are the dialog's own. say(text) tells the page's status line
// when the modules cannot be loaded, and the next press tries again.
export function bindBabyzPhotoLibrary(doc, {storage, indexedDB, say, load = loadShared}) {
  const opener = doc.getElementById(IDS.open);
  if (!opener) return;
  let loading = null, gallery = null;
  // A gallery that could not be made is tried again at the next opening.
  const getGallery = () => gallery ??= createBabyzPhotoGallery({indexedDB, load}).catch(error => {
    gallery = null;
    throw error;
  });
  opener.addEventListener("click", () => {
    if (loading) return;
    loading = Promise.all([load("browser-photo-library.js"), load("browser-i18n.js")]).then(
      ([{bindBrowserPhotoLibrary}, {createBrowserI18n}]) => bindBrowserPhotoLibrary(doc, doc.defaultView,
        createBrowserI18n().t, getGallery, {ids: IDS, preferences: babyzPreferences(storage)}).open(),
      error => {
        loading = null;
        say("The Picture Gallery could not be opened: " + error.message);
      });
  });
  opener.hidden = false;
}
