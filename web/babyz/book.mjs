// The Baby Book on the house page (babyz/photos-and-baby-book.md#the-baby-book-on-the-pages): the Baby Book button
// beside the Picture Gallery button and Ctrl+Z, the original's key for Open Baby Book..., open the book of a baby in
// the window of dialog 199, drawn with the executable's bitmaps that the page carries (#babyz-book-art,
// tools/babyz/baby_book.py), and the camera's Put in Babybook adds a page to it. The window and its small dialogs are
// dialogs of the page that leave the game running. What a page and an item of the File menu do is book-plan.mjs's; a
// page's photo is one of the Picture Gallery's (photos.mjs), decoded from its JPEG XL file there. The book exists only
// where the page keeps photos (storage-page.mjs binds it then).
import {browserCaptionMove, installClassicDialogStyle} from "../shared/browser-classic-dialog-style.js";
import {addPage, appendBookPhoto, BOOK_MENU, BOOK_NAME_LIMIT, BOOK_PAGES, BOOK_WINDOW, bookNames, bookTitle, BOX_CAPTIONS,
  buttonStates, CAPTION_LIMIT, changePhoto, CHOOSE_BOOK, COVER, DELETE_PAGE, deletePage, deletePhoto, firstPage,
  fullBook, fullMove, GROUP_PHOTO, inDragStrip, insertPage, keepBook, lastPage, loadBook, MESSAGE, MOVE_PAGE, movePage,
  moveTargets, NAME_BOOK, NEW_CAPTION, nextPage, openBookKey, openingPage, pageLine, pagePhoto, pageState, photoPlace,
  PICK_PHOTO, PICK_PORTRAIT, PICK_PROMPTS, picturedBooks, previousPage, readBook, setCaption, snapshotInUse, storedBookText,
  typedBookName} from "./book-plan.mjs";
import {dialogPixels} from "./camera-plan.mjs";
import {canFramePhoto, saveBitmapAs} from "./camera.mjs";
import {checkBitmap, PHOTO_BYTES, photoName, portraitBitmap} from "./local-files-plan.mjs";
import {BABYZ_PHOTO_LIMIT, cameraBitmap, createBabyzPhotoGallery, decodeBitmap, galleryBitmap, galleryBitmapName, loadShared}
  from "./photos.mjs";
import {savedPortraitDibs} from "./save-copy.mjs";
import {bookOwners, HOUSE_SAVE_BYTES} from "./storage.mjs";

const IDS = Object.freeze({art: "babyz-book-art", open: "babyz-book-open", window: "babyz-book",
  photos: "babyz-photos-open"});
const LABELS = Object.freeze({file: "File", close: "Close", previous: "Previous Page", next: "Next Page"});
const FONT = "8pt 'MS Sans Serif', Tahoma, sans-serif";
const FAVORITE = "The photo is a favorite in the Picture Gallery, so it was kept there.";

// A place [left, top, right, bottom] of the window as the position of an element in it.
const placed = ([left, top, right, bottom]) => ({position: "absolute", left: `${left}px`, top: `${top}px`,
  width: `${right - left}px`, height: `${bottom - top}px`, margin: "0", padding: "0", overflow: "hidden"});

// Fit the whole book or chooser as one piece. Keep its original control rectangles
// and canvas resolution, and do the inverse transform for the book's hit tests.
function bookPanel(doc, dialog, top) {
  Object.assign(dialog.style, {position: "fixed", left: "0", top: "0", right: "auto", margin: "0", padding: "0",
    maxWidth: "none", maxHeight: "none", transformOrigin: "top left"});
  let scale, maxX, maxY, moved;
  function place(left, top) {
    dialog.style.left = Math.max(0, Math.min(left, maxX)) + "px";
    dialog.style.top = Math.max(0, Math.min(top, maxY)) + "px";
  }
  function fit() {
    const {clientWidth, clientHeight} = doc.documentElement;
    const {offsetWidth, offsetHeight} = dialog;
    scale = Math.min(1, Math.max(1, clientWidth - 8) / offsetWidth, Math.max(1, clientHeight - 8) / offsetHeight);
    maxX = clientWidth - offsetWidth * scale;
    maxY = clientHeight - offsetHeight * scale;
    dialog.style.transform = `scale(${scale})`;
    if (moved) place(...moved);
    else place(maxX / 2, Math.min(top, maxY / 2));
  }
  return {
    show() {
      dialog.show();
      fit();
      doc.defaultView.addEventListener("resize", fit);
    },
    close() {
      doc.defaultView.removeEventListener("resize", fit);
      dialog.close();
    },
    move(left, top) {
      moved = [left, top];
      place(left, top);
    },
    point(event) {
      const box = dialog.getBoundingClientRect();
      return [(event.clientX - box.left) / scale, (event.clientY - box.top) / scale];
    },
  };
}

// A small dialog of the page from a template of book-plan.mjs in dialog units, with its title bar as the camera's photo
// dialog has it. options: caption (the template's own by default), text, items (the list's lines), chosen (the line
// chosen first), buttons (the template's buttons to show), initial (the button that has the focus). Answers a promise
// of the button pressed, the selection, the edit box's text and any chosen file.
function askBox(doc, template, {caption = template.caption, text, items = [], chosen = 0, buttons, initial, previews,
  frame = false}) {
  const multiple = template === GROUP_PHOTO;
  const classic = Boolean(doc.defaultView?.CSSStyleSheet && Array.isArray(doc.adoptedStyleSheets));
  if (classic) installClassicDialogStyle(doc);
  const dismiss = buttons.includes("cancel") ? "cancel" : buttons.includes("ok") ? "ok" : null;
  const dialog = doc.createElement("dialog");
  dialog.setAttribute("aria-label", caption);
  const panel = bookPanel(doc, dialog, 96);
  if (classic) dialog.className = "nd-window nd-frame3";
  Object.assign(dialog.style, classic ?
    {zIndex: "4", font: "400 11px 'MS Sans Serif','Microsoft Sans Serif',Tahoma,Arial,sans-serif",
      letterSpacing: "-0.25px", color: "#000", background: "#d4d0c8", border: "0", padding: "3px"} :
    {zIndex: "4", font: FONT, color: "#000", background: "#c0c0c0", border: "2px outset #fff"});
  const title = doc.createElement("p");
  title.textContent = caption;
  let closeButton = null;
  if (classic) {
    title.className = dismiss ? "nd-caption nd-has-close" : "nd-caption";
    Object.assign(title.style, {position: "relative", marginBottom: "1px"});
    if (dismiss) {
      closeButton = doc.createElement("button");
      closeButton.type = "button";
      closeButton.className = "nd-close";
      closeButton.tabIndex = -1;
      closeButton.setAttribute("aria-label", "Close window");
      title.append(closeButton);
    }
    browserCaptionMove(title, dialog, {area: () => doc.documentElement, buttons: closeButton ? [closeButton] : []});
  } else {
    Object.assign(title.style, {margin: "0", padding: "2px 4px", background: "#000080", color: "#fff",
      fontWeight: "bold"});
  }
  const client = doc.createElement("div");
  const [, , width, height] = dialogPixels([0, 0, template.width, template.height]);
  dialog.style.width = `${width + (classic ? 6 : 0)}px`;
  Object.assign(client.style, {position: "relative", width: `${width}px`, height: `${height}px`});
  dialog.append(title, client);
  const parts = {};
  for (const control of template.controls) {
    const {name, rect} = control;
    if ((name === "ok" || name === "cancel" || name === "yes" || name === "no") && !buttons.includes(name)) continue;
    let node;
    if (name === "text" || name === "prompt") {
      node = doc.createElement("p");
      node.textContent = frame && name === "prompt" ? "8-bit BMP" : control.text ?? text;
      Object.assign(node.style, {whiteSpace: "pre-line", overflowWrap: "anywhere"});
      if (template === PICK_PHOTO && name === "text") node.style.overflow = "auto";
    } else if (name === "preview") {
      node = doc.createElement("canvas");
      node.width = 200;
      node.height = 150;
      node.setAttribute("aria-label", "Portrait preview");
      if (classic) node.className = "nd-sunken";
    } else if (name === "list") {
      node = doc.createElement("select");
      node.multiple = multiple;
      node.size = multiple ? 3 : 2;
      node.setAttribute("aria-label", caption);
      if (classic) node.className = "nd-list nd-sunken";
      for (const item of items) {
        const option = doc.createElement("option");
        option.textContent = item;
        node.append(option);
        if (multiple) option.selected = true;
      }
      if (!multiple) node.selectedIndex = items.length ? chosen : -1;
    } else if (name === "caption") {
      node = doc.createElement("textarea");
      node.setAttribute("aria-label", "Photo caption");
      node.maxLength = CAPTION_LIMIT;
      node.value = NEW_CAPTION;
      if (classic) node.className = "nd-edit nd-sunken";
      Object.assign(node.style, {font: "inherit", resize: "none"});
    } else if (name === "edit") {
      node = doc.createElement("input");
      node.type = "text";
      node.maxLength = BOOK_NAME_LIMIT;
      node.setAttribute("aria-label", caption);
      if (classic) node.className = "nd-edit nd-sunken";
    } else {
      node = doc.createElement("button");
      node.type = "button";
      node.textContent = control.text;
      if (classic) node.className = name === (initial ?? buttons[0]) ? "nd-push nd-default" : "nd-push";
      Object.assign(node.style, {font: "inherit", padding: "0"});
    }
    const [x, y, w, h] = dialogPixels(rect);
    Object.assign(node.style, {position: "absolute", left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px`,
      margin: "0", boxSizing: "border-box"});
    client.append(node);
    parts[name] = node;
  }
  doc.body.append(dialog);
  return new Promise(resolve => {
    // Dialog 201 starts with every book selected. Add to all only restores
    // the selection. Add Photo is disabled with no selection (0x503342).
    const selection = () => Array.from(parts.list.children).flatMap((item, i) => item.selected ? [i] : []);
    if (multiple) {
      parts.list.addEventListener("change", () => { parts.ok.disabled = !selection().length; });
      parts.all.addEventListener("click", () => {
        for (const item of parts.list.children) item.selected = true;
        parts.ok.disabled = false;
      });
    }
    function finish(button, file) {
      if (multiple) {
        const indices = selection();
        if (button === "ok" && !indices.length) return;
        panel.close();
        dialog.remove();
        resolve({button, indices, caption: parts.caption.value});
        return;
      }
      // OK answers a chosen line where the box has a list (the original's OK does nothing without one).
      if (button === "ok" && (parts.ok.disabled || parts.list?.selectedIndex < 0)) return;
      panel.close();
      dialog.remove();
      resolve({button, index: parts.list?.selectedIndex ?? -1, value: parts.edit?.value ?? "", file});
    }
    for (const name of buttons) parts[name].addEventListener("click", () => finish(name));
    closeButton?.addEventListener("click", () => finish(dismiss));
    parts.list?.addEventListener("dblclick", () => finish("ok"));
    if (parts.preview) {
      const canvas = parts.preview, context = canvas.getContext("2d");
      const preview = () => {
        const image = previews[parts.list.selectedIndex];
        context.clearRect(0, 0, canvas.width, canvas.height);
        if (image) context.drawImage(image, ...photoPlace(image.width, image.height, canvas.width, canvas.height));
      };
      parts.list.addEventListener("change", preview);
      preview();
    }
    if (parts.browse) {
      const picker = doc.createElement("input");
      picker.type = "file";
      picker.accept = frame ? ".bmp,image/bmp" : ".bmp,image/bmp,.baby";
      picker.hidden = true;
      client.append(picker);
      parts.browse.addEventListener("click", () => picker.click());
      picker.addEventListener("change", () => {
        if (picker.files?.length) finish("browse", picker.files[0]);
      });
      if (!items.length) {
        const empty = doc.createElement("option");
        empty.textContent = "No saved photos";
        parts.list.append(empty);
        parts.list.disabled = parts.ok.disabled = true;
      } else if (chosen < 0) {
        parts.ok.disabled = true;
        parts.list.addEventListener("change", () => { parts.ok.disabled = parts.list.selectedIndex < 0; });
      }
    }
    if (parts.edit) {
      parts.ok.disabled = true;
      parts.edit.addEventListener("input", () => { parts.ok.disabled = typedBookName(parts.edit.value) === null; });
      parts.edit.addEventListener("keydown", event => {
        if (event.key === "Enter") finish("ok");
      });
    }
    // Escape cancels a box with a Cancel button and closes a warning; a question waits for Yes or No.
    dialog.addEventListener("keydown", event => {
      if (event.key === "Escape" && dismiss) finish(dismiss);
    });
    panel.show();
    (parts.list?.disabled ? parts.browse : parts.edit ?? parts.list ?? parts[initial ?? buttons[0]]).focus?.();
  });
}

// options: storage, the page's localStorage; indexedDB; say(text), the page's status line; load(name), a module of the
// game's server's /shared/ (photos.mjs); download(file), the page's download; babyName(), the name of the page's baby,
// or null. A stock house supplies its active and first roster IDs and the current starter identity.
// Answers null where the page carries no book artwork, otherwise the book controls.
export function bindBabyzBook(doc, {storage, indexedDB, say, load = loadShared, download, babyName = () => null, house}) {
  const art = doc.getElementById(IDS.art);
  if (!art) return null;
  const bitmaps = new Map(Array.from(art.children, image => [Number(image.dataset.bookBitmap), image]));
  const picture = bitmap => {
    const image = bitmaps.get(bitmap).cloneNode(true);
    image.hidden = false;
    image.alt = "";
    Object.assign(image.style, {position: "absolute", left: "0", top: "0"});
    return image;
  };
  let gallery = null;
  const getGallery = () => gallery ??= createBabyzPhotoGallery({indexedDB, load}).catch(error => {
    gallery = null;
    throw error;
  });
  // The book shown, its pages and the page shown; busy while a command waits for the player or the gallery.
  let name = null, pages = [], at = COVER, busy = false, view = null, pointer = [-1, -1], drawing = 0;
  let savedText = null, unsavedCaption = false;
  // The name the player typed for the book of a baby the page knows by no name, for the page's later photos.
  let typed = null;

  // The names of the babies the page knows: each kept baby's, and the page's own.
  function babyNames() {
    const names = new Set();
    try {
      for (const owner of bookOwners(storage).values()) names.add(owner);
    } catch {
      // Without the page's storage only the page's baby is listed.
    }
    // The roster already has the latest name after a rename in another tab.
    const currentHouse = typeof house === "function" ? house() : house;
    const own = !currentHouse && babyName();
    if (own) names.add(own);
    names.delete("");
    return [...names];
  }

  // The window, made at the first opening: the background, the buttons, the cover or the page with its photo, the
  // line's background, then the title, the caption and the page line, in the original's drawing order.
  function makeWindow() {
    const dialog = doc.createElement("dialog");
    dialog.id = IDS.window;
    const panel = bookPanel(doc, dialog, 16);
    Object.assign(dialog.style, {border: "0", overflow: "hidden", zIndex: "3",
      width: `${BOOK_WINDOW.width}px`, height: `${BOOK_WINDOW.height}px`,
      background: "transparent", color: "#000", font: FONT});
    const layer = (rect, ...nodes) => {
      const holder = doc.createElement("div");
      Object.assign(holder.style, placed(rect));
      holder.append(...nodes);
      dialog.append(holder);
      return holder;
    };
    layer(BOOK_WINDOW.background.rect, picture(BOOK_WINDOW.background.bitmap)).style.touchAction = "none";
    const buttons = {};
    for (const [button, {rect, bitmaps: [rest, lit, pressed]}] of Object.entries(BOOK_WINDOW.buttons)) {
      const node = doc.createElement("button");
      node.type = "button";
      node.setAttribute("aria-label", LABELS[button]);
      Object.assign(node.style, placed(rect), {border: "0", background: "transparent", cursor: "default"});
      const images = [rest, lit, pressed].map(picture);
      node.append(...images);
      // A key's press on the focused button; the pointer's presses are the window's own.
      node.addEventListener("click", event => {
        if (event.detail === 0) run(() => press(button));
      });
      dialog.append(node);
      buttons[button] = {node, images};
    }
    const cover = layer(BOOK_WINDOW.cover.rect, picture(BOOK_WINDOW.cover.bitmap));
    const page = layer(BOOK_WINDOW.page.rect, picture(BOOK_WINDOW.page.bitmap));
    const photo = doc.createElement("canvas");
    const [left, top, right, bottom] = BOOK_WINDOW.photo;
    photo.width = right - left;
    photo.height = bottom - top;
    photo.setAttribute("role", "img");
    photo.setAttribute("aria-label", "The page's photo");
    Object.assign(photo.style, placed(BOOK_WINDOW.photo));
    dialog.append(photo);
    // Bitmap 205 leaves 35 pixels free at the bottom of the photo rectangle.
    const find = doc.createElement("button");
    find.type = "button";
    Object.assign(find.style, placed([left, bottom - 32, right, bottom]), {font: "14px Tahoma, sans-serif",
      textOverflow: "ellipsis", whiteSpace: "nowrap"});
    find.addEventListener("click", () => run(() => command("change")));
    dialog.append(find);
    layer(BOOK_WINDOW.lineBack.rect, picture(BOOK_WINDOW.lineBack.bitmap));
    const text = (rect, weight) => {
      const node = doc.createElement("p");
      Object.assign(node.style, placed(rect), {display: "flex", alignItems: "center", justifyContent: "center",
        whiteSpace: "nowrap", font: `${weight} 13px 'MS Sans Serif', Tahoma, sans-serif`, color: "#000"});
      dialog.append(node);
      return node;
    };
    const caption = doc.createElement("textarea");
    caption.maxLength = CAPTION_LIMIT;
    caption.setAttribute("aria-label", "Caption");
    Object.assign(caption.style, placed(BOOK_WINDOW.caption), {border: "0", resize: "none", background: "#fff",
      color: "#000", font: "14pt 'MS Sans Serif', Tahoma, sans-serif", boxSizing: "border-box"});
    dialog.append(caption);
    const line = text(BOOK_WINDOW.line, 600), title = text(BOOK_WINDOW.title, 700);
    title.style.touchAction = "none";
    const menu = doc.createElement("div");
    menu.className = "babyz-classic-menu";
    menu.setAttribute("role", "menu");
    menu.hidden = true;
    Object.assign(menu.style, {position: "absolute", left: "30px", top: "30px", zIndex: "1", background: "#d4d0c8",
      border: "2px outset #fff", padding: "2px", font: FONT, whiteSpace: "nowrap"});
    dialog.append(menu);
    doc.body.append(dialog);

    caption.addEventListener("input", saveCaption);
    // The pointer: the buttons light under it and act when pressed, and the strip along the top drags the window
    // (update_bitmapped_buttons, VA 0x4ff79d; on_left_mouse_button_down, VA 0x4ff6d2).
    let drag = null;
    const outside = event => menu.contains(event.target) || event.target === caption || event.target === find;
    dialog.addEventListener("pointermove", event => {
      if (drag) {
        if (drag.id === event.pointerId) panel.move(drag.left + event.clientX - drag.x, drag.top + event.clientY - drag.y);
        return;
      }
      pointer = outside(event) ? [-1, -1] : panel.point(event);
      showButtons(false);
    });
    dialog.addEventListener("pointerdown", event => {
      if (menu.contains(event.target)) return;
      menu.hidden = true;
      if (drag || event.isPrimary === false || event.button !== 0 || outside(event)) return;
      pointer = panel.point(event);
      const button = Object.keys(BOOK_WINDOW.buttons).find(name => buttonStates(...pointer, true, state())[name] === 2);
      if (button) {
        run(() => press(button));
        showButtons(true);
      } else if (inDragStrip(...pointer)) {
        event.preventDefault();
        const box = dialog.getBoundingClientRect();
        drag = {id: event.pointerId, x: event.clientX, y: event.clientY, left: box.left, top: box.top};
        dialog.setPointerCapture?.(event.pointerId);
      }
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
      dialog.addEventListener(type, event => {
        if (drag && drag.id !== event.pointerId) return;
        drag = null;
        showButtons(false);
      });
    }
    dialog.addEventListener("pointerleave", () => {
      if (drag) return;
      pointer = [-1, -1];
      showButtons(false);
    });
    // The File menu closes at a press elsewhere and at Escape.
    doc.addEventListener("pointerdown", event => {
      if (!dialog.contains(event.target)) menu.hidden = true;
    });
    dialog.addEventListener("keydown", event => {
      if (event.key === "Escape") menu.hidden = true;
    });
    return {dialog, panel, buttons, cover, page, photo, find, caption, line, title, menu};
  }

  const state = () => pageState(pages.length, at);
  function showButtons(pressed) {
    const states = buttonStates(...pointer, pressed, state());
    for (const [button, {images}] of Object.entries(view.buttons)) {
      images.forEach((image, index) => { image.hidden = index !== states[button]; });
    }
  }
  function title() {
    view.dialog.setAttribute("aria-label", bookTitle(name));
    view.title.textContent = bookTitle(name);
  }
  function render() {
    const shown = state();
    title();
    view.line.textContent = pageLine(pages.length, at);
    view.cover.hidden = at >= 0;
    view.page.hidden = view.photo.hidden = at < 0;
    const missing = pages[at]?.missing;
    view.find.hidden = !missing;
    view.find.title = view.find.textContent = missing ? "Find " + missing + "..." : "";
    view.caption.hidden = !shown.caption;
    view.caption.value = shown.caption ? pages[at].caption : "";
    // aria-disabled rather than disabled, so that the pointer's events over the button still reach the window.
    view.buttons.previous.node.setAttribute("aria-disabled", String(!shown.previous));
    view.buttons.next.node.setAttribute("aria-disabled", String(!shown.next));
    showButtons(false);
    drawPhoto();
  }
  // A book page and an existing picture frame can draw the same gallery photo.
  async function galleryImage(shelf, item) {
    if (item.format === "bmp") return galleryBitmap(doc, shelf, item);
    const {width, height, rgba} = await shelf.pixels(item);
    const source = doc.createElement("canvas");
    source.width = width;
    source.height = height;
    const own = source.getContext("2d"), data = own.createImageData(width, height);
    data.data.set(rgba);
    own.putImageData(data, 0, 0);
    return source;
  }
  // The page's photo at its place, or bitmap 205 for a photo the gallery no longer keeps.
  async function drawPhoto() {
    const turn = ++drawing, canvas = view.photo, context = canvas.getContext("2d");
    context.clearRect(0, 0, canvas.width, canvas.height);
    if (at < 0) return;
    const page = pages[at];
    let bitmap;
    try {
      const shelf = page.photo && await getGallery();
      const item = shelf && pagePhoto(page, (await shelf.items()).filter(entry => entry.kind === "photo"));
      if (turn !== drawing) return;
      if (item) bitmap = await galleryImage(shelf, item);
      const source = bitmap ?? bitmaps.get(BOOK_WINDOW.missing);
      if (!item) await source.decode?.();
      if (turn !== drawing) return;
      context.imageSmoothingEnabled = false;
      context.drawImage(source, ...photoPlace(source.width, source.height, canvas.width, canvas.height));
    } catch (error) {
      if (turn === drawing) say("The page's photo could not be shown: " + error.message);
    } finally {
      bitmap?.close?.();
    }
  }

  // Keeps a changed book; answers whether it was kept.
  function keep(result) {
    try {
      savedText = keepBook(storage, name, result.pages, savedText);
      return true;
    } catch (error) {
      say("The Baby Book could not be kept: " + error.message);
      return false;
    }
  }
  // Leave a refused caption in the edit box for copying or a later retry.
  function saveCaption() {
    if (at < 0) return true;
    const result = setCaption(pages, at, view.caption.value);
    unsavedCaption = result.pages[at].caption !== pages[at].caption && !keep(result);
    if (!unsavedCaption) pages = result.pages;
    return !unsavedCaption;
  }
  // Shows a change of the pages once the book keeps it.
  function apply(result) {
    if (unsavedCaption || !keep(result)) return false;
    ({pages, at} = result);
    render();
    return true;
  }
  function turn(index) {
    at = index;
    render();
  }
  const warn = (text, caption) => askBox(doc, MESSAGE, {caption, text, buttons: ["ok"]});
  const question = (text, caption) => askBox(doc, MESSAGE, {caption, text, buttons: ["yes", "no"], initial: "no"})
    .then(answer => answer.button === "yes");

  // A saved portrait is just a source for a photo. Neither the baby's identity
  // nor the filename belongs in the gallery or determines which book gets it.
  async function choosePortrait(save) {
    const dibs = savedPortraitDibs(save), choices = [];
    try {
      for (const [index, dib] of dibs.entries()) {
        if (!dib) continue;
        const bytes = portraitBitmap(dib);
        try {
          const preview = await decodeBitmap(doc, bytes);
          choices.push({label: index ? "Second portrait" : "First portrait", bytes, preview});
        } catch {
          // A damaged or oversized portrait need not hide the other picture.
        }
      }
      if (!choices.length) throw new Error("No portrait in this .baby file could be shown.");
      const warning = choices.length < dibs.length ? "One portrait could not be shown. " : "";
      const answer = await askBox(doc, PICK_PORTRAIT, {buttons: ["ok", "cancel"],
        text: warning + "Use this photo in the book and gallery? The baby stays in the file.",
        items: choices.map(item => item.label), previews: choices.map(item => item.preview)});
      if (answer.button !== "ok") return null;
      const {label, bytes} = choices[answer.index];
      return {name: label + ".bmp", bytes};
    } finally {
      for (const {preview} of choices) preview.close?.();
    }
  }

  async function selectedPhoto(file) {
    const save = /\.baby$/i.test(file.name);
    const filename = save ? null : photoName(file.name);
    if (save && (!file.size || file.size > HOUSE_SAVE_BYTES)) throw new Error("Choose a .baby file up to 1 MiB.");
    if (!save && file.size > PHOTO_BYTES) throw new Error("Choose a Windows bitmap up to 16 MB.");
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes.length !== file.size) throw new Error("The whole " + (save ? ".baby file" : "bitmap") + " could not be read.");
    if (save) return choosePortrait(bytes);
    checkBitmap(bytes);
    return {name: filename, bytes};
  }

  // Add, Insert and Change open the original file chooser (0x500ee1, 0x500d22, 0x501146).
  // Keep a chosen file under a free name, just as File Manager does for an incoming book.
  async function pickedBitmap(shelf, file) {
    const bitmap = await selectedPhoto(file);
    if (!bitmap) return null;
    const photos = new Map((await shelf.items()).filter(item => item.kind === "photo").map(item => [item.key, item]));
    const target = await galleryBitmapName(bitmap, photos, load);
    const existing = photos.get(target.toLowerCase());
    if (existing) return existing;
    if (photos.size >= BABYZ_PHOTO_LIMIT) {
      throw new Error("The Picture Gallery is full. Choose a saved photo or delete one in the gallery first.");
    }
    if (unsavedCaption || storedBookText(storage, name) !== savedText) {
      throw new Error("This Baby Book changed. Check its latest pages and try again.");
    }
    const kept = await shelf.keep({name: target, bytes: bitmap.bytes});
    say(`The Picture Gallery keeps this photo as ${kept.name}.`);
    return kept;
  }

  async function pick(prompt, missing) {
    const shelf = await getGallery();
    const photos = (await shelf.items()).filter(item => item.kind === "photo" && (!missing || !item.damaged));
    // A filename can suggest a picture, never establish its identity. Let the player
    // choose a different file and recheck the gallery key and content after the choice.
    const suggested = missing ? photos.findIndex(item => item.key === missing.toLowerCase()) : 0;
    const items = photos.map(item => missing ? item.name : item.label || item.name);
    const answer = await askBox(doc, PICK_PHOTO, {text: missing ? "Find " + missing : prompt, items,
      chosen: suggested, buttons: ["ok", "cancel"]});
    if (answer.button === "cancel") return null;
    const chosen = answer.file ? await pickedBitmap(shelf, answer.file) : photos[answer.index];
    if (!chosen) return null;
    if ((await shelf.items()).some(item => item.key === chosen.key && item.id === chosen.id &&
        (!missing || !item.damaged))) return chosen;
    say("That photo was removed or changed. Choose a photo again.");
    return null;
  }
  // DoLoadPictureDialog (0x522319) starts in BabyPix. A frame also accepts
  // a file directly, even if the gallery cannot open or keep another photo.
  doc.addEventListener("babyz-select-picture", ({detail}) => {
    detail.choice = busy ? null : selectPicture(detail.available);
  });
  async function selectPicture(available) {
    busy = true;
    try {
      let shelf, photos = [], text = "Choose a saved photo or an indexed 8-bit BMP file.";
      try {
        shelf = await getGallery();
        photos = (await shelf.items()).filter(item => item.kind === "photo" && canFramePhoto(item));
      } catch {
        text = "The Picture Gallery is unavailable. Choose an indexed 8-bit BMP file.";
      }
      if (!available()) return;
      const items = photos.map(item => item.label ? item.label + " (" + item.name + ")" : item.name);
      const answer = await askBox(doc, PICK_PHOTO, {frame: true, caption: "Select a Picture", text, items,
        buttons: ["ok", "cancel"]});
      if (answer.button === "cancel" || !available()) return;
      if (answer.file) return {file: answer.file};
      const photo = photos[answer.index];
      if (!(await shelf.items()).some(item => item.key === photo.key && item.id === photo.id && canFramePhoto(item))) {
        say("That photo was removed or changed. Choose a photo again.");
        return;
      }
      return {bitmap: await galleryImage(shelf, photo)};
    } catch (error) {
      say("The picture could not be opened. " + error.message);
    } finally {
      busy = false;
    }
  }
  // delete_page (VA 0x4fee7b) and on_change_photo (VA 0x501146) ask about the
  // snapshot file. Only offer deletion once the book no longer needs it.
  async function replacePage(result) {
    const page = pages[at];
    if (!apply(result) || !page.photo?.own) return;
    const shelf = await getGallery();
    const item = pagePhoto(page, (await shelf.items()).filter(entry => entry.kind === "photo"));
    if (!item || snapshotInUse(storage, item) || !await question(deletePhoto(item.name), BOX_CAPTIONS.deletePhoto)) return;
    if (snapshotInUse(storage, item)) {
      say("The photo was kept in the Picture Gallery because a Baby Book page or picture frame may need it.");
      return;
    }
    const removed = await shelf.remove(item);
    if (!removed.ok && removed.code === "favorite") say(FAVORITE);
  }

  // on_export_photo (VA 0x50100d) copies the original bitmap. For a camera
  // photo use the game's file layout when it preserves every decoded colour.
  async function exportBitmap(shelf, item) {
    const colors = doc.getElementById("babyz-photo-palette")?.dataset.palette;
    if (item.format !== "jxl" || !colors) return (await shelf.download(item, "bmp")).bytes;
    return cameraBitmap(await shelf.pixels(item), colors, load);
  }

  const commands = {
    // Add Page to End and Insert Page check for a full book before they ask for the photo (VA 0x500ee1, 0x500d22).
    async add() {
      if (pages.length >= BOOK_PAGES) return warn(fullBook(name), BOX_CAPTIONS.add);
      const item = await pick(PICK_PROMPTS.add);
      if (item) return apply(addPage(pages, {key: item.key, id: item.id, own: false}));
    },
    async insert() {
      if (pages.length >= BOOK_PAGES) return warn(fullBook(name), BOX_CAPTIONS.insert);
      const item = await pick(PICK_PROMPTS.insert);
      if (item) return apply(insertPage(pages, at, {key: item.key, id: item.id, own: false}));
    },
    async delete() {
      if (!await question(DELETE_PAGE, BOX_CAPTIONS.deletePage)) return;
      return replacePage(deletePage(pages, at));
    },
    async move() {
      if (pages.length >= BOOK_PAGES) return warn(fullMove, BOX_CAPTIONS.move);
      const targets = moveTargets(pages.length, at);
      const answer = await askBox(doc, MOVE_PAGE, {items: targets.map(target => target.label),
        buttons: ["ok", "cancel"]});
      if (answer.button === "ok") return apply(movePage(pages, at, targets[answer.index].to));
    },
    async change() {
      const item = await pick(PICK_PROMPTS.change, pages[at].missing);
      if (!item || pagePhoto(pages[at], [item])) return;
      return replacePage(changePhoto(pages, at, {key: item.key, id: item.id, own: false}));
    },
    // on_export_photo asks for a destination (string 7875) before copying the bitmap.
    async export() {
      const shelf = await getGallery();
      const item = pagePhoto(pages[at], (await shelf.items()).filter(entry => entry.kind === "photo"));
      if (!item) return;
      const bytes = await exportBitmap(shelf, item);
      await saveBitmapAs(doc, bytes, download, {caption: "Please specify file to export the photo to",
        suggested: item.name.replace(/\.[^.]*$/, "") + ".bmp"});
    },
    previous: () => turn(previousPage(pages.length, at)),
    next: () => turn(nextPage(pages.length, at)),
    first: () => turn(firstPage()),
    last: () => turn(lastPage(pages.length, at)),
    close() {
      unsavedCaption = false;
      view.menu.hidden = true;
      view.panel.close();
    },
  };
  // A command the page allows now, one at a time.
  async function command(item) {
    view.menu.hidden = true;
    if (!state().menu[item]) return;
    if (unsavedCaption && !saveCaption()) {
      if (item === "close" && await question("This caption could not be saved. Close the Baby Book and discard " +
        "your edit?", "Unsaved caption")) commands.close();
      return;
    }
    if (item !== "close" && storedBookText(storage, name) !== savedText) {
      say("This Baby Book changed. Check its latest pages and try again.");
      return show(name);
    }
    await commands[item]();
  }
  // The buttons act when pressed: File opens the menu at (30, 30) of the window (on_file_button_depressed), Close
  // closes the book, and Previous and Next turn the page while they can.
  function press(button) {
    if (button === "file") return openMenu();
    if (button === "close") return command("close");
    if (state()[button]) return command(button);
  }
  function menuItems(holder, entries) {
    holder.replaceChildren?.();
    const shown = state().menu, touch = doc.defaultView.matchMedia?.("(pointer: coarse)").matches;
    for (const entry of entries) {
      if (!entry) {
        holder.append(doc.createElement("hr"));
        continue;
      }
      const node = doc.createElement("button");
      node.type = "button";
      node.setAttribute("role", "menuitem");
      node.textContent = entry.text;
      Object.assign(node.style, {display: "block", width: "100%", textAlign: "left", font: "inherit",
        border: "0", background: "transparent", padding: "2px 16px"});
      if (touch) node.style.minHeight = "36px";
      if (entry.items) {
        const wrap = doc.createElement("div"), list = doc.createElement("div");
        list.className = "babyz-classic-menu";
        list.setAttribute("role", "menu");
        list.hidden = true;
        Object.assign(list.style, {position: "absolute", left: "100%", top: "0", background: "#d4d0c8",
          border: "2px outset #fff", padding: "2px"});
        menuItems(list, entry.items);
        node.setAttribute("aria-haspopup", "menu");
        node.addEventListener("click", () => { list.hidden = !list.hidden; });
        // A tap also sends pointerenter. Only a mouse hover should open before the click.
        node.addEventListener("pointerenter", event => { if (event.pointerType === "mouse") list.hidden = false; });
        wrap.style.position = "relative";
        wrap.append(node, list);
        holder.append(wrap);
        continue;
      }
      node.disabled = !shown[entry.item];
      node.addEventListener("click", () => run(() => command(entry.item)));
      holder.append(node);
    }
  }
  function openMenu() {
    menuItems(view.menu, BOOK_MENU);
    view.menu.hidden = false;
  }

  // Runs a command of the player's, one at a time; what fails is said on the status line.
  async function run(action) {
    if (busy) return;
    busy = true;
    try {
      await action();
    } catch (error) {
      say("The Baby Book could not do that: " + error.message);
    } finally {
      busy = false;
    }
  }

  // Opens a baby's book at its last page, or at the cover of a book without pages.
  function show(owner, page) {
    let kept, text;
    try {
      text = storedBookText(storage, owner);
      kept = text === null ? [] : readBook(text);
    } catch (error) {
      say(error.message);
      return;
    }
    view ??= makeWindow();
    name = owner;
    savedText = text;
    pages = kept;
    at = page ?? openingPage(pages.length);
    render();
    if (!view.dialog.open) view.panel.show();
  }
  // Open Baby Book...: one book opens at once, more are chosen from the list (ChooseBabyBook, VA 0x501ee4).
  async function open() {
    if (view?.dialog.open) return;
    const names = bookNames(storage, babyNames());
    if (names.length === 1) return show(names[0]);
    const answer = await askBox(doc, CHOOSE_BOOK, {items: names, buttons: ["ok", "cancel"]});
    if (answer.button === "ok") return show(names[answer.index]);
  }

  // A portrait goes straight to its baby's book. A group photo offers the pictured
  // babies' books (dialog 201). Keep a book already open at the page the player chose.
  async function putPhoto(keepPhoto, adoptions) {
    if (busy) return say("The Baby Book is waiting for an answer in its own box.");
    busy = true;
    try {
      if (unsavedCaption && !saveCaption()) return;
      // A single portrait of the active resident needs the same rename checks as
      // a group shot. Prepared pages can still have a book without a roster.
      const currentHouse = typeof house === "function" ? house() : house;
      const ids = adoptions ?? (currentHouse && [currentHouse.active]);
      const pictured = ids && picturedBooks(storage, ids, currentHouse);
      let owners = pictured ?? [babyName() || typed], caption = NEW_CAPTION;
      if (owners.length > 1) {
        const items = owners.slice().sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
        const answer = await askBox(doc, GROUP_PHOTO, {items, buttons: ["ok", "cancel"]});
        if (answer.button !== "ok") return;
        owners = answer.indices.map(index => items[index]);
        caption = answer.caption;
      } else if (!owners[0]) {
        const answer = await askBox(doc, NAME_BOOK, {buttons: ["ok", "cancel"]});
        if (answer.button !== "ok") return;
        typed = typedBookName(answer.value);
        owners = [typed];
      }
      function checkNames() {
        if (pictured && picturedBooks(storage, ids, currentHouse).some((owner, index) => owner !== pictured[index])) {
          throw new Error("A baby in this photo was renamed. Choose the books again.");
        }
      }
      const ready = [];
      for (const owner of owners) {
        if (loadBook(storage, owner).length >= BOOK_PAGES) await warn(fullBook(owner), BOX_CAPTIONS.add);
        else ready.push(owner);
      }
      if (!ready.length) return;
      checkNames();
      const saved = await keepPhoto();
      if (!saved) return;
      checkNames();
      const changes = appendBookPhoto(storage, ready, saved, caption);
      const last = ready.at(-1);
      say(ready.length === 1 ?
        `The photo is kept in the Picture Gallery as ${saved.name} and is the last page of ${last}'s Baby Book.` :
        `The photo is kept in the Picture Gallery as ${saved.name} and in ${ready.length} Baby Books.`);
      if (!view?.dialog.open) return show(last);
      const open = changes.find(change => change.name.toLowerCase() === name.toLowerCase());
      if (open && !unsavedCaption) {
        savedText = open.after;
        pages = open.result.pages;
        at = Math.min(at, pages.length - 1);
        render();
      }
    } catch (error) {
      say("The Baby Book could not do that: " + error.message);
    } finally {
      busy = false;
    }
  }

  const opener = doc.createElement("button");
  opener.type = "button";
  opener.id = IDS.open;
  opener.textContent = "Baby Book";
  opener.setAttribute("aria-haspopup", "dialog");
  opener.addEventListener("click", () => run(open));
  const photos = doc.getElementById(IDS.photos);
  if (photos) photos.after(opener);
  // Ctrl+Z, accelerator table 125's key for Open Baby Book..., outside a box the player types in.
  doc.addEventListener("keydown", event => {
    if (!openBookKey(event)) return;
    event.preventDefault();
    run(open);
  });
  function renamed(before, after) {
    if (!view?.dialog.open || name.toLowerCase() !== before.toLowerCase()) return;
    name = after;
    title();
  }
  return {open: () => run(open), putPhoto, get busy() { return busy; }, renamed};
}
