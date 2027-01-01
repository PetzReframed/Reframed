// File Manager on the house page (babyz/photos-and-baby-book.md#local-files): a File Manager button beside the Picture
// Gallery and Baby Book buttons opens the File Manager window of Petz 5 and Oddballz
// (../shared/browser-local-files-window.js) with Babyz's folders. The forms of the files are local-files-plan.mjs's.
// - In a stock house, Babyz and Grandma's House use the same roster, transfers and checks as the Babyz menu.
//   Adding a file leaves the current baby in play. Switch Baby and Bring Home change who is playing.
// - Records adds personal MIDI files to the Family Room and downloads the original bytes.
// - Photos: Upload... keeps Windows bitmaps in the Picture Gallery. A collision with a linked, starred or renamed
//   picture gives the incoming file a numbered name. For other conflicts the player chooses Replace or Skip.
//   Download returns an imported bitmap byte for byte and a camera photo as the original's camera writes one.
// - Baby Books: the kept books. Upload... takes a .babybook file with the bitmaps its pages name, given with it or
//   added before: a page takes the bitmap of its file name from the same upload, or else the gallery's photo of that
//   name, or else has no photo. A book of a name already kept is asked about. Download gives a ZIP of the book's
//   folder.
// Photos and books are renamed or deleted in their own windows. The window is a dialog of the page
// that leaves the game running: a press beside it reaches the page. It exists where the page keeps photos and carries
// the game's palette (#babyz-photo-palette, tools/babyz/baby_book.py), which is the house page.
import {bookNames, keepBook, loadBook, missingPhotoName, pagePhoto, snapshotInUse, storedBookText} from "./book-plan.mjs";
import {canFramePhoto, frameGalleryPhoto, frameScene} from "./camera.mjs";
import {babyBookArchive, babyBookName, BabyzFileError, checkBitmap, gameBitmap, gamePalette, PHOTO_BYTES,
  PHOTO_NAME_LIMIT, photoName, readBabyBook} from "./local-files-plan.mjs";
import {BABYZ_SKIN_BYTES, BABYZ_SKINZ_FOLDER, BUNDLED_CASE_SKINS, babyzCaseSkinStore, createBabyzCaseButtonColors,
  prepareSkinUpload, readBundledCaseSkinBmp, readSelectedCaseSkin, writeSelectedCaseSkin} from "./case-skins.mjs";
import {BABYZ_PHOTO_LIMIT, createBabyzPhotoGallery, galleryBitmapName, loadShared} from "./photos.mjs";
import {addRecord, readRecordLibrary, RECORDS_KEY, removeRecord} from "./record-library.mjs";
import {BABYZ_PALETTES_FOLDER, BABYZ_SPLASH_BYTES, BABYZ_SPLASH_FOLDER, BABYZ_TEXTURES_FOLDER,
  babySaveTextureStems, babyzTextureStore, checkTextureBitmap, textureStem} from "./textures.mjs";
import {compileReframedBabyToBinary, isReframedBabySaveBytes} from "./reframed-baby-save.mjs";

const IDS = Object.freeze({open: "babyz-local-files-open", layer: "babyz-local-files", palette: "babyz-photo-palette",
  book: "babyz-book-open", photos: "babyz-photos-open"});
const PHOTOS = "photos", BOOKS = "books", BABIES = "babies", GRANDMA = "grandma", RECORDS = "records";
const TEXTURES = BABYZ_TEXTURES_FOLDER, PALETTES = BABYZ_PALETTES_FOLDER, SKINZ = BABYZ_SKINZ_FOLDER;
const SPLASH = BABYZ_SPLASH_FOLDER;
const KIND = "The Picture Gallery takes Windows bitmaps (.bmp), and the Baby Book its .babybook files.";
const NO_BOOK = "This page has no Baby Book.";
const FULL = `The Picture Gallery already keeps ${BABYZ_PHOTO_LIMIT} photos, all it can. Delete one there first.`;
const PHOTO_ACTIONS = "Photos are renamed and deleted in the Picture Gallery.";
const BOOK_ACTIONS = "A book's pages are changed and deleted in the Baby Book.";
const BABY_FILE = /\.(?:baby|baby\.json|babyz\.json)$/i;
const pages = count => count === 1 ? "1 page" : `${count} pages`;
const same = (a, b) => a.length === b.length && a.every((byte, index) => byte === b[index]);
const lower = name => name.toLowerCase();

// The sentence of a refusal: local-files-plan.mjs's own, the window's for a file too large or gone, or the message.
function refusal(error, t) {
  if (error instanceof BabyzFileError) return error.message;
  if (error?.name === "LocalFileError" &&
      ["too-large", "missing", "empty", "original-name", "png-unreadable", "splash-size", "splash-format"].includes(error.code)) {
    return t("localFiles.refused." + error.code, {detail: error.detail});
  }
  return String(error?.message ?? error);
}

// Add Page starts in BabyPix (0x500ee1). Only a § snapshot belongs under
// Baby Book/<baby> (0x4fd91c). Match sibling folders in this upload alone.
function babyPixFolders(rows) {
  const directories = new Map(), pictures = new Map(), books = new Map();
  // Different backups can have identical names and modification times.
  const root = ({path, archiveIndex}, depth) => JSON.stringify([archiveIndex, ...path.slice(0, -depth).map(lower)]);
  for (const row of rows) {
    const {file, path} = row;
    if (path.at(-1)?.toLowerCase() !== "babypix" || !/\.bmp$/i.test(file.name)) continue;
    const key = root(row, 1), name = lower(file.name);
    if (!directories.has(key)) directories.set(key, new Map());
    const folder = directories.get(key);
    if (folder.has(name)) folder.get(name).duplicate = true;
    else folder.set(name, {name: file.name});
    pictures.set(file, folder.get(name));
  }
  if (!pictures.size) return;
  for (const row of rows) {
    const {file, path} = row;
    if (path.at(-2)?.toLowerCase() === "baby book" && lower(file.name) === lower(path.at(-1)) + ".babybook") {
      books.set(file, directories.get(root(row, 2)) ?? new Map());
    }
  }
  if (!books.size) return;
  // Read the books first so unrelated BabyPix files still go through the
  // usual gallery import, including the question before replacing a photo.
  rows.sort((a, b) => Number(books.has(b.file)) - Number(books.has(a.file)));
  return {pictures, books};
}

// options: storage, the page's localStorage; indexedDB; load(name), a module of the game's server's /shared/
// (photos.mjs); download(file), the page's download; say(text), the page's status line; books, whether the page has
// the Baby Book. Answers null where the page has no place for the window.
export function bindBabyzLocalFiles(doc, {storage, indexedDB, load = loadShared, download, say, books = true, house,
  textures = Boolean(house), onTexturesChanged = null, onPalettesChanged = null,
  skins = Boolean(house) || Boolean(doc.getElementById("babyz-petz-case")), onSkinsChanged = null,
  opener: existingOpener = null, layerZIndex = "3",
  confirm = message => doc.defaultView.confirm(message)}) {
  const carried = doc.getElementById(IDS.palette);
  const beside = existingOpener ?? doc.getElementById(IDS.book) ?? doc.getElementById(IDS.photos);
  if (!carried || !beside) return null;
  let palette;
  try {
    palette = gamePalette(carried.dataset.palette);
  } catch {
    return null;
  }
  const records = Boolean(doc.getElementById("family-room-records"));
  const recordsChanged = () => doc.dispatchEvent(new Event("babyz-records-changed"));
  const hasTextures = Boolean(textures && indexedDB);
  const textureStore = hasTextures ? babyzTextureStore({indexedDB, load}) : null;
  const hasSkins = Boolean(skins && indexedDB);
  const skinStore = hasSkins ? babyzCaseSkinStore({indexedDB, load}) : null;
  const hasSplash = Boolean((skins || textures || house) && indexedDB);
  const splashStore = hasSplash ? (textureStore ?? babyzTextureStore({indexedDB, load})) : null;
  let openColorPicker = null, panelI18n = null, loadingMod = null;
  function notifySkinsChanged() {
    if (!hasSkins) return;
    onSkinsChanged?.(readSelectedCaseSkin(storage));
    const EventCtor = doc.defaultView?.Event ?? Event;
    doc.dispatchEvent?.(new EventCtor("babyz-case-skin-changed"));
  }
  async function notifyTexturesChanged() {
    if (!textureStore) return;
    try {
      const customTextures = await textureStore.loadMap();
      onTexturesChanged?.(customTextures);
      const CustomEventCtor = doc.defaultView?.CustomEvent ?? CustomEvent;
      doc.dispatchEvent?.(new CustomEventCtor("babyz-textures-changed", {detail: {customTextures}}));
    } catch {
      // Ignore notification failure if storage closed.
    }
  }
  async function notifyPalettesChanged() {
    if (!textureStore) return;
    try {
      const customPalettes = await textureStore.loadPalettesMap();
      onPalettesChanged?.(customPalettes);
      const CustomEventCtor = doc.defaultView?.CustomEvent ?? CustomEvent;
      doc.dispatchEvent?.(new CustomEventCtor("babyz-palettes-changed", {detail: {customPalettes}}));
    } catch {
      // Ignore notification failure if storage closed.
    }
  }
  const opener = existingOpener ?? doc.createElement("button");
  if (!existingOpener) {
    opener.type = "button";
    opener.id = IDS.open;
    opener.textContent = "File Manager";
    beside.after(opener);
  }
  // The window's layer covers the page without taking its presses; the window itself takes them.
  const layer = doc.createElement("div");
  layer.id = IDS.layer;
  Object.assign(layer.style, {position: "fixed", inset: "0", zIndex: String(layerZIndex), pointerEvents: "none"});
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

  const session = ({p, t, i18n, size, message, result, refusedLine, render}) => {
    p.dialog.style.pointerEvents = "auto";
    p.members = [];
    p.records = [];
    p.photos = [];
    p.books = [];
    p.textures = [];
    p.palettes = [];
    p.skins = [];
    p.splashes = [];
    let group, folders, paletteModPromise = null, loadingModPromise = null;
    const getPaletteMod = () => paletteModPromise ??= load("browser-palette-file.js").catch(error => {
      paletteModPromise = null;
      throw error;
    });
    const getLoadingMod = () => loadingModPromise ??= (loadingMod
      ? Promise.resolve(loadingMod)
      : load("browser-loading-picture.js").then(mod => (loadingMod = mod))).catch(error => {
      loadingModPromise = null;
      throw error;
    });
    // In a folder upload a book and its bitmaps, or custom textures and a .baby save, may arrive in separate
    // directories. Keep their local bitmap names together until all babies are known.
    function upload(names, pix, rows) {
      // A numbered photo must leave every explicit filename free, including those in later folders.
      const hasBooks = Boolean(books && names.some(name => /\.babybook$/i.test(name)));
      const hasBabies = Boolean(house && names.some(name => BABY_FILE.test(name)));
      const hasBmps = names.some(name => /\.bmp$/i.test(name));
      const given = {
        reserved: new Set(names.map(lower)),
        left: names.length,
        hasBooks,
        hasBabies,
        textureStems: new Set(),
      };
      if (!hasBooks && !(hasTextures && hasBabies && hasBmps)) return given;
      if (rows && hasBooks) {
        const bookRows = rows.filter(row => /\.babybook$/i.test(row.file.name));
        given.separateBooks = new Set(bookRows.map(row => JSON.stringify(row.path))).size > 1;
      }
      // A book ZIP can contain just the book and its own snapshots, without BabyPix.
      if (rows?.some(row => row.archiveIndex)) {
        given.archives = new Map(rows.map(row => [row.file, row.archiveIndex]));
        const pictures = rows.filter(row => /\.(?:babybook|bmp)$/i.test(row.file.name));
        given.mixed = new Set(pictures.map(row => row.archiveIndex)).size > 1;
      }
      if (!house && !pix) return given;
      const babies = names.flatMap((file, index) => {
        if (!house || !BABY_FILE.test(file)) return [];
        const stem = file.replace(BABY_FILE, ""), input = rows?.[index].file;
        return [{file, input, archive: given.archives?.get(input),
          name: /\.json$/i.test(file) ? stem.replace(/^Babyz-/i, "") : stem}];
      });
      if (babies.length || pix) {
        given.batch = {babies, books: [], pix, textureStems: new Set(), pendingGroups: []};
      }
      return given;
    }
    function matchBook(book, batch) {
      const source = lower(book.name);
      const matches = batch?.babies.filter(baby => lower(baby.original ?? baby.name) === source ||
        ((!baby.added || /\.baby$/i.test(baby.file)) && lower(baby.name) === source));
      if (!matches?.length) return book;
      const [baby] = matches;
      // The original game pairs books by filename. A renamed save can have
      // a second book under the name in its header. Prefer that exact pair.
      const checked = lower(baby.original ?? baby.name);
      const competing = checked !== source && batch.books.some(item => lower(item.book.name) === checked);
      if (matches.length > 1 || competing || batch.books.filter(item => lower(item.book.name) === source).length > 1 ||
          (book.archive && baby.archive && book.archive !== baby.archive)) {
        throw new BabyzFileError("duplicate", "More than one baby or book has this name. Upload each pair separately.");
      }
      if (!baby.added) throw new BabyzFileError("book", "The matching baby was not added. Its book was left out.");
      const {id, name} = baby.added;
      if (lower(name) !== source && !confirm("Add " + book.file + " to the newly imported baby " + name +
          "? The Baby Book for " + book.name + " will stay as it is.")) return null;
      return {...book, name, id};
    }
    async function refresh() {
      p.members = house?.list() ?? [];
      if (records) {
        try {
          p.records = readRecordLibrary(storage.getItem(RECORDS_KEY));
        } catch (error) {
          p.records = [];
          message("Cannot open Records. " + error.message);
        }
      }
      p.photos = (await (await getGallery()).items()).filter(item => item.kind === "photo");
      p.books = keptBooks().map(name => {
        try {
          return {name, pages: loadBook(storage, name)};
        } catch {
          return {name, pages: null};
        }
      });
      if (textureStore || splashStore) {
        let store = null;
        try {
          store = await (textureStore ?? splashStore).open({create: false});
          const rows = store ? await store.list() : [];
          if (textureStore) {
            p.textures = rows.filter(row => row.folder === TEXTURES);
            p.palettes = rows.filter(row => row.folder === PALETTES);
          }
          if (splashStore) {
            await getLoadingMod();
            p.splashes = rows.filter(row => row.folder === SPLASH);
          }
        } catch (error) {
          p.textures = [];
          p.palettes = [];
          p.splashes = [];
          message("Cannot open Textures. " + error.message);
        } finally {
          store?.close();
        }
      }
      if (skinStore) {
        try {
          p.skins = await skinStore.listSkins();
        } catch (error) {
          p.skins = [];
          message("Cannot open Skinz. " + error.message);
        }
      }
    }
    function entries(folder) {
      if (folder === SPLASH) {
        const selected = (loadingMod?.readSelectedLoadingScreen?.(storage, loadingMod.BABYZ_LOADING_PICTURE_KEY) ?? "").toLowerCase();
        const own = p.splashes.map(item => ({
          id: "splash:" + item.key,
          key: item.key,
          name: item.name,
          size: item.size,
          splash: item,
          status: "own",
          waiting: false,
          current: Boolean(selected) && item.name.toLowerCase() === selected,
        }));
        const hasCustomCurrent = own.some(item => item.current);
        const builtIn = {
          id: "bundled-splash:default",
          key: "default:splash",
          name: loadingMod?.LOADING_SCREEN_DEFAULT_NAME ?? "Default.bmp",
          size: 0,
          defaultSplash: true,
          status: "original",
          fixed: true,
          waiting: false,
          current: !hasCustomCurrent,
        };
        return [...own, builtIn];
      }
      if (folder === SKINZ) {
        const selected = readSelectedCaseSkin(storage).toLowerCase();
        const bundledAvailable = Boolean(doc.getElementById("babyz-petz-case")?.textContent);
        const own = p.skins.map(item => ({
          id: "skin:" + item.key,
          key: item.key,
          name: item.name,
          size: item.size,
          skin: item,
          skinChoice: "custom:" + item.name.toLowerCase(),
          status: "own",
          waiting: false,
          current: selected === "custom:" + item.name.toLowerCase(),
        }));
        const bundled = BUNDLED_CASE_SKINS.map(item => ({
          id: "bundled-skin:" + item.id.toLowerCase(),
          key: bundledAvailable ? "bundled:" + item.id : null,
          name: item.name,
          size: item.size,
          bundledSkin: item,
          skinChoice: item.id,
          status: "original",
          fixed: true,
          waiting: false,
          current: selected === item.id.toLowerCase(),
        }));
        return [...own, ...bundled];
      }
      if (folder === PALETTES) {
        return p.palettes.map(item => ({id: "palette:" + item.key, key: item.key, name: item.name, size: item.size,
          palette: item, waiting: false, current: false}));
      }
      if (folder === TEXTURES) {
        return p.textures.map(item => ({id: "texture:" + item.key, key: item.key, name: item.name, size: item.size,
          texture: item, waiting: false, current: false}));
      }
      if (folder === RECORDS) {
        return p.records.map(({file, bytes}) => ({id: "record:" + file, key: file, name: file, size: bytes.length,
          record: bytes, waiting: false, current: false}));
      }
      if (folder === BABIES || folder === GRANDMA) {
        return p.members.filter(member => member.away === (folder === GRANDMA)).map(member => ({
          id: "baby:" + member.id, key: member.id, name: member.name, member, size: 0, waiting: false,
          current: member.current, status: member.current ? "active" : member.away ? "away" : "home",
        }));
      }
      if (folder === BOOKS) {
        return p.books.map(book => ({id: "book:" + book.name, key: book.name, name: book.name, size: 0, book,
          status: book.pages ? "kept" : "unreadable", waiting: false, current: false}));
      }
      const shown = new Set(p.books.flatMap(book => book.pages ?? []).filter(page => page.photo)
        .map(page => page.photo.key + " " + page.photo.id));
      return p.photos.map(item => ({id: "photo:" + item.key, key: item.key, name: item.name, size: item.size ?? 0, item,
        status: shown.has(item.key + " " + item.id) ? "book" : "gallery", waiting: false, current: false}));
    }
    const texts = entry => (entry.splash || entry.defaultSplash)
      ? [entry.name, t("localFiles.type.splash"), entry.size ? size(entry.size) : "",
        entry.defaultSplash ? t("localFiles.status.original") : t("localFiles.status.own")]
      : (entry.skin || entry.bundledSkin)
      ? [entry.name, t("localFiles.type.skinz"), size(entry.size),
        entry.bundledSkin ? t("localFiles.status.original") : t("localFiles.status.own")]
      : entry.palette ? [entry.name, t("localFiles.type.palettes"), size(entry.size), "Babyz"]
      : entry.texture ? [entry.name, t("localFiles.type.textures"), size(entry.size), "Babyz"] :
      entry.record ? [entry.name, "MIDI", size(entry.size), "Family Room"] : entry.member ?
      [entry.name, entry.member.native ? ".baby" : "Adoption", "",
        entry.current ? "Playing" : entry.member.away ? "Grandma's House" : "At home"] : entry.book ?
      [entry.name, "Baby Book", "", entry.book.pages ? pages(entry.book.pages.length) : "Cannot be read"] :
      [entry.name, "Photo", size(entry.size), entry.status === "book" ? "In a Baby Book" : "Picture Gallery"];

    // A book of the upload kept under its name, or under the name of the kept book it replaces. Each page takes the
    // bitmap of its file name from the upload, or the gallery's photo of that name, or none. A bitmap the gallery
    // holds under its name with another picture is kept under a free name. The photos are counted before any is kept.
    async function keepUploadedBook({book, bitmaps, named, existing, expected = null}) {
      const owner = existing ?? book.name;
      function checkBook() {
        if (book.id && !house.list().some(member => member.id === book.id && member.name === owner)) {
          throw new BabyzFileError("book", "The imported baby changed. Check its name before uploading the book again.");
        }
        if (storedBookText(storage, owner) !== expected) {
          throw new BabyzFileError("book", "This Baby Book changed. Upload the file again to replace the latest pages.");
        }
      }
      checkBook();
      const shelf = await getGallery();
      const catalog = async () => new Map((await shelf.items()).filter(item => item.kind === "photo")
        .map(item => [item.key, item]));
      const photos = await catalog();
      const reserved = new Set([...named, ...bitmaps.keys()]);
      for (const file of book.pix?.keys() ?? []) reserved.add(file);
      const chosen = new Map(), adding = [];
      // A book and BabyPix can each have their own bitmap of the same name.
      function source(page) {
        if (page.external !== undefined) return page.external;
        const file = lower(page.file);
        // A sibling book may already have put its own snapshot in the gallery,
        // even under a numbered name. Only this folder can supply a § picture.
        return page.own && (book.pix || book.separateBooks) && !bitmaps.has(file) ? null : file;
      }
      for (const page of book.pages) {
        const file = source(page);
        if (file === null || chosen.has(file)) continue;
        const bitmap = page.external ?? bitmaps.get(file);
        // In a mixed upload even a numbered gallery name could come from a different archive.
        if (!bitmap && book.mixed) continue;
        const pending = bitmap && adding.find(item => lower(item.bitmap.name) === lower(bitmap.name));
        if (pending && same(pending.bitmap.bytes, bitmap.bytes)) {
          pending.files.push(file);
          chosen.set(file, null);
          continue;
        }
        const name = bitmap ? await galleryBitmapName(bitmap, photos, load, reserved, pending) : page.file;
        const item = photos.get(lower(name));
        chosen.set(file, item && {key: item.key, id: item.id});
        if (bitmap && !item) {
          reserved.add(lower(name));
          adding.push({files: [file], bitmap, name});
        }
      }
      if (photos.size + adding.length > BABYZ_PHOTO_LIMIT) throw new BabyzFileError("full", FULL);
      checkBook();
      for (const {files, bitmap, name} of adding) {
        const kept = await shelf.keep({name, bytes: bitmap.bytes});
        for (const file of files) chosen.set(file, {key: kept.key, id: kept.id});
      }
      // Comparing or adding a bitmap can give another tab time to replace a picture.
      // Recheck the selections together before keeping the book. A name alone cannot repair a stale link.
      const current = bitmaps.size || book.pix?.size ? await catalog() : photos;
      const record = book.pages.map(page => {
        const wanted = chosen.get(source(page)), item = wanted && current.get(wanted.key);
        const photo = item && !item.damaged && item.id === wanted.id ? wanted : null;
        if (!photo && missingPhotoName(page.file)) return {photo: null, caption: page.caption, missing: page.file};
        return {photo: photo ? {...photo, own: page.own} : null, caption: page.caption};
      });
      checkBook();
      keepBook(storage, owner, record, expected);
      const missing = record.filter(page => !page.photo).length;
      const note = (book.id ? " Added to the Baby Book for " + owner + "." : "") +
        (missing ? ` ${missing === 1 ? "1 page has" : missing + " pages have"} no photo. ` +
          "Use Change Photo in the Baby Book to fill in a missing picture." : "");
      result(existing ? "replaced" : "added", book.file, t("localFiles.result." + (existing ? "replaced" : "added"),
        {name: book.file, folder: t("localFiles.folder." + BOOKS), note}), {folder: BOOKS, ready: true});
      p.folder = BOOKS;
      p.chosen = "book:" + (existing ?? book.name);
    }

    async function addFile(file, bytes, conflicts, targetFolder = p.folder) {
      if (records && /\.midi?$/i.test(file.name)) {
        addRecord(storage, file.name, bytes);
        recordsChanged();
        result("added", file.name, t("localFiles.result.added", {name: file.name, folder: t("localFiles.folder.records"),
          note: ""}), {folder: RECORDS, ready: true});
        p.folder = RECORDS;
        p.chosen = "record:" + file.name;
        return;
      }
      // The window groups equal parent paths. Separate their contents when
      // independent archives both carry a folder with that path.
      const {batch, sources} = group, archive = group.archives?.get(file);
      if (!sources.has(archive)) {
        sources.set(archive, {
          bitmaps: new Map(),
          textures: new Map(),
          palettes: new Map(),
          skins: new Map(),
          splashes: new Map(),
          books: [],
          conflicts,
        });
      }
      const given = sources.get(archive);
      if (house && BABY_FILE.test(file.name)) {
        const compiled = (!/\.babyz\.json$/i.test(file.name) && (/\.baby\.json$/i.test(file.name) || isReframedBabySaveBytes(bytes)))
          ? compileReframedBabyToBinary(bytes)
          : bytes;
        if (hasTextures && /\.(?:baby|baby\.json)$/i.test(file.name)) {
          for (const stem of babySaveTextureStems(compiled)) {
            group.textureStems.add(stem);
            batch?.textureStems?.add(stem);
          }
        }
        // Prefer the baby's original name over a renamed download. Leave a
        // failed read or cancellation in the batch to protect a resident's book.
        const source = batch?.babies.find(item => item.input ? item.input === file : !item.seen && item.file === file.name);
        if (source) source.seen = true;
        const added = await house.add(new File([bytes], file.name), name => {
          if (source && name) source.original = name;
        });
        if (source) source.added = added;
        if (!added) {
          result("kept", file.name, file.name + ": import cancelled.", {folder: BABIES});
          return;
        }
        result("added", file.name, file.name + ": added " + added.name + " to Babyz.", {folder: BABIES, ready: true});
        p.folder = BABIES;
        p.chosen = "baby:" + added.id;
        return;
      }
      if (/\.babybook$/i.test(file.name)) {
        if (!books) throw new BabyzFileError("book", NO_BOOK);
        const name = babyBookName(file.name), pages = readBabyBook(bytes), pix = batch?.pix?.books.get(file);
        if (pix) {
          for (const page of pages) {
            if (page.own || !/(?:^|[\\/])BabyPix[\\/][^\\/]+$/i.test(page.reference)) continue;
            page.external = pix.get(lower(page.file)) ?? null;
            if (page.external) page.external.used = true;
          }
        }
        given.books.push({file: file.name, name, pages, pix, archive, mixed: group.mixed, separateBooks: group.separateBooks});
        return;
      }
      if (hasSplash && targetFolder === SPLASH && !group.hasBooks) {
        const mod = await getLoadingMod();
        const prepared = await mod.prepareLoadingScreenUpload(file.name, bytes);
        photoName(prepared.name);
        const key = lower(prepared.name);
        if (given.splashes.has(key)) {
          const previous = given.splashes.get(key);
          if (previous && same(previous.bytes, prepared.bytes)) return;
          given.splashes.set(key, null);
          throw new BabyzFileError("duplicate", "Two different loading screens have this name. Upload them separately.");
        }
        given.splashes.set(key, prepared);
        return;
      }
      if (hasSkins && targetFolder === SKINZ && !group.hasBooks) {
        const prepared = await prepareSkinUpload(file.name, bytes, {load});
        const key = lower(prepared.name);
        if (given.skins.has(key)) {
          const previous = given.skins.get(key);
          if (previous && same(previous.bytes, prepared.bytes)) return;
          given.skins.set(key, null);
          throw new BabyzFileError("duplicate", "Two different Case skins have this name. Upload them separately.");
        }
        given.skins.set(key, prepared);
        return;
      }
      if (hasTextures && (/\.(?:palette\.json|act)$/i.test(file.name) ||
          (targetFolder === PALETTES && !group.hasBooks && /\.(?:bmp|json)$/i.test(file.name)))) {
        const paletteMod = await getPaletteMod();
        let outName = file.name, outBytes = bytes;
        try {
          if (/\.act$/i.test(file.name) && (bytes.length === 768 || bytes.length === 772)) {
            const stem = file.name.replace(/\.act$/i, "");
            outName = stem + ".palette.json";
            paletteMod.paletteFileName(outName);
            outBytes = paletteMod.writeReframedPaletteJson(paletteMod.readActPalette(bytes), {name: stem});
          } else if (paletteMod.isReframedPaletteJsonBytes(bytes)) {
            outName = /\.palette\.json$/i.test(file.name) ? file.name : file.name.replace(/\.json$/i, "") + ".palette.json";
            paletteMod.paletteFileName(outName);
            paletteMod.readPaletteFile(bytes);
          } else {
            paletteMod.paletteFileName(file.name);
            paletteMod.readPaletteFile(bytes);
          }
        } catch {
          throw new BabyzFileError("palette",
            "Use a Reframed .palette.json file, an 8-bit 256-colour Windows BMP, or a 256-colour .act palette.");
        }
        const key = lower(outName);
        if (given.palettes.has(key)) {
          const previous = given.palettes.get(key);
          if (previous && same(previous.bytes, outBytes)) return;
          given.palettes.set(key, null);
          throw new BabyzFileError("duplicate", "Two different palettes have this name. Upload them separately.");
        }
        given.palettes.set(key, {name: outName, bytes: outBytes});
        return;
      }
      if (!/\.bmp$/i.test(file.name)) throw new BabyzFileError("kind",
        (house ? "Choose a .baby or .babyz.json file. " : "") + KIND +
        (hasTextures ? " Textures takes .bmp files, and Palettes takes .palette.json, .bmp or .act files." : "") +
        (hasSkins ? " Open Skinz to add an 800 × 600 .bmp or .png Case skin." : "") +
        (hasSplash ? " Open Loading Screen to add a .bmp, .png or .jxl loading picture." : "") +
        (records ? " Records takes MIDI files (.mid or .midi)." : ""));
      photoName(file.name);
      if (hasTextures && targetFolder === TEXTURES && !group.hasBooks) {
        checkTextureBitmap(bytes);
        const key = lower(file.name);
        if (given.textures.has(key)) {
          const previous = given.textures.get(key);
          if (previous && same(previous.bytes, bytes)) return;
          given.textures.set(key, null);
          throw new BabyzFileError("duplicate", "Two different textures have this name. Upload them separately.");
        }
        given.textures.set(key, {name: file.name, bytes});
        return;
      }
      let photoError = null;
      try {
        checkBitmap(bytes);
      } catch (error) {
        if (hasTextures && (group.hasBabies || batch?.babies.length)) {
          checkTextureBitmap(bytes);
          photoError = error;
        } else {
          throw error;
        }
      }
      const external = batch?.pix?.pictures.get(file);
      if (external?.used) {
        if (photoError) throw photoError;
        if (external.duplicate) throw new BabyzFileError("duplicate", "More than one BabyPix photo has this name.");
        external.bytes = bytes;
        return;
      }
      const key = lower(file.name);
      if (given.bitmaps.has(key)) {
        const previous = given.bitmaps.get(key);
        if (previous && same(previous.bytes, bytes)) return;
        given.bitmaps.set(key, null);
        throw new BabyzFileError("duplicate", "Two different pictures have this name. Upload them separately.");
      }
      given.bitmaps.set(key, {name: file.name, bytes, photoError});
    }
    async function addTextures(texturesMap, conflicts, selectFolder = true) {
      if (!textureStore || !texturesMap?.size) return;
      let store = await textureStore.open({create: false});
      let changed = false;
      try {
        const existingByKey = new Map(
          (store ? await store.list() : [])
            .filter(row => row.folder === TEXTURES)
            .map(row => [row.key, row]),
        );
        for (const [key, bitmap] of texturesMap) {
          if (!bitmap) continue;
          try {
            checkTextureBitmap(bitmap.bytes);
            const storeKey = TEXTURES + "\\" + key;
            const existing = existingByKey.get(storeKey);
            if (existing && store) {
              const current = await store.read(existing.key);
              if (current && same(current.bytes, bitmap.bytes)) {
                result("kept", bitmap.name, `${bitmap.name}: Textures already keeps this bitmap.`,
                  {folder: TEXTURES});
                continue;
              }
              conflicts.push({
                found: {kind: "texture", name: bitmap.name, bytes: bitmap.bytes, item: existing},
                key: existing.key,
                mine: true,
                game: false,
              });
              continue;
            }
            if (!store) store = await textureStore.open({create: true});
            const now = Math.trunc(Date.now() / 1000);
            const kept = await store.put({
              folder: TEXTURES,
              name: bitmap.name,
              bytes: bitmap.bytes,
              stat: {mtime: now, ctime: now},
            });
            existingByKey.set(kept.key, kept);
            changed = true;
            result("added", kept.name, t("localFiles.result.added", {
              name: kept.name,
              folder: t("localFiles.folder." + TEXTURES),
              note: "",
            }), {folder: TEXTURES, ready: true});
            if (selectFolder) {
              p.folder = TEXTURES;
              p.chosen = "texture:" + kept.key;
            }
          } catch (error) {
            refusedLine(bitmap.name, error);
          }
        }
      } finally {
        store?.close();
      }
      if (changed) await notifyTexturesChanged();
    }
    async function addPalettes(palettesMap, conflicts, selectFolder = true) {
      if (!textureStore || !palettesMap?.size) return;
      let store = await textureStore.open({create: false});
      let changed = false;
      try {
        const existingByKey = new Map(
          (store ? await store.list() : [])
            .filter(row => row.folder === PALETTES)
            .map(row => [row.key, row]),
        );
        for (const [key, item] of palettesMap) {
          if (!item) continue;
          try {
            const storeKey = PALETTES + "\\" + key;
            const existing = existingByKey.get(storeKey);
            if (existing && store) {
              const current = await store.read(existing.key);
              if (current && same(current.bytes, item.bytes)) {
                result("kept", item.name, `${item.name}: Palettes already keeps this palette.`,
                  {folder: PALETTES});
                continue;
              }
              conflicts.push({
                found: {kind: "palette", name: item.name, bytes: item.bytes, item: existing},
                key: existing.key,
                mine: true,
                game: false,
              });
              continue;
            }
            if (!store) store = await textureStore.open({create: true});
            const now = Math.trunc(Date.now() / 1000);
            const kept = await store.put({
              folder: PALETTES,
              name: item.name,
              bytes: item.bytes,
              stat: {mtime: now, ctime: now},
            });
            existingByKey.set(kept.key, kept);
            changed = true;
            result("added", kept.name, t("localFiles.result.added", {
              name: kept.name,
              folder: t("localFiles.folder." + PALETTES),
              note: "",
            }), {folder: PALETTES, ready: true});
            if (selectFolder) {
              p.folder = PALETTES;
              p.chosen = "palette:" + kept.key;
            }
          } catch (error) {
            refusedLine(item.name, error);
          }
        }
      } finally {
        store?.close();
      }
      if (changed) await notifyPalettesChanged();
    }
    async function addSkins(skinsMap, conflicts, selectFolder = true) {
      if (!skinStore || !skinsMap?.size) return;
      let store = await skinStore.open({create: false});
      let changed = false;
      try {
        const existingByKey = new Map(
          (store ? await store.list() : [])
            .filter(row => row.folder === SKINZ)
            .map(row => [row.key, row]),
        );
        for (const [key, skin] of skinsMap) {
          if (!skin) continue;
          try {
            const storeKey = SKINZ + "\\" + key;
            const existing = existingByKey.get(storeKey);
            if (existing && store) {
              const current = await store.read(existing.key);
              if (current && same(current.bytes, skin.bytes)) {
                result("kept", skin.name, `${skin.name}: Skinz already keeps this Case skin.`, {folder: SKINZ});
                continue;
              }
              conflicts.push({
                found: {kind: "skin", name: skin.name, bytes: skin.bytes, converted: skin.converted, item: existing},
                key: existing.key,
                mine: true,
                game: false,
              });
              continue;
            }
            if (!store) store = await skinStore.open({create: true});
            const now = Math.trunc(Date.now() / 1000);
            const kept = await store.put({
              folder: SKINZ,
              name: skin.name,
              bytes: skin.bytes,
              stat: {mtime: now, ctime: now},
            });
            existingByKey.set(kept.key, kept);
            changed = true;
            const note = skin.converted ? " Converted from PNG to 24-bit BMP." : "";
            result("added", kept.name, t("localFiles.result.added", {
              name: kept.name,
              folder: t("localFiles.folder." + SKINZ),
              note,
            }), {folder: SKINZ, ready: true});
            if (selectFolder) {
              p.folder = SKINZ;
              p.chosen = "skin:" + kept.key;
            }
          } catch (error) {
            refusedLine(skin.name, error);
          }
        }
      } finally {
        store?.close();
      }
      if (changed) notifySkinsChanged();
    }
    async function addSplashes(splashesMap, conflicts, selectFolder = true) {
      if (!splashStore || !splashesMap?.size) return;
      const mod = await getLoadingMod();
      let store = await splashStore.open({create: false});
      try {
        const existingByKey = new Map(
          (store ? await store.list() : [])
            .filter(row => row.folder === SPLASH)
            .map(row => [row.key, row]),
        );
        for (const [key, item] of splashesMap) {
          if (!item) continue;
          try {
            const storeKey = SPLASH + "\\" + key;
            const existing = existingByKey.get(storeKey);
            if (existing && store) {
              const current = await store.read(existing.key);
              if (current && same(current.bytes, item.bytes)) {
                mod.writeSelectedLoadingScreen(storage, mod.BABYZ_LOADING_PICTURE_KEY, existing.name);
                await mod.cacheCustomLoadingScreen(doc.defaultView ?? globalThis, "babyz", existing.name, item.bytes);
                result("kept", item.name, `${item.name}: Loading Screen already keeps this picture.`, {folder: SPLASH});
                continue;
              }
              conflicts.push({
                found: {kind: "splash", name: item.name, bytes: item.bytes, converted: item.converted, item: existing},
                key: existing.key,
                mine: true,
                game: false,
              });
              continue;
            }
            if (!store) store = await splashStore.open({create: true});
            const now = Math.trunc(Date.now() / 1000);
            const kept = await store.put({
              folder: SPLASH,
              name: item.name,
              bytes: item.bytes,
              stat: {mtime: now, ctime: now},
            });
            existingByKey.set(kept.key, kept);
            mod.writeSelectedLoadingScreen(storage, mod.BABYZ_LOADING_PICTURE_KEY, kept.name);
            await mod.cacheCustomLoadingScreen(doc.defaultView ?? globalThis, "babyz", kept.name, item.bytes);
            const note = (item.converted ? t("localFiles.note.convertedSplash") : "") + t("localFiles.note.splashReady");
            result("added", kept.name, t("localFiles.result.added", {
              name: kept.name,
              folder: t("localFiles.folder." + SPLASH),
              note,
            }), {folder: SPLASH, ready: true});
            if (selectFolder) {
              p.folder = SPLASH;
              p.chosen = "splash:" + kept.key;
            }
          } catch (error) {
            refusedLine(item.name, error);
          }
        }
      } finally {
        store?.close();
      }
    }
    const protectedPhoto = item => item.favorite || item.label || snapshotInUse(storage, item);
    // The bitmaps that no book of the upload names are photos of their own; then the books.
    async function addPhotos(bitmaps, named, conflicts, reserved) {
      let shelf = null, photos;
      for (const file of named) reserved.add(file);
      for (const [file, bitmap] of bitmaps) {
        if (!bitmap || named.has(file)) continue;
        try {
          if (bitmap.photoError) throw bitmap.photoError;
          if (!shelf) {
            shelf = await getGallery();
            photos = new Map((await shelf.items()).filter(item => item.kind === "photo").map(item => [item.key, item]));
          }
          const item = photos.get(file);
          let name = bitmap.name;
          if (item) {
            if (same(await shelf.file(item), bitmap.bytes)) {
              result("kept", bitmap.name, `${bitmap.name}: the Picture Gallery already keeps this photo.`,
                {folder: PHOTOS});
              continue;
            }
            if (!protectedPhoto(item)) {
              conflicts.push({found: {kind: "photo", name, bytes: bitmap.bytes, item}, key: item.key,
                mine: true, game: false});
              continue;
            }
            name = await galleryBitmapName(bitmap, photos, load, reserved);
            const copy = photos.get(lower(name));
            if (copy) {
              result("kept", bitmap.name, `${bitmap.name}: the Picture Gallery already keeps this photo as ${copy.name}.`,
                {folder: PHOTOS});
              continue;
            }
          }
          if (photos.size >= BABYZ_PHOTO_LIMIT) throw new BabyzFileError("full", FULL);
          const kept = await shelf.keep({name, bytes: bitmap.bytes});
          photos.set(kept.key, kept);
          const note = item ? ` Kept the original ${item.name}.` : "";
          result("added", kept.name, t("localFiles.result.added", {name: kept.name,
            folder: t("localFiles.folder." + PHOTOS), note}), {folder: PHOTOS, ready: true});
          p.folder = PHOTOS;
          p.chosen = "photo:" + kept.key;
        } catch (error) {
          refusedLine(bitmap.name, error);
        }
      }
    }
    async function addEnd() {
      const {batch, sources, reserved, left, textureStems: groupTextureStems, hasBabies} = group;
      group = null;
      for (const {textures: directTextures, palettes: directPalettes, skins: directSkins, splashes: directSplashes, conflicts} of sources.values()) {
        if (directTextures?.size) await addTextures(directTextures, conflicts, !hasBabies);
        if (directPalettes?.size) await addPalettes(directPalettes, conflicts, !hasBabies);
        if (directSkins?.size) await addSkins(directSkins, conflicts, !hasBabies);
        if (directSplashes?.size) await addSplashes(directSplashes, conflicts, !hasBabies);
      }
      const deferForBabies = Boolean(hasTextures && batch?.babies.length);
      if (deferForBabies) {
        for (const sourceGroup of sources.values()) batch.pendingGroups.push(sourceGroup);
        if (left) return;
      }
      const groupsToCommit = deferForBabies ? batch.pendingGroups : [...sources.values()];
      const activeTextureStems = batch?.textureStems ?? groupTextureStems;
      let pending = [];
      for (const {books, bitmaps, conflicts} of groupsToCommit) {
        const named = new Set(books.flatMap(book => book.pages.filter(page => page.external === undefined)
          .map(page => lower(page.file))));
        if (hasTextures && activeTextureStems?.size && bitmaps.size) {
          const companionTextures = new Map();
          const remainingPhotos = new Map();
          for (const [key, bitmap] of bitmaps) {
            if (bitmap && !named.has(key) && activeTextureStems.has(textureStem(bitmap.name))) {
              companionTextures.set(key, bitmap);
            } else {
              remainingPhotos.set(key, bitmap);
            }
          }
          if (companionTextures.size) await addTextures(companionTextures, conflicts, false);
          await addPhotos(remainingPhotos, named, conflicts, reserved);
        } else {
          await addPhotos(bitmaps, named, conflicts, reserved);
        }
        for (const book of books) pending.push({book, bitmaps, named, conflicts});
      }
      if (batch) {
        batch.books.push(...pending);
        if (left) return;
        pending = batch.books;
      }
      for (const {book: incoming, bitmaps, named, conflicts} of pending) {
        try {
          const ambiguous = incoming.pages.find(page => page.external === undefined ?
            bitmaps.get(lower(page.file)) === null : page.external && !page.external.bytes);
          if (ambiguous) {
            throw new BabyzFileError("duplicate", "Upload this book with only one picture named " + ambiguous.file + ".");
          }
          const book = matchBook(incoming, batch);
          if (!book) {
            result("kept", incoming.file, incoming.file + ": book import cancelled.", {folder: BOOKS});
            continue;
          }
          const existing = book.id ? undefined : keptBooks().find(name => lower(name) === lower(book.name));
          if (existing === undefined) await keepUploadedBook({book, bitmaps, named});
          else conflicts.push({found: {kind: "book", name: book.file, book, bitmaps, named, existing,
            expected: storedBookText(storage, existing)}, key: existing, mine: true, game: false});
        } catch (error) {
          refusedLine(incoming.file, error);
        }
      }
    }
    // Replace was answered: a photo takes the place of the gallery's of its name, a book that of the kept book,
    // and a texture that of the stored texture bitmap.
    async function keep(found) {
      if (found.kind === "book") return keepUploadedBook(found);
      if (found.kind === "splash") {
        const mod = await getLoadingMod();
        const store = await splashStore.open({create: true});
        let kept;
        try {
          const current = await store.read(found.item.key);
          if (!current || current.id !== found.item.id) {
            throw new BabyzFileError("changed", "The loading screen changed in another tab. Upload the file again.");
          }
          const now = Math.trunc(Date.now() / 1000);
          kept = await store.put({
            folder: SPLASH,
            name: found.item.name,
            bytes: found.bytes,
            stat: {mtime: now, ctime: current.stat.ctime},
            replace: true,
          });
        } finally {
          store.close();
        }
        mod.writeSelectedLoadingScreen(storage, mod.BABYZ_LOADING_PICTURE_KEY, kept.name);
        await mod.cacheCustomLoadingScreen(doc.defaultView ?? globalThis, "babyz", kept.name, found.bytes);
        const note = (found.converted ? t("localFiles.note.convertedSplash") : "") + t("localFiles.note.splashReady");
        result("replaced", found.name, t("localFiles.result.replaced", {name: found.name,
          folder: t("localFiles.folder." + SPLASH), note}), {folder: SPLASH, ready: true});
        p.folder = SPLASH;
        p.chosen = "splash:" + kept.key;
        return;
      }
      if (found.kind === "skin") {
        const store = await skinStore.open({create: true});
        let kept;
        try {
          const current = await store.read(found.item.key);
          if (!current || current.id !== found.item.id) {
            throw new BabyzFileError("changed", "The Case skin changed in another tab. Upload the file again.");
          }
          const now = Math.trunc(Date.now() / 1000);
          kept = await store.put({
            folder: SKINZ,
            name: found.item.name,
            bytes: found.bytes,
            stat: {mtime: now, ctime: current.stat.ctime},
            replace: true,
          });
        } finally {
          store.close();
        }
        notifySkinsChanged();
        const note = found.converted ? " Converted from PNG to 24-bit BMP." : "";
        result("replaced", found.name, t("localFiles.result.replaced", {name: found.name,
          folder: t("localFiles.folder." + SKINZ), note}), {folder: SKINZ, ready: true});
        p.folder = SKINZ;
        p.chosen = "skin:" + kept.key;
        return;
      }
      if (found.kind === "palette") {
        const store = await textureStore.open({create: true});
        let kept;
        try {
          const current = await store.read(found.item.key);
          if (!current || current.id !== found.item.id) {
            throw new BabyzFileError("changed", "The palette changed in another tab. Upload the file again.");
          }
          const now = Math.trunc(Date.now() / 1000);
          kept = await store.put({
            folder: PALETTES,
            name: found.item.name,
            bytes: found.bytes,
            stat: {mtime: now, ctime: current.stat.ctime},
            replace: true,
          });
        } finally {
          store.close();
        }
        await notifyPalettesChanged();
        result("replaced", found.name, t("localFiles.result.replaced", {name: found.name,
          folder: t("localFiles.folder." + PALETTES), note: ""}), {folder: PALETTES, ready: true});
        p.folder = PALETTES;
        p.chosen = "palette:" + kept.key;
        return;
      }
      if (found.kind === "texture") {
        const store = await textureStore.open({create: true});
        let kept;
        try {
          const current = await store.read(found.item.key);
          if (!current || current.id !== found.item.id) {
            throw new BabyzFileError("changed", "The texture changed in another tab. Upload the file again.");
          }
          const now = Math.trunc(Date.now() / 1000);
          kept = await store.put({
            folder: TEXTURES,
            name: found.item.name,
            bytes: found.bytes,
            stat: {mtime: now, ctime: current.stat.ctime},
            replace: true,
          });
        } finally {
          store.close();
        }
        await notifyTexturesChanged();
        result("replaced", found.name, t("localFiles.result.replaced", {name: found.name,
          folder: t("localFiles.folder." + TEXTURES), note: ""}), {folder: TEXTURES, ready: true});
        p.folder = TEXTURES;
        p.chosen = "texture:" + kept.key;
        return;
      }
      const shelf = await getGallery();
      // A new link or a gallery edit leaves the photo's content ID unchanged.
      const current = (await shelf.items()).find(item => item.key === found.item.key);
      if (!current || current.id !== found.item.id || protectedPhoto(current)) {
        throw new BabyzFileError("changed", "The photo changed or is now in use. Upload the file again.");
      }
      const kept = await shelf.keep({name: found.item.name, bytes: found.bytes, expectedId: found.item.id});
      result("replaced", found.name, t("localFiles.result.replaced", {name: found.name,
        folder: t("localFiles.folder." + PHOTOS), note: ""}), {folder: PHOTOS, ready: true});
      p.folder = PHOTOS;
      p.chosen = "photo:" + kept.key;
    }
    function replaceQuestion({conflicts}) {
      const photos = conflicts.filter(({found}) => found.kind === "photo").map(({found}) => found.name);
      const kept = conflicts.filter(({found}) => found.kind === "book").map(({found}) => found.existing);
      const texNames = conflicts.filter(({found}) => found.kind === "texture").map(({found}) => found.name);
      const palNames = conflicts.filter(({found}) => found.kind === "palette").map(({found}) => found.name);
      const skinNames = conflicts.filter(({found}) => found.kind === "skin").map(({found}) => found.name);
      const splashNames = conflicts.filter(({found}) => found.kind === "splash").map(({found}) => found.name);
      return [
        photos.length ? `The Picture Gallery already keeps another photo named ${i18n.list(photos)}. Replace it with the file?` : "",
        kept.length ? `There is already a Baby Book for ${i18n.list(kept)}. Replace its pages with the file's?` : "",
        texNames.length ? `Textures already keeps another bitmap named ${i18n.list(texNames)}. Replace it with the file?` : "",
        palNames.length ? `Palettes already keeps another palette named ${i18n.list(palNames)}. Replace it with the file?` : "",
        skinNames.length ? `Skinz already keeps another Case skin named ${i18n.list(skinNames)}. Replace it with the file?` : "",
        splashNames.length ? `Loading Screen already keeps another picture named ${i18n.list(splashNames)}. Replace it with the file?` : "",
      ].filter(Boolean).join("\n");
    }
    async function read(entry) {
      if (entry.defaultSplash) {
        const mod = await getLoadingMod();
        const bytes = await mod.readBundledLoadingScreenBmp("/babyz/loading.jxl", {view: doc.defaultView ?? globalThis});
        return {name: mod.LOADING_SCREEN_DEFAULT_NAME, bytes};
      }
      if (entry.splash) {
        const store = await splashStore.open({create: false});
        try {
          const file = store && await store.read(entry.splash.key);
          if (!file) throw new BabyzFileError("missing", "That loading screen is no longer kept in this browser.");
          return {name: file.name, bytes: file.bytes};
        } finally {
          store?.close();
        }
      }
      if (entry.bundledSkin) {
        const bytes = await readBundledCaseSkinBmp(doc, entry.bundledSkin.id, {load});
        return {name: entry.bundledSkin.name, bytes};
      }
      if (entry.skin) {
        const store = await skinStore.open({create: false});
        try {
          const file = store && await store.read(entry.skin.key);
          if (!file) throw new BabyzFileError("missing", "That Case skin is no longer kept in this browser.");
          return {name: file.name, bytes: file.bytes};
        } finally {
          store?.close();
        }
      }
      if (entry.palette) {
        const store = await textureStore.open({create: false});
        try {
          const file = store && await store.read(entry.palette.key);
          if (!file) throw new BabyzFileError("missing", "That palette is no longer kept in this browser.");
          return {name: file.name, bytes: file.bytes};
        } finally {
          store?.close();
        }
      }
      if (entry.texture) {
        const store = await textureStore.open({create: false});
        try {
          const file = store && await store.read(entry.texture.key);
          if (!file) throw new BabyzFileError("missing", "That texture is no longer kept in this browser.");
          return {name: file.name, bytes: file.bytes};
        } finally {
          store?.close();
        }
      }
      if (entry.record) return {name: entry.name, bytes: entry.record};
      if (entry.member) {
        const {file, done} = house.read(entry.member);
        return {name: file.name, bytes: new Uint8Array(await file.arrayBuffer()), done};
      }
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
    function selectSkin(entry) {
      if (!entry || p.folder !== SKINZ || (!entry.skin && !entry.bundledSkin)) return false;
      writeSelectedCaseSkin(storage, entry.skinChoice);
      notifySkinsChanged();
      message(entry.name + " is selected for the Carrying Case.");
      render();
      return true;
    }
    async function selectSplash(entry) {
      if (!entry || p.folder !== SPLASH || (!entry.splash && !entry.defaultSplash)) return false;
      if (entry.current) {
        message(t("localFiles.splashKeep"));
        return true;
      }
      const mod = await getLoadingMod();
      if (entry.defaultSplash) {
        mod.writeSelectedLoadingScreen(storage, mod.BABYZ_LOADING_PICTURE_KEY, null);
        await mod.clearCustomLoadingScreenCache(doc.defaultView ?? globalThis, "babyz");
        message(t("localFiles.done.splashDefault"));
        render();
        return true;
      }
      const store = await splashStore.open({create: false});
      let file = null;
      try {
        file = store && await store.read(entry.splash.key);
      } finally {
        store?.close();
      }
      if (!file) {
        message(t("localFiles.refused.missing"));
        return true;
      }
      mod.writeSelectedLoadingScreen(storage, mod.BABYZ_LOADING_PICTURE_KEY, file.name);
      await mod.cacheCustomLoadingScreen(doc.defaultView ?? globalThis, "babyz", file.name, file.bytes);
      message(t("localFiles.done.splashUsed", {name: file.name}));
      render();
      return true;
    }
    return {entries, texts, addFile, addEnd, keep, replaceQuestion, read, refresh,
      prepareFolders: rows => {
        const pix = books && babyPixFolders(rows);
        folders = rows.length ? upload(rows.map(row => row.file.name), pix, rows) : undefined;
      },
      addBegin: names => {
        const given = folders ?? upload(names);
        given.left -= names.length;
        if (!given.left) folders = undefined;
        group = {sources: new Map(), ...given};
      },
      count: folder => folder.id === PHOTOS ? p.photos.length : folder.id === BOOKS ? p.books.length :
        folder.id === TEXTURES ? p.textures.length : folder.id === PALETTES ? p.palettes.length :
        folder.id === SKINZ ? p.skins.length : folder.id === SPLASH ? p.splashes.length : entries(folder.id).length,
      check: entry => p.folder === SKINZ && (entry.skin || entry.bundledSkin) ? entry.current === true
        : p.folder === SPLASH && (entry.splash || entry.defaultSplash) ? entry.current === true
        : null,
      pressed: (entry, {boxed, twice}) => {
        if (p.folder === SKINZ && (boxed || twice)) {
          p.clicked = null;
          selectSkin(entry);
        } else if (p.folder === SPLASH && (boxed || twice)) {
          p.clicked = null;
          void selectSplash(entry);
        }
      },
      space: entry => p.folder === SPLASH ? (void selectSplash(entry), true) : selectSkin(entry),
      statusColumn: folder => folder === BOOKS ? "babyz.localFiles.column.pages"
        : (folder === SKINZ || folder === SPLASH) ? "localFiles.column.status" : "localFiles.column.where",
      renames: () => false,
      deletes: folder => folder === RECORDS || (hasTextures && (folder === TEXTURES || folder === PALETTES)) ||
        (hasSkins && folder === SKINZ) || (hasSplash && folder === SPLASH),
      deleteQuestion: ({entry}) => entry.splash
        ? "Delete " + entry.name + " from Loading Screen?" +
          (entry.current ? " The built-in loading screen will return." : "")
        : entry.skin
        ? "Delete " + entry.name + " from Skinz?" +
          (entry.current ? " The Carrying Case will return to Default.bmp." : "")
        : entry.palette
          ? "Delete " + entry.name + " from Palettes?"
          : entry.texture
            ? "Delete " + entry.name + " from Textures? Babies that use this texture will draw without it."
            : "Delete " + entry.name + " and remove its records from the house?",
      async remove({entry}) {
        if (entry.splash) {
          const mod = await getLoadingMod();
          const store = await splashStore.open({create: false});
          try {
            if (!store) throw new BabyzFileError("missing", "That loading screen was already removed.");
            await store.remove(entry.splash.key, entry.splash.id);
          } finally {
            store?.close();
          }
          if ((mod.readSelectedLoadingScreen(storage, mod.BABYZ_LOADING_PICTURE_KEY) ?? "").toLowerCase() === entry.name.toLowerCase()) {
            mod.writeSelectedLoadingScreen(storage, mod.BABYZ_LOADING_PICTURE_KEY, null);
            await mod.clearCustomLoadingScreenCache(doc.defaultView ?? globalThis, "babyz");
          }
          return entry.name + " was removed from Loading Screen.";
        }
        if (entry.skin) {
          const store = await skinStore.open({create: false});
          try {
            if (!store) throw new BabyzFileError("missing", "That Case skin was already removed.");
            await store.remove(entry.skin.key, entry.skin.id);
          } finally {
            store?.close();
          }
          if (readSelectedCaseSkin(storage).toLowerCase() === "custom:" + entry.name.toLowerCase()) {
            writeSelectedCaseSkin(storage, "Default");
          }
          notifySkinsChanged();
          return entry.name + " was removed from Skinz.";
        }
        if (entry.palette) {
          const store = await textureStore.open({create: false});
          try {
            if (!store) throw new BabyzFileError("missing", "That palette was already removed.");
            await store.remove(entry.palette.key, entry.palette.id);
          } finally {
            store?.close();
          }
          await notifyPalettesChanged();
          return entry.name + " was removed from Palettes.";
        }
        if (entry.texture) {
          const store = await textureStore.open({create: false});
          try {
            if (!store) throw new BabyzFileError("missing", "That texture was already removed.");
            await store.remove(entry.texture.key, entry.texture.id);
          } finally {
            store?.close();
          }
          await notifyTexturesChanged();
          return entry.name + " was removed from Textures.";
        }
        removeRecord(storage, entry.name, entry.record);
        recordsChanged();
        return entry.name + " was removed from the house.";
      },
      keyRefused(entry, key) {
        if (key === "Enter" && entry.key) return false;
        if ((entry.record || entry.texture || entry.palette || entry.skin || entry.splash) && key === "Delete") return false;
        if (entry.defaultSplash) {
          message(t("localFiles.readonlySplash"));
          return true;
        }
        if (entry.splash) {
          message("To rename a loading screen, download it, change the filename and upload it again.");
          return true;
        }
        if (entry.bundledSkin) {
          message(key === "Enter"
            ? "Start the house to download a built-in Case skin."
            : "Built-in Case skins cannot be renamed or deleted.");
          return true;
        }
        if (entry.skin) {
          message("To rename a Case skin, download it, change the filename and upload it again.");
          return true;
        }
        if (entry.palette) {
          message("To rename a palette, download it, change the filename and upload it again.");
          return true;
        }
        if (entry.texture) {
          message("To rename a texture, download it, change the filename and upload it again.");
          return true;
        }
        if (entry.record) {
          message("To rename a record, download it, change the filename and upload it again.");
          return true;
        }
        message(entry.member ? "Use the Babyz menu to manage your household." : entry.book ? BOOK_ACTIONS : PHOTO_ACTIONS);
        return true;
      },
      usage: () => `The Picture Gallery keeps ${p.photos.length} of its ${BABYZ_PHOTO_LIMIT} photos.`};
  };

  const folderActions = house ? [BABIES, GRANDMA].map(folder => ({
    folder, label: folder === BABIES ? "Switch Baby" : "Bring Home",
    allowed: entry => entry?.member && !entry.current,
    open: (_, {entry, run}) => run(() => house.play(entry.member)),
  })) : [];
  if (doc.getElementById("babyz-photo-frame") && doc.getElementById("house-camera-button") &&
      doc.getElementById("house-controls")) {
    folderActions.push({
      folder: PHOTOS, label: "Put in new picture frame",
      allowed: entry => canFramePhoto(entry?.item),
      open: (_, {entry, run, alive}) => run(async () => {
        const scene = frameScene(doc), {item} = entry;
        // A gallery read checks the file and the selected content ID. The room and
        // the gallery can both change while the bitmap is being unpacked.
        const shelf = await getGallery();
        const bytes = await shelf.file(item);
        if (item.format === "bmp") checkBitmap(bytes);
        const current = (await shelf.items()).find(row => row.key === item.key);
        if (!alive()) return;
        if (!canFramePhoto(current) || current.id !== item.id) {
          return "The photo changed. Choose a photo again.";
        }
        if (!scene || frameScene(doc) !== scene) return "The room changed. Try again in the room you want.";
        return frameGalleryPhoto(doc, scene, item) || "The photo is in a new Red Picture Frame in this room.";
      }),
    });
  }

  if (hasSkins) {
    folderActions.push({
      folder: SKINZ,
      label: "Button Colors...",
      allowed: () => Boolean(storage && openColorPicker && panelI18n),
      open: buttonEl => {
        const setting = createBabyzCaseButtonColors(storage, () => {
          const EventCtor = doc.defaultView?.Event ?? Event;
          doc.dispatchEvent?.(new EventCtor("babyz-case-colors-changed"));
        });
        openColorPicker?.(buttonEl, setting, panelI18n.t, null);
      },
    });
  }

  let panel = null, loading = null, wantOpen = false;
  const close = () => {
    wantOpen = false;
    panel?.close?.();
  };
  const open = () => {
    wantOpen = true;
    if (panel) {
      if (!panel.isOpen) void panel.open();
      return;
    }
    if (loading) return;
    loading = Promise.all([
      load("browser-local-files-window.js"),
      load("browser-i18n.js"),
      load("browser-file-manager-folders.js"),
      hasSkins ? load("browser-case-color-picker.js") : Promise.resolve(null),
      hasSplash ? load("browser-loading-picture.js").catch(() => null) : Promise.resolve(null),
    ]).then(
      ([{createLocalFilesWindow}, {createBrowserI18n}, {createFileManagerFolders}, colorPickerMod, loadedPictureMod]) => {
        if (loadedPictureMod) loadingMod = loadedPictureMod;
        openColorPicker = colorPickerMod?.openCaseTextColorPicker ?? null;
        const baseI18n = createBrowserI18n();
        const i18n = {
          ...baseI18n,
          t: (key, params) => baseI18n.t(
            key === "localFiles.note.textures" ? "babyz.localFiles.note.textures"
              : key === "localFiles.works.textures" ? "babyz.localFiles.works.textures"
              : key === "localFiles.note.palettes" ? "babyz.localFiles.note.palettes"
              : key === "localFiles.works.palettes" ? "babyz.localFiles.works.palettes"
              : key,
            params,
          ),
        };
        panelI18n = i18n;
        panel = createLocalFilesWindow({container: layer, tree: createFileManagerFolders({storage, game: "babyz"}),
          folders: [...house ? [{id: BABIES, accepts: true}, {id: GRANDMA, accepts: true, uploads: false}] : [],
            {id: PHOTOS, accepts: true}, ...books ? [{id: BOOKS, accepts: true}] : [],
            ...records ? [{id: RECORDS, accepts: true}] : [],
            ...hasTextures ? [{id: TEXTURES, accepts: true}, {id: PALETTES, accepts: true}] : [],
            ...hasSkins ? [{id: SKINZ, accepts: true}] : [],
            ...hasSplash ? [{id: SPLASH, accepts: true}] : []],
          folderActions,
          bounds: {fileBytes: (hasSkins || hasSplash) ? Math.max(PHOTO_BYTES, BABYZ_SKIN_BYTES, BABYZ_SPLASH_BYTES) : PHOTO_BYTES, nameLength: PHOTO_NAME_LIMIT},
          openStore: async () => ({close() {}}),
          download: ({name, bytes}) => download(new File([bytes], name)), reload: false, refusal, session,
          introKey: house ? "babyz.localFiles.houseIntro" : "babyz.localFiles.intro", i18n});
        if (wantOpen) void panel.open();
      },
      error => {
        loading = null;
        say("File Manager could not be opened: " + error.message);
      });
  };
  opener.addEventListener("click", open);
  return {opener, layer, open, close};
}
