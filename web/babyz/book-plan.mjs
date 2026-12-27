// The Baby Book apart from the page and its window (babyz/photos-and-baby-book.md#the-baby-book-on-the-pages): the
// record a book is kept as, its limits, what each item of the book's File menu does to the pages, which items and
// buttons a page allows, the lines the book shows and the window's places.
//
// A book is kept in the page's localStorage under babyz:book:<name>, the name of the baby it belongs to, as
// {"version":1,"pages":[{"photo":{"key","id","own"} or null,"caption"},…]}. A page's photo is one of the Picture
// Gallery's (photos.mjs), named by its key there and the SHA-256 of its file: the gallery reuses a free name, so the
// SHA-256 tells a later photo of the same name apart. own marks a photo that Put in Babybook kept for the book, which
// the original saves in the book's own folder and asks about when its page is deleted. Version 2 adds a missing bitmap's
// filename to pages without a photo. A book is kept, backed up, restored and reset with the rooms' states (storage.mjs).
import {BABYZ_STORAGE_PREFIX, readHouseRecord} from "./storage.mjs";

const BOOK = BABYZ_STORAGE_PREFIX + "book:";
// read_in_all_data_from_file reads at most 100 pages (VA 0x4fcec4), and a book of 100 takes no more (warning 100).
export const BOOK_PAGES = 100;
// save_current_page_to_memory takes the caption with GetDlgItemTextA into a buffer of 0x1000 (VA 0x4ff664).
export const CAPTION_LIMIT = 4095;
// String 7868, the caption of a new page.
export const NEW_CAPTION = "FILL THIS IN!";
// The page before the first: the cover (field 0x6a81c of BabyBook is -1).
export const COVER = -1;
const ID = /^[0-9a-f]{64}$/;
const UNREADABLE = "This Baby Book cannot be read.";

export const bookKey = name => {
  if (typeof name !== "string" || !name) throw new Error("A Baby Book is named after a baby.");
  return BOOK + name;
};
// The name of a book's key, or null for any other key.
export const bookName = key => typeof key === "string" && key.startsWith(BOOK) && key.length > BOOK.length ?
  key.slice(BOOK.length) : null;

function photoOf(value) {
  if (value === null) return null;
  if (value === undefined || typeof value !== "object" || Array.isArray(value) ||
      Object.keys(value).sort().join() !== "id,key,own" || typeof value.key !== "string" || !value.key ||
      !ID.test(value.id) || typeof value.own !== "boolean") throw new Error(UNREADABLE);
  return {key: value.key, id: value.id, own: value.own};
}
// An imported book can arrive before its pictures. Keep a display hint only.
// A file with that name in another folder or the gallery may be a different picture.
export const missingPhotoName = file => typeof file === "string" && /^.+\.bmp$/i.test(file) &&
  typedBookName(file) === file && !/[\p{Cc}\p{Cf}]/u.test(file);

function pageOf(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value) ||
      typeof value.caption !== "string" ||
      value.caption.length > CAPTION_LIMIT) throw new Error(UNREADABLE);
  const keys = Object.keys(value).sort().join();
  if (keys === "caption,missing,photo" && value.photo === null && missingPhotoName(value.missing)) {
    return {photo: null, caption: value.caption, missing: value.missing};
  }
  if (keys !== "caption,photo") throw new Error(UNREADABLE);
  return {photo: photoOf(value.photo), caption: value.caption};
}
const bookVersion = pages => pages.some(page => page.missing) ? 2 : 1;
// A book's pages from its kept value.
export function readBook(text) {
  let record;
  try {
    record = JSON.parse(text);
  } catch {
    throw new Error(UNREADABLE);
  }
  if (record === null || typeof record !== "object" || Array.isArray(record) ||
      Object.keys(record).sort().join() !== "pages,version" || !Array.isArray(record.pages) ||
      record.pages.length > BOOK_PAGES) throw new Error(UNREADABLE);
  const pages = record.pages.map(pageOf);
  if (record.version !== bookVersion(pages)) throw new Error(UNREADABLE);
  return pages;
}
export const bookText = pages => {
  if (!Array.isArray(pages) || pages.length > BOOK_PAGES) throw new Error(UNREADABLE);
  const checked = pages.map(pageOf);
  return JSON.stringify({version: bookVersion(checked), pages: checked});
};

// The chooser compares names without case. Use that same comparison for opening and
// saving pages, even when the imported book used a different spelling.
export function storedBookKey(storage, name) {
  const wanted = bookKey(name).toLowerCase();
  let match = null;
  for (let index = 0; index < storage.length; index++) {
    const key = storage.key(index);
    if (key?.toLowerCase() !== wanted || !bookName(key)) continue;
    if (match !== null) throw new Error("More than one Baby Book has this name.");
    match = key;
  }
  return match;
}

// The window and File Manager can stay open together. Compare the saved text from
// before a question or edit, including null for a book that had no file yet.
export function storedBookText(storage, name) {
  return storage.getItem(storedBookKey(storage, name) ?? bookKey(name));
}
export function loadBook(storage, name) {
  const text = storedBookText(storage, name);
  return text === null ? [] : readBook(text);
}
export function keepBook(storage, name, pages, expected) {
  const key = storedBookKey(storage, name) ?? bookKey(name);
  if (expected !== undefined && storage.getItem(key) !== expected) {
    throw new Error("This Baby Book changed. Reopen it to see its latest pages.");
  }
  const text = bookText(pages);
  storage.setItem(key, text);
  return text;
}

// The names the Choose Baby Book dialog lists: each baby's, then each kept book of another name. The original adds the
// adopted babies, then each folder of Baby Book that the list does not hold yet, compared without case
// (add_orphan_baby_books_to_list_box, VA 0x501c53, LB_FINDSTRINGEXACT), into a list box that sorts them
// (LBS_SORT, dialog 203): the list is in alphabetical order, compared without case.
export function bookNames(storage, babies) {
  const names = new Map();
  function list(name) {
    if (name && !names.has(name.toLowerCase())) names.set(name.toLowerCase(), name);
  }
  babies.forEach(list);
  for (let index = 0; index < storage.length; index++) list(bookName(storage.key(index)));
  return [...names.keys()].sort().map(key => names.get(key));
}

// What the File menu does. Each takes the pages and the page shown and answers {pages, at}: the pages after the change
// and the page shown then. A full book answers {full: true} and nothing changes.
// Add Page to End and Put in Babybook add the page last and show it (on_add_baby_book_page_to_end, VA 0x500ee1;
// add_new_page_to_end_of_book, VA 0x4febdd).
export function addPage(pages, photo, caption = NEW_CAPTION) {
  if (pages.length >= BOOK_PAGES) return {full: true};
  return {pages: [...pages, {photo, caption}], at: pages.length};
}
// Only the babies in the snapshot belong to dialog 201, even if the player
// has since left the room. The list box sorts the names without case.
export function picturedBooks(storage, ids, house) {
  const names = ids.map(id => {
    const record = readHouseRecord(storage, id);
    if (!record) throw new Error("A baby in this photo is no longer in this household.");
    // Different households can use the same first roster key after Restore.
    if (id === house?.first && (record.save || record.house || record.nativeId !== house.starterId())) {
      throw new Error("The first baby's identity changed. Reload the house before adding a photo.");
    }
    return record.name;
  });
  if (new Set(names.map(name => name.toLowerCase())).size !== names.length) {
    throw new Error("Two babies in this photo share a book name. Rename one first.");
  }
  return names;
}

// Read the books after the gallery has saved the snapshot. Keep later edits and
// undo only our own changes if the browser refuses one of the writes. Books
// sharing one image cannot delete it on behalf of the other readers.
export function appendBookPhoto(storage, names, saved, caption) {
  const photo = {key: saved.key, id: saved.id, own: names.length === 1};
  const changes = names.map(name => {
    const key = storedBookKey(storage, name) ?? bookKey(name), before = storage.getItem(key);
    const result = addPage(before === null ? [] : readBook(before), photo, caption);
    if (result.full) throw new Error(fullBook(name));
    return {name, key, before, result, after: bookText(result.pages)};
  });
  const done = [];
  try {
    for (const change of changes) {
      const {key, before, after} = change;
      if (storage.getItem(key) !== before) throw new Error("A Baby Book changed in another window.");
      storage.setItem(key, after);
      done.push(change);
    }
  } catch (error) {
    for (const {key, before, after} of done.reverse()) {
      if (storage.getItem(key) !== after) continue;
      if (before === null) storage.removeItem(key);
      else storage.setItem(key, before);
    }
    throw error;
  }
  return changes;
}

// Insert Page puts the page before the one shown, or first from the cover (on_insert_baby_book_page, VA 0x500d22).
// From the cover the book stays at the cover. From a page the original means to show the new page but shows the cover
// (babyz/bugs/original/insert-page-and-move-page-turn-the-book-back-to-its-cover.md); the page shows the new page.
export function insertPage(pages, at, photo, caption = NEW_CAPTION) {
  if (pages.length >= BOOK_PAGES) return {full: true};
  const place = Math.max(0, at);
  return {pages: [...pages.slice(0, place), {photo, caption}, ...pages.slice(place)], at: at < 0 ? COVER : place};
}
// Delete this Page shows the page that took its place, or the one before it after the last page, or the cover when no
// page is left (delete_page, VA 0x4fee7b).
export function deletePage(pages, at) {
  const left = pages.filter((_, index) => index !== at);
  return {pages: left, at: !left.length ? COVER : Math.min(at, left.length - 1)};
}
// Change Photo puts another photo on the page shown and keeps its caption (on_change_photo, VA 0x501146).
export const changePhoto = (pages, at, photo) => ({
  pages: pages.map((page, index) => index === at ? {photo, caption: page.caption} : page), at});
// The caption the edit box holds, kept as the original keeps it: at most CAPTION_LIMIT characters.
export const setCaption = (pages, at, caption) => ({pages: pages.map((page, index) => index === at ?
  {...page, caption: String(caption).slice(0, CAPTION_LIMIT)} : page), at});

// Dialog 204 lists where the page shown can go: before each page but itself and the one after it, by number, and
// Last Page (string 7877) unless it is the last (ChooseBabyBookPageToMoveToDialog::initialize_list_box, VA 0x502446).
// Each answers {label, to}: the page goes before page to, or last for to = the number of pages
// (on_choose_baby_book_page_ok_button_pressed, VA 0x502620).
export function moveTargets(count, at) {
  const targets = [];
  for (let index = 0; index < count; index++) {
    if (index !== at && index !== at + 1) targets.push({label: String(index + 1), to: index});
  }
  if (at !== count - 1) targets.push({label: "Last Page", to: count});
  return targets;
}
// Move Page refuses a full book, which it would need a free page for (warning 0x66), and moves the page shown
// (on_move_baby_book_page, VA 0x500adc). The original means to show the moved page and shows the cover (the bug above);
// the page shows the moved page.
export function movePage(pages, at, to) {
  if (pages.length >= BOOK_PAGES) return {full: true};
  const page = pages[at], rest = pages.filter((_, index) => index !== at), place = to > at ? to - 1 : to;
  return {pages: [...rest.slice(0, place), page, ...rest.slice(place)], at: place};
}

// Turning the pages (go_to_previous_page, VA 0x4fd312; go_to_next_page, VA 0x4fd36e). Goto First Page shows the cover
// in either branch (goto_first_page, VA 0x4fd0d1), and Goto Last Page the last page (goto_last_page, VA 0x4fd114).
export const previousPage = (count, at) => count && at > COVER ? at - 1 : COVER;
export const nextPage = (count, at) => count && at + 1 < count ? at + 1 : at;
export const firstPage = () => COVER;
export const lastPage = (count, at) => count ? count - 1 : at;

// What the page shown allows: the File menu's items that update_dialog_display_state turns on and off (VA 0x4fea08 and
// the set_*_state routines it calls), the Previous and Next buttons, and the caption, which is shown and can be
// edited on a page and hidden on the cover. Add Page to End, Insert Page and Close Baby Book are always on.
export function pageState(count, at) {
  const onPage = at > COVER && count > 0, last = at === count - 1;
  const previous = onPage, next = count > 0 && !last;
  // set_one_page_state turns Move Page off for the one page; on the last of more pages it is on.
  const move = onPage && count > 1;
  return {menu: {add: true, insert: true, delete: onPage, move, change: onPage, export: onPage, previous,
    next, first: onPage, last: count > 0 && !last, close: true}, previous, next, caption: onPage};
}

// The book's title, string 7869 with "Baby Book" and the name (update_title_text, VA 0x4fe1a6), which is the window's
// caption too.
export const bookTitle = name => `Baby Book for ${name}`;
// The line under the page: strings 7871, 7872 and 7870 (update_page_navigation_info_text, VA 0x4fe25e).
export const pageLine = (count, at) => at < 0 ? count ? "Cover Page" : "< Empty Book >" : `Pg ${at + 1}/${count}`;
// Warning 100 for Add Page to End, Insert Page and Put in Babybook, and warning 0x66 for Move Page.
export const fullBook = name => `${name}'s Baby Book already has a maximum of ${BOOK_PAGES} pages in it. The photo ` +
  "was not added to the Baby Book. Please delete a page from the Baby Book before adding a photo to it.";
export const fullMove = `This Baby Book already has a maximum of ${BOOK_PAGES} pages in it. Pages cannot be moved ` +
  "when the Baby Book is full. Please delete a page from the Baby Book before moving any of its pages.";
// Warnings 0x62 and 0x61, the questions of Delete this Page and of a replaced photo of the book's own.
export const DELETE_PAGE = "Are you sure you want to delete this page from the baby book?";
export const deletePhoto = name => `Do you also want to delete the ${name} photograph file?`;
// The captions of the warnings and questions: strings 5573, 5576, 5575, 5572 and 5571.
export const BOX_CAPTIONS = Object.freeze({add: "Add Page Failed", insert: "Insert Page Failed", move: "Move Page Failed",
  deletePage: "Confirm deletion of page", deletePhoto: "Confirm deletion of snapshot file from disk"});
// The prompts of the file boxes of Add Page to End, Insert Page and Change Photo: strings 7874, 7873 and 7876. The
// page asks for a photo of the Picture Gallery with them.
export const PICK_PROMPTS = Object.freeze({add: "Please select file to add to end of babybook",
  insert: "Please select file to insert into babybook", change: "Please select file to use instead of current photo"});

// Menu 200, which the File button opens, in its order without the access keys; null is a separator. Each item names
// its entry of pageState().menu.
export const BOOK_MENU = Object.freeze([
  {item: "add", text: "Add Page to End"}, {item: "insert", text: "Insert Page"},
  {item: "delete", text: "Delete this Page"}, {item: "move", text: "Move Page"}, {item: "change", text: "Change Photo"},
  {item: "export", text: "Export Photo to Disk"}, null,
  {text: "Navigation", items: [{item: "previous", text: "Goto Previous Page"}, {item: "next", text: "Goto Next Page"},
    null, {item: "first", text: "Goto First Page"}, {item: "last", text: "Goto Last Page"}]},
  null, {item: "close", text: "Close Baby Book"}]);

// The small dialogs in dialog units of MS Sans Serif 8 (camera-plan.mjs dialogPixels), each control's rect
// [x, y, width, height]. Dialog 201 puts a group shot into selected books, dialog 203 chooses a book
// and dialog 204 where a page goes (tests/babyz/test_installed_media.py). The page supplies its own
// photo and portrait choosers, a name for an unnamed baby's book and the original's message boxes.
export const GROUP_PHOTO = Object.freeze({
  caption: "There are multiple Babyz in the picture...", width: 237, height: 242, controls: Object.freeze([
  {id: 1233, name: "ok", text: "Add Photo", rect: [167, 29, 50, 14]},
  {id: 1232, name: "cancel", text: "Cancel", rect: [167, 46, 50, 14]},
  {id: 1229, name: "text", text: "Please highlight and choose which baby book(s) to add the photo to.",
    rect: [21, 7, 159, 18]},
  {id: 1230, name: "caption", rect: [27, 142, 178, 83]},
  {id: 1231, name: "prompt", text: "Please type in the text that will appear as a caption for the photo. This caption will appear with all copies of the photo.",
    rect: [55, 106, 132, 28]},
  {id: 1240, name: "list", rect: [20, 29, 134, 70]},
  {id: 1234, name: "all", text: "Add to all baby books", rect: [167, 76, 50, 21]},
])});
export const CHOOSE_BOOK = Object.freeze({caption: "Choose Baby Book", width: 187, height: 116, controls: Object.freeze([
  {id: 1244, name: "text", text: "Please select the baby book you would like to open, from the list below.",
    rect: [17, 7, 152, 20]},
  {id: 1243, name: "list", rect: [25, 35, 87, 74]},
  {id: 1245, name: "ok", text: "OK", rect: [120, 45, 50, 14]},
  {id: 1246, name: "cancel", text: "Cancel", rect: [119, 69, 50, 14]},
])});
export const MOVE_PAGE = Object.freeze({caption: "Where do you want to move page to?", width: 137, height: 95,
  controls: Object.freeze([
  {id: 1248, name: "text", text: "Please select the location to move the current page to. ", rect: [57, 7, 73, 27]},
  {id: 1247, name: "list", rect: [7, 7, 32, 81]},
  {id: 1249, name: "ok", text: "OK", rect: [59, 42, 50, 14]},
  {id: 1250, name: "cancel", text: "Cancel", rect: [59, 66, 50, 14]},
])});
export const PICK_PHOTO = Object.freeze({caption: "Picture Gallery", width: 187, height: 116, controls: Object.freeze([
  {name: "text", rect: [7, 5, 173, 18]},
  {name: "list", rect: [7, 26, 105, 83]},
  {name: "browse", text: "Choose File...", rect: [115, 26, 65, 14]},
  {name: "prompt", text: ".bmp or .baby", rect: [120, 42, 60, 12]},
  {name: "ok", text: "OK", rect: [120, 60, 50, 14]},
  {name: "cancel", text: "Cancel", rect: [120, 82, 50, 14]},
])});
export const PICK_PORTRAIT = Object.freeze({caption: "Saved portrait", width: 187, height: 180, controls: Object.freeze([
  {name: "text", rect: [7, 5, 173, 30]},
  {name: "preview", rect: [27, 36, 133, 92]},
  {name: "list", rect: [7, 134, 105, 39]},
  {name: "ok", text: "Use Photo", rect: [116, 134, 64, 14]},
  {name: "cancel", text: "Cancel", rect: [116, 157, 64, 14]},
])});
export const NAME_BOOK = Object.freeze({caption: "New Baby Book", width: 190, height: 76, controls: Object.freeze([
  {name: "text", text: "This baby has no name here. Type a name for its Baby Book.", rect: [10, 6, 170, 20]},
  {name: "edit", rect: [10, 30, 170, 13]},
  {name: "ok", text: "OK", rect: [40, 54, 50, 14]},
  {name: "cancel", text: "Cancel", rect: [100, 54, 50, 14]},
])});
export const MESSAGE = Object.freeze({width: 230, height: 92, controls: Object.freeze([
  {name: "text", rect: [10, 8, 210, 52]},
  {name: "ok", text: "OK", rect: [90, 68, 50, 14]},
  {name: "yes", text: "Yes", rect: [60, 68, 50, 14]},
  {name: "no", text: "No", rect: [120, 68, 50, 14]},
])});
// The name of a new book as typed, or null: a book is kept under its name, which Local Files would write as the name of
// a folder, so the name holds no character a Windows folder name refuses.
export const BOOK_NAME_LIMIT = 255;
export function typedBookName(text) {
  const name = String(text).trim();
  return name && name.length <= BOOK_NAME_LIMIT && !/[\\/:*?"<>|\x00-\x1f]/.test(name) ? name : null;
}

// The page shown when a book opens: its last page, or the cover of a book without pages (open_baby_book_at_last_page,
// VA 0x4fd25d).
export const openingPage = count => count ? count - 1 : COVER;
// Ctrl+Z, accelerator table 125's key for Open Baby Book..., outside a box the player types in, which keeps its own
// Ctrl+Z.
export const openBookKey = event => event.ctrlKey && !event.altKey && !event.shiftKey && !event.metaKey &&
  String(event.key).toLowerCase() === "z" && !/^(input|textarea|select)$/i.test(event.target?.localName ?? "") &&
  !event.target?.isContentEditable;

// The gallery's photo a page shows: the one of its key with its SHA-256, or null, when the page shows bitmap 205 as the
// original does for a photo file that is missing (update_photograph, VA 0x4fdc09). items: the gallery's photos.
export const pagePhoto = (page, items) => page?.photo &&
  items.find(item => item.key === page.photo.key && item.id === page.photo.id) || null;

// A gallery picture can also be hanging in a frame. Like a book page, the
// frame keeps the gallery key and content ID, even after travelling to another room.
export function snapshotInUse(storage, item) {
  const items = [item];
  for (let index = 0; index < storage.length; index++) {
    const key = storage.key(index);
    const book = bookName(key);
    if (!book && !(key?.startsWith(BABYZ_STORAGE_PREFIX) && key.includes(":toy:"))) continue;
    try {
      const text = storage.getItem(key);
      if (book ? readBook(text).some(page => pagePhoto(page, items)) : pagePhoto(JSON.parse(text), items)) return true;
    } catch {
      // An unreadable book or camera frame could still need this picture.
      if (book || key.includes("-camera-frame-")) return true;
    }
  }
  return false;
}

// The book's window, dialog 199, in its own pixels: on_initialize_baby_book_dialog_box sizes it 479 by 471 and places
// the controls (VA 0x4fefe5), and the BabyBook constructor loads the executable's bitmaps (VA 0x5014ca). Each place is
// [left, top, right, bottom]; a bitmap is drawn at its place's top-left corner at its own size, cut to the place
// (VA 0x524ee5). The buttons have their resting, lit and pressed bitmaps. The page line is drawn in the middle of
// control 1234, which keeps its place of the dialog's template (61, 134, 52, 11 dialog units of MS Sans Serif 14,
// whose base units are 11 by 24 pixels).
export const BOOK_WINDOW = Object.freeze({width: 479, height: 471, background: {bitmap: 209, rect: [0, 0, 485, 480]},
  cover: {bitmap: 233, rect: [0, 69, 485, 400]}, page: {bitmap: 234, rect: [0, 69, 485, 400]},
  lineBack: {bitmap: 241, rect: [189, 396, 295, 450]}, missing: 205,
  buttons: Object.freeze({
    file: {rect: [0, 0, 90, 70], bitmaps: [214, 225, 227]},
    close: {rect: [390, 0, 465, 70], bitmaps: [215, 224, 232]},
    previous: {rect: [85, 386, 185, 475], bitmaps: [216, 228, 230]},
    next: {rect: [293, 386, 408, 475], bitmaps: [217, 229, 231]},
  }),
  title: [140, 48, 341, 81], caption: [99, 312, 424, 363], photo: [94, 90, 427, 297], line: [168, 402, 311, 435]});

// Where update_photograph puts a photo in its place (PaintDIBToDlgItemHANDLE with stretch type 3, VA 0x524a10): at its
// own size in the middle when it fits, otherwise scaled to fit with its proportions kept, in the middle, with the
// routine's whole-number rounding. Answers [x, y, width, height] within the place.
export function photoPlace(width, height, placeWidth, placeHeight) {
  if (width <= placeWidth && height <= placeHeight) {
    return [Math.trunc((placeWidth - width) / 2), Math.trunc((placeHeight - height) / 2), width, height];
  }
  if (Math.trunc(placeWidth * 1000 / width) < Math.trunc(placeHeight * 1000 / height)) {
    const half = Math.trunc((Math.trunc(placeWidth * height / width) - placeHeight + 1) / 2);
    return [0, 0 - half, placeWidth, placeHeight + 2 * half];
  }
  const half = Math.trunc((Math.trunc(placeHeight * width / height) - placeWidth + 1) / 2);
  return [0 - half, 0, placeWidth + 2 * half, placeHeight];
}

// The button of the window under a point of it, tested in update_bitmapped_buttons' order (VA 0x4ff79d), or null.
export function bookButtonAt(x, y) {
  for (const [name, {rect}] of Object.entries(BOOK_WINDOW.buttons)) {
    if (x >= rect[0] && x < rect[2] && y >= rect[1] && y < rect[3]) return name;
  }
  return null;
}
// What each button shows for a pointer at a point, pressed or not: 0 at rest, 1 lit, 2 pressed. Previous and Next stay
// at rest while they cannot turn the page (update_bitmapped_buttons). state: pageState()'s answer.
export function buttonStates(x, y, pressed, state) {
  const over = bookButtonAt(x, y), states = {};
  for (const name of Object.keys(BOOK_WINDOW.buttons)) {
    states[name] = name !== over || (name === "previous" || name === "next") && !state[name] ? 0 : pressed ? 2 : 1;
  }
  return states;
}
// The strip along the top that drags the window: from an eighth to seven eighths of its width and down to an eighth of
// its height, each eighth rounded down (on_initialize_baby_book_dialog_box, VA 0x4fefe5; on_left_mouse_button_down,
// VA 0x4ff6d2). [left, top, right, bottom].
export const DRAG_STRIP = Object.freeze([Math.trunc(BOOK_WINDOW.width / 8), 0, Math.trunc(BOOK_WINDOW.width / 8) * 7,
  Math.trunc(BOOK_WINDOW.height / 8)]);
export const inDragStrip = (x, y) => x >= DRAG_STRIP[0] && x < DRAG_STRIP[2] && y >= DRAG_STRIP[1] && y < DRAG_STRIP[3];
