// File Manager on the house page (babyz/photos-and-baby-book.md#local-files): a File Manager button beside the Picture
// Gallery and Baby Book buttons opens the File Manager window of Petz 5 and Oddballz
// (../shared/browser-local-files-window.js) with Babyz's folders. The forms of the files are local-files-plan.mjs's.
// - Photos: the Picture Gallery's photos. Upload... takes Windows bitmaps, each kept in the gallery as it came under
//   its own name; a name the gallery holds with another picture is asked about (Replace / Skip). Download gives an
//   imported bitmap back byte for byte, and a photo the camera took as the original's camera writes one.
// - Baby Books: the kept books. Upload... takes a .babybook file with the bitmaps its pages name, given with it or
//   added before: a page takes the bitmap of its file name from the same upload, or else the gallery's photo of that
//   name, or else has no photo. A book of a name already kept is asked about. Download gives a ZIP of the book's
//   folder.
// Neither folder renames or deletes: the Picture Gallery and the book's window do. The window is a dialog of the page
// that leaves the game running: a press beside it reaches the page. It exists where the page keeps photos and carries
// the game's palette (#babyz-photo-palette, tools/babyz/baby_book.py), which is the house page.
import {bookNames, keepBook, loadBook, pagePhoto} from "./book-plan.mjs";
import {babyBookArchive, babyBookName, BabyzFileError, checkBitmap, gameBitmap, gamePalette, PHOTO_BYTES,
  PHOTO_NAME_LIMIT, photoName, readBabyBook} from "./local-files-plan.mjs";
import {BABYZ_PHOTO_LIMIT, createBabyzPhotoGallery, loadShared} from "./photos.mjs";

const IDS = Object.freeze({open: "babyz-local-files-open", layer: "babyz-local-files", palette: "babyz-photo-palette",
  book: "babyz-book-open", photos: "babyz-photos-open"});
const PHOTOS = "photos", BOOKS = "books";
const KIND = "The Picture Gallery takes Windows bitmaps (.bmp), and the Baby Book its .babybook files.";
const NO_BOOK = "This page has no Baby Book.";
const FULL = `The Picture Gallery already keeps ${BABYZ_PHOTO_LIMIT} photos, all it can. Delete one there first.`;
const PHOTO_ACTIONS = "Photos are renamed and deleted in the Picture Gallery.";
const BOOK_ACTIONS = "A book's pages are changed and deleted in the Baby Book.";
const pages = count => count === 1 ? "1 page" : `${count} pages`;
const same = (a, b) => a.length === b.length && a.every((byte, index) => byte === b[index]);
const lower = name => name.toLowerCase();

// The sentence of a refusal: local-files-plan.mjs's own, the window's for a file too large or gone, or the message.
function refusal(error, t) {
  if (error instanceof BabyzFileError) return error.message;
  if (error?.name === "LocalFileError" && (error.code === "too-large" || error.code === "missing")) {
    return t("localFiles.refused." + error.code, {detail: error.detail});
  }
  return String(error?.message ?? error);
}

// A free name for a photo whose own name the gallery holds with another picture: <name> (2).bmp and on.
function freeName(name, photos) {
  const stem = name.slice(0, -4), taken = new Set(photos.map(item => lower(item.name)));
  for (let number = 2; ; number++) {
    const free = `${stem} (${number}).bmp`;
    if (!taken.has(lower(free))) return photoName(free);
  }
}

// options: storage, the page's localStorage; indexedDB; load(name), a module of the game's server's /shared/
// (photos.mjs); download(file), the page's download; say(text), the page's status line; books, whether the page has
// the Baby Book. Answers null where the page has no place for the window.
export function bindBabyzLocalFiles(doc, {storage, indexedDB, load = loadShared, download, say, books = true}) {
  const carried = doc.getElementById(IDS.palette);
  const beside = doc.getElementById(IDS.book) ?? doc.getElementById(IDS.photos);
  if (!carried || !beside) return null;
  let palette;
  try {
    palette = gamePalette(carried.dataset.palette);
  } catch {
    return null;
  }
  const opener = doc.createElement("button");
  opener.type = "button";
  opener.id = IDS.open;
  opener.textContent = "File Manager";
  beside.after(opener);
  // The window's layer covers the page without taking its presses; the window itself takes them.
  const layer = doc.createElement("div");
  layer.id = IDS.layer;
  Object.assign(layer.style, {position: "fixed", inset: "0", zIndex: "3", pointerEvents: "none"});
  doc.body.append(layer);
  let gallery = null;
  // A gallery that could not be made is tried again at the next use.
  const getGallery = () => gallery ??= createBabyzPhotoGallery({indexedDB, load}).catch(error => {
    gallery = null;
    throw error;
  });
  const keptBooks = () => books ? bookNames(storage, []) : [];
  const File = doc.defaultView?.File ?? globalThis.File;

  // A photo as a bitmap: an imported one as it came, a photo of the camera as the original's camera writes one.
  async function photoFile(shelf, item) {
    if (item.format === "bmp") return shelf.file(item);
    if (item.format === "jxl") {
      const {width, height, rgba} = await shelf.pixels(item);
      return gameBitmap(width, height, rgba, palette);
    }
    return (await shelf.download(item, "bmp")).bytes;
  }
  const bitmapName = item => item.format === "bmp" ? item.name : item.name.replace(/\.[^.]*$/, "") + ".bmp";

  const session = ({p, t, i18n, size, message, result, refusedLine}) => {
    p.dialog.style.pointerEvents = "auto";
    p.photos = [];
    p.books = [];
    let given = null; //the files of one upload
    async function refresh() {
      p.photos = (await (await getGallery()).items()).filter(item => item.kind === "photo");
      p.books = keptBooks().map(name => {
        try {
          return {name, pages: loadBook(storage, name)};
        } catch {
          return {name, pages: null};
        }
      });
    }
    function entries(folder) {
      if (folder === BOOKS) {
        return p.books.map(book => ({id: "book:" + book.name, key: book.name, name: book.name, size: 0, book,
          status: book.pages ? "kept" : "unreadable", waiting: false, current: false}));
      }
      const shown = new Set(p.books.flatMap(book => book.pages ?? []).filter(page => page.photo)
        .map(page => page.photo.key + " " + page.photo.id));
      return p.photos.map(item => ({id: "photo:" + item.key, key: item.key, name: item.name, size: item.size ?? 0, item,
        status: shown.has(item.key + " " + item.id) ? "book" : "gallery", waiting: false, current: false}));
    }
    const texts = entry => entry.book ?
      [entry.name, "Baby Book", "", entry.book.pages ? pages(entry.book.pages.length) : "Cannot be read"] :
      [entry.name, "Photo", size(entry.size), entry.status === "book" ? "In a Baby Book" : "Picture Gallery"];

    // A book of the upload kept under its name, or under the name of the kept book it replaces. Each page takes the
    // bitmap of its file name from the upload, or the gallery's photo of that name, or none. A bitmap the gallery
    // holds under its name with another picture is kept under a free name. The photos are counted before any is kept.
    async function keepUploadedBook({book, bitmaps, existing}) {
      const shelf = await getGallery();
      const photos = (await shelf.items()).filter(item => item.kind === "photo");
      const chosen = new Map(), adding = [];
      for (const page of book.pages) {
        const file = lower(page.file);
        if (chosen.has(file)) continue;
        const bitmap = bitmaps.get(file), item = photos.find(photo => lower(photo.name) === file) ?? null;
        if (bitmap && !(item && same(await shelf.file(item), bitmap.bytes))) {
          chosen.set(file, null);
          adding.push({file, bitmap, name: item ? freeName(bitmap.name, photos) : bitmap.name});
        } else chosen.set(file, item && {key: item.key, id: item.id});
      }
      if (photos.length + adding.length > BABYZ_PHOTO_LIMIT) throw new BabyzFileError("full", FULL);
      for (const {file, bitmap, name} of adding) {
        const kept = await shelf.keep({name, bytes: bitmap.bytes});
        chosen.set(file, {key: kept.key, id: kept.id});
      }
      const record = book.pages.map(page => {
        const photo = chosen.get(lower(page.file));
        return {photo: photo ? {...photo, own: page.own} : null, caption: page.caption};
      });
      keepBook(storage, existing ?? book.name, record);
      const missing = record.filter(page => !page.photo).length;
      const note = missing ? ` ${missing === 1 ? "1 page has" : missing + " pages have"} no photo: no bitmap of its ` +
        "name was given, and the Picture Gallery has none." : "";
      result(existing ? "replaced" : "added", book.file, t("localFiles.result." + (existing ? "replaced" : "added"),
        {name: book.file, folder: t("localFiles.folder." + BOOKS), note}), {folder: BOOKS, ready: true});
      p.folder = BOOKS;
      p.chosen = "book:" + (existing ?? book.name);
    }

    function addFile(file, bytes, conflicts) {
      given.conflicts = conflicts;
      if (/\.babybook$/i.test(file.name)) {
        if (!books) throw new BabyzFileError("book", NO_BOOK);
        given.books.push({file: file.name, name: babyBookName(file.name), pages: readBabyBook(bytes)});
        return;
      }
      if (!/\.bmp$/i.test(file.name)) throw new BabyzFileError("kind", KIND);
      photoName(file.name);
      checkBitmap(bytes);
      given.bitmaps.set(lower(file.name), {name: file.name, bytes});
    }
    // The bitmaps that no book of the upload names are photos of their own; then the books.
    async function addEnd() {
      const {bitmaps, conflicts} = given;
      const named = new Set(given.books.flatMap(book => book.pages.map(page => lower(page.file))));
      let shelf = null, photos = [];
      for (const [file, bitmap] of bitmaps) {
        if (named.has(file)) continue;
        try {
          if (!shelf) {
            shelf = await getGallery();
            photos = (await shelf.items()).filter(item => item.kind === "photo");
          }
          const item = photos.find(photo => lower(photo.name) === file);
          if (item) {
            if (same(await shelf.file(item), bitmap.bytes)) {
              result("kept", bitmap.name, `${bitmap.name}: the Picture Gallery already keeps this photo.`,
                {folder: PHOTOS});
            } else conflicts.push({found: {kind: "photo", name: bitmap.name, bytes: bitmap.bytes, item}, key: item.key,
              mine: true, game: false});
            continue;
          }
          if (photos.length >= BABYZ_PHOTO_LIMIT) throw new BabyzFileError("full", FULL);
          const kept = await shelf.keep({name: bitmap.name, bytes: bitmap.bytes});
          photos.push({name: kept.name, key: kept.key, id: kept.id});
          result("added", bitmap.name, t("localFiles.result.added", {name: bitmap.name,
            folder: t("localFiles.folder." + PHOTOS), note: ""}), {folder: PHOTOS, ready: true});
          p.folder = PHOTOS;
          p.chosen = "photo:" + kept.key;
        } catch (error) {
          refusedLine(bitmap.name, error);
        }
      }
      for (const book of given.books) {
        try {
          const existing = keptBooks().find(name => lower(name) === lower(book.name));
          if (existing === undefined) await keepUploadedBook({book, bitmaps});
          else conflicts.push({found: {kind: "book", name: book.file, book, bitmaps, existing}, key: existing,
            mine: true, game: false});
        } catch (error) {
          refusedLine(book.file, error);
        }
      }
    }
    // Replace was answered: a photo takes the place of the gallery's of its name, a book that of the kept book.
    async function keep(found) {
      if (found.kind === "book") return keepUploadedBook(found);
      const shelf = await getGallery();
      const kept = await shelf.keep({name: found.item.name, bytes: found.bytes, expectedId: found.item.id});
      result("replaced", found.name, t("localFiles.result.replaced", {name: found.name,
        folder: t("localFiles.folder." + PHOTOS), note: ""}), {folder: PHOTOS, ready: true});
      p.folder = PHOTOS;
      p.chosen = "photo:" + kept.key;
    }
    function replaceQuestion({conflicts}) {
      const photos = conflicts.filter(({found}) => found.kind === "photo").map(({found}) => found.name);
      const kept = conflicts.filter(({found}) => found.kind === "book").map(({found}) => found.existing);
      return [photos.length ? `The Picture Gallery already keeps another photo named ${i18n.list(photos)}. Replace ` +
        "it with the file?" : "", kept.length ? `There is already a Baby Book for ${i18n.list(kept)}. Replace its ` +
        "pages with the file's?" : ""].filter(Boolean).join("\n");
    }
    async function read(entry) {
      const shelf = await getGallery();
      if (!entry.book) {
        const name = bitmapName(entry.item), bytes = await photoFile(shelf, entry.item);
        return {name, bytes, done: entry.item.format === "jxl" ? `${name} was saved to your downloads as the game's ` +
          "camera saves a photo: a 256-colour bitmap in the game's colours." : undefined};
      }
      const record = loadBook(storage, entry.name);
      const items = (await shelf.items()).filter(item => item.kind === "photo"), photos = [];
      for (const page of record) {
        const item = pagePhoto(page, items);
        photos.push(item ? await photoFile(shelf, item) : null);
      }
      const name = `${entry.name} Baby Book.zip`, kept = photos.filter(Boolean).length;
      const {createBackupArchiveWriter} = await load("browser-file-backup.js");
      return {name, bytes: babyBookArchive(entry.name, record, photos, createBackupArchiveWriter()),
        done: `${name} was saved to your downloads with ${pages(record.length)} and ` +
          `${kept === 1 ? "1 photo" : kept + " photos"}. Unzip it in the game's folder: it holds ` +
          `Baby Book\\${entry.name}.`};
    }
    return {entries, texts, addFile, addEnd, keep, replaceQuestion, read, refresh,
      addBegin: () => {
        given = {bitmaps: new Map(), books: [], conflicts: []};
      },
      count: folder => folder.id === BOOKS ? p.books.length : p.photos.length,
      check: () => null,
      statusColumn: folder => folder === BOOKS ? "babyz.localFiles.column.pages" : "localFiles.column.where",
      renames: () => false,
      deletes: () => false,
      keyRefused(entry, key) {
        if (key === "Enter") return false;
        message(entry.book ? BOOK_ACTIONS : PHOTO_ACTIONS);
        return true;
      },
      usage: () => `The Picture Gallery keeps ${p.photos.length} of its ${BABYZ_PHOTO_LIMIT} photos.`};
  };

  let panel = null, loading = null;
  opener.addEventListener("click", () => {
    if (panel) {
      if (!panel.isOpen) void panel.open();
      return;
    }
    if (loading) return;
    loading = Promise.all([load("browser-local-files-window.js"), load("browser-i18n.js"), load("browser-file-manager-folders.js")]).then(
      ([{createLocalFilesWindow}, {createBrowserI18n}, {createFileManagerFolders}]) => {
        panel = createLocalFilesWindow({container: layer, tree: createFileManagerFolders({storage, game: "babyz"}),
          folders: [{id: PHOTOS, accepts: true}, ...books ? [{id: BOOKS, accepts: true}] : []],
          bounds: {fileBytes: PHOTO_BYTES, nameLength: PHOTO_NAME_LIMIT}, openStore: async () => ({close() {}}),
          download: ({name, bytes}) => download(new File([bytes], name)), reload: false, refusal, session,
          introKey: "babyz.localFiles.intro", i18n: createBrowserI18n()});
        void panel.open();
      },
      error => {
        loading = null;
        say("File Manager could not be opened: " + error.message);
      });
  });
  return {opener};
}
