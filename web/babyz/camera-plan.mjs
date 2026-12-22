// What the house page's camera does, apart from the page and the canvas that camera.mjs works with
// (babyz/photos-and-baby-book.md#the-camera-on-the-house-page): the rectangle a photo covers, the layers of the room it
// draws and in which order, the photo dialog's layout and choices, and its texts.

// XStage::DrawPicture fills a photo without the background with palette index 245 (VA 0x4f66fb), white in every
// room's palette.
export const PHOTO_FILL = "#ffffff";
// The kinds of photo of BabyPhotos::DoPhotoDialog (VA 0x505342): the baby photographed last, the next baby, and every
// baby at once.
export const PHOTO_KINDS = Object.freeze({another: 0, other: 1, all: 2});
// Dialog 135, "Babyz Photo Shoot", in dialog units of its font, MS Sans Serif 8, as the executable's resource has it
// (tests/babyz/test_installed_media.py compares them): the size line 0x455, the photo's place 0x456, the buttons and
// the two boxes. The original's Auto Save box adds "(Turn this Off in General Options)". The page has no General
// Options, and a pointer to its own box does not fit the box's place in every font, so the box says "Auto Save Photos"
// and its tooltip names the page's box (AUTO_SAVE_HINT).
export const PHOTO_DIALOG = Object.freeze({caption: "Babyz Photo Shoot", width: 231, height: 261,
  controls: Object.freeze([
  {id: 1109, name: "note", rect: [27, 4, 177, 20]},
  {id: 1110, name: "photo", rect: [5, 31, 221, 139]},
  {id: 1052, name: "another", text: "Take Another Photo", rect: [5, 176, 87, 14]},
  {id: 1, name: "save", text: "Save", rect: [97, 176, 49, 14]},
  {id: 1213, name: "book", text: "Put in Babybook", rect: [149, 176, 77, 14]},
  {id: 1053, name: "other", text: "Take Other Babyz Photos", rect: [5, 195, 87, 14]},
  {id: 2, name: "cancel", text: "Cancel", rect: [97, 195, 49, 14]},
  {id: 1214, name: "frame", text: "Put in new picture frame", rect: [149, 195, 77, 33]},
  {id: 1054, name: "all", text: "Take All Babyz Photos", rect: [5, 214, 87, 14]},
  {id: 9, name: "help", text: "Help", rect: [97, 214, 49, 14]},
  {id: 1055, name: "background", text: "Include background in photo", rect: [27, 233, 181, 10]},
  {id: 1051, name: "autoSave", text: "Auto Save Photos", rect: [27, 246, 181, 10]},
])});
export const AUTO_SAVE_HINT = "You can also turn Auto Save on or off beside the Picture Gallery button.";
// MS Sans Serif 8 has dialog base units of 6 by 13 pixels: a dialog unit is a quarter of the one and an eighth of the
// other.
export const dialogPixels = ([x, y, w, h]) => [x * 6 / 4, y * 13 / 8, w * 6 / 4, h * 13 / 8];

// String 7006, with the size of the picture as MakePictureFromRect makes it: an 8-bit bitmap of a 40-byte header, a
// 256-colour palette and rows of whole 4-byte words (VA 0x47c782, 0x47c7a7). PhotoDlgProc names its size in units of
// 1000 bytes (VA 0x504189).
export function photoNote(width, height) {
  const size = 40 + 256 * 4 + Math.ceil(width / 4) * 4 * height;
  return `Do you want to save this photo?\n  It will take ${Math.floor(size / 1000)}K of disk space.`;
}
// Warning 0x20 when the room has no baby to photograph.
export const NO_BABY = "There are no Babyz out to photograph. Please bring one out before you start taking pictures.";
// Warning 0x21 names the limit plus 1 in the original
// (babyz/bugs/original/the-photo-limit-warning-names-one-photo-too-many.md). The page names the limit itself, the
// number of photos the gallery keeps.
export const autoSaveFull = limit => `You cannot Auto Save more than ${limit} Babyz photos.  ` +
  "Please delete some to make more room.";
// The original's Save writes the bitmap wherever the player names it. The gallery keeps photos under its numbered
// names only, so Save stops at the same limit.
export const saveFull = limit => `The Picture Gallery already keeps ${limit} Babyz photos. ` +
  "Please delete some to make more room.";

// PhotoDlgProc enables Take Another Photo with a baby to photograph and the other two take buttons with more than one
// (VA 0x504189, WM_INITDIALOG and message 0x85d).
export const takeButtons = count => ({another: count > 0, other: count > 1, all: count > 1});
// The take buttons keep their kind for the camera button: Take All Babyz Photos keeps every baby, the other two one
// (g_DlgGlobals field 0x34 set to 2 or 0).
export const keptKind = kind => kind === PHOTO_KINDS.all ? PHOTO_KINDS.all : PHOTO_KINDS.another;

// The baby a photo is of and the babies it holds: the one photographed last while it is still listed, otherwise the
// first; Take Other Babyz Photos moves on to the next only when more than one is listed; Take All holds every one.
// Answers null with no baby.
export function photoSubjects(babies, last, kind) {
  if (!babies.length) return null;
  let index = Math.max(0, babies.indexOf(last));
  if (kind === PHOTO_KINDS.other && babies.length > 1) index = (index + 1) % babies.length;
  return {subject: babies[index], babies: kind === PHOTO_KINDS.all ? babies : [babies[index]]};
}

const union = (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
export const overlaps = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

// BabyPhotos::GetPhotoRectAndList (VA 0x504e17): the babies' rectangle, then every sprite that can be photographed and
// overlaps that first rectangle, each widening the photo to hold it whole. The right edge is then rounded up to a
// multiple of 4 (VA 0x5052ab). babies: their rectangles; sprites: [{rect}]; rectangles are [left, top, right, bottom]
// in room pixels. Answers the photo's rectangle and the sprites that joined it. The original keeps a crib out unless
// the background is included. The Nursery uses the visible front of the crib for that check.
export function photoRect(babies, sprites) {
  const first = babies.reduce(union);
  let rect = first;
  const joined = [];
  for (const sprite of sprites) {
    if (!overlaps(sprite.rect, first)) continue;
    joined.push(sprite);
    rect = union(rect, sprite.rect);
  }
  if (rect[2] % 4) rect = [rect[0], rect[1], Math.trunc(rect[2] / 4) * 4 + 4, rect[3]];
  return {rect, joined};
}

// A box of the page in room pixels: the scene's box is the whole room at its own size.
export function roomBox(box, scene, [width, height]) {
  const x = width / scene.width, y = height / scene.height;
  return [(box.left - scene.left) * x, (box.top - scene.top) * y, (box.right - scene.left) * x,
    (box.bottom - scene.top) * y];
}
// The whole pixels a box touches, and the pixels of a layer, whose edges lie on pixels of the room.
const EPSILON = 1e-6;
export const covered = ([l, t, r, b]) => [Math.floor(l + EPSILON), Math.floor(t + EPSILON), Math.ceil(r - EPSILON),
  Math.ceil(b - EPSILON)];
export const snapped = rect => rect.map(Math.round);

// The layers of a room's scene the photo draws, in the order the page draws them (web/babyz/draw-order.mjs): its
// pictures, canvases and drawings that show, without the bar and the house (house-controls) that lie over the room.
// The drawing of a toy in the baby's hands has opacity 0, as the baby's own drawing shows that toy.
const DRAWN = new Set(["img", "canvas", "svg"]);
export const photoLayers = (scene, visible) => Array.from(scene.children).filter(node =>
  node.id !== "house-controls" && DRAWN.has(node.localName) && node.getAttribute("opacity") !== "0" && visible(node))
  .sort((a, b) => a.style.zIndex - b.style.zIndex);

// The ids that an element's references name: href and xlink:href "#id", and url(#id) in any attribute.
export function referencedIds(attributes) {
  const ids = [];
  for (const {name, value} of attributes) {
    if ((name === "href" || name === "xlink:href") && value.startsWith("#")) ids.push(value.slice(1));
    for (const match of value.matchAll(/url\(\s*['"]?#([^'")\s]+)['"]?\s*\)/g)) ids.push(match[1]);
  }
  return ids;
}

// A drawing becomes an image of its own for the canvas, and such an image falls under the page's content policy: it
// loads no picture, data: included, and applies no style attribute. So a drawing's pictures are drawn on the canvas
// one by one, and only its shapes go into the images, in runs between the pictures, with presentation attributes.
// Elements that hold what others refer to. They are kept even where the page does not draw them, and draw nothing.
export const RESOURCES = new Set(["defs", "symbol", "clipPath", "mask", "pattern", "linearGradient", "radialGradient",
  "filter", "marker"]);
// Whether a node draws a picture: an <image>, or a part or a <use> of one. resolve(use) answers the element it uses.
function holdsImage(node, resolve, seen = new Set()) {
  if (node.localName === "image") return true;
  if (node.localName === "use") {
    const target = resolve(node);
    if (!target || seen.has(target)) return false;
    seen.add(target);
    return holdsImage(target, resolve, seen);
  }
  return Array.from(node.children).some(child => !RESOURCES.has(child.localName) && holdsImage(child, resolve, seen));
}
// Where a node stands to the parts a photo keeps: "in" one of them (or every node without keep), "holds" one, or
// "out".
export const keepPlace = keep => node => !keep || keep.some(kept => kept === node || kept.contains(node)) ? "in" :
  keep.some(kept => node.contains(kept)) ? "holds" : "out";
// What a drawing paints, in its order: {vector: node} for a part without pictures, {image, uses} for a picture, with
// the <use> elements that place it when it is drawn through them. visible(node) says whether the page shows a part
// of the drawing, shown(node) a part of an element used; place(node) is keepPlace's answer. A part with no picture
// inside an element used for a picture is not drawn: the pages have none.
export function paintItems(root, {visible, shown = visible, place = keepPlace(null), resolve}) {
  const items = [];
  const walk = (node, uses) => {
    for (const child of node.children) {
      const inside = uses.length > 0;
      if (RESOURCES.has(child.localName) || !(inside ? shown : visible)(child)) continue;
      const where = inside ? "in" : place(child);
      if (where === "out") continue;
      if (where === "in" && !holdsImage(child, resolve)) {
        if (!inside) items.push({vector: child});
      } else if (child.localName === "image") items.push({image: child, uses});
      else if (child.localName === "use") {
        const target = resolve(child);
        if (!target || !shown(target)) continue;
        if (target.localName === "image") items.push({image: target, uses: [...uses, child]});
        else walk(target, [...uses, child]);
      } else walk(child, uses);
    }
  };
  walk(root, []);
  return items;
}
// The items in runs: consecutive shapes in one {vectors}, each picture on its own.
export function paintRuns(items) {
  const runs = [];
  for (const item of items) {
    const last = runs.at(-1);
    if (item.vector && last?.vectors) last.vectors.push(item.vector);
    else runs.push(item.vector ? {vectors: [item.vector]} : item);
  }
  return runs;
}

// A drawing's text without what its image could not use: no picture, style, script or foreign content, no style
// attribute, no event handler, no data: value and no reference that leaves the drawing. root names attributes that
// replace the drawing's own on its outermost element.
const SKIPPED = new Set(["image", "style", "script", "foreignObject"]);
const ESCAPES = {"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"};
const escaped = text => text.replace(/[&<>"]/g, character => ESCAPES[character]);
export function drawingText(node, root = null) {
  if (SKIPPED.has(node.localName)) return "";
  const own = Array.from(node.attributes, ({name, value}) => [name, value])
    .filter(([name]) => !root || !(name in root));
  const attributes = [...own, ...Object.entries(root ?? {})].flatMap(([name, value]) => {
    if (name === "style" || name.startsWith("on") || /^\s*data:/i.test(value)) return [];
    if (name === "href" || name === "xlink:href") return value.startsWith("#") ? [` href="${escaped(value)}"`] : [];
    return [` ${name}="${escaped(String(value))}"`];
  });
  const children = Array.from(node.children, child => drawingText(child)).join("");
  return `<${node.localName}${attributes.join("")}>${children}</${node.localName}>`;
}

// The shapes of a <clipPath> the canvas can clip to: [x, y, width, height] of each <rect>, the d of each <path>.
export function clipShapes(clip) {
  const number = (node, name) => Number(node.getAttribute(name) ?? 0);
  return Array.from(clip.children).flatMap(node => node.localName === "rect" ?
    [{rect: ["x", "y", "width", "height"].map(name => number(node, name))}] :
    node.localName === "path" ? [{path: node.getAttribute("d") ?? ""}] : []);
}

// 2D matrices as [a, b, c, d, e, f]: the product of two, and a matrix of the page (client pixels) as one of the photo,
// whose origin is the photo rectangle's top left in room pixels.
export const multiply = ([a, b, c, d, e, f], [g, h, i, j, k, l]) =>
  [a * g + c * h, b * g + d * h, a * i + c * j, b * i + d * j, a * k + c * l + e, b * k + d * l + f];
export function photoMatrix(matrix, scene, [width, height], rect) {
  const x = width / scene.width, y = height / scene.height;
  return multiply([x, 0, 0, y, -scene.left * x - rect[0], -scene.top * y - rect[1]], matrix);
}

// Where a photo of width by height shows in the dialog's place for it: PhotoDlgProc paints it at its own size in the
// middle, or, when it is wider or higher than the place, scaled to fit it with its proportions kept (VA 0x504189).
export function previewPlace(width, height, boxWidth, boxHeight) {
  let w = width, h = height;
  if (w > boxWidth || h > boxHeight) {
    const scale = Math.min(boxWidth / w, boxHeight / h);
    w = Math.max(1, Math.floor(w * scale));
    h = Math.max(1, Math.floor(h * scale));
  }
  return [Math.floor((boxWidth - w) / 2), Math.floor((boxHeight - h) / 2), w, h];
}

// A canvas's RGBA pixels as the RGB that the photo's PNG holds.
export function rgbOf(rgba) {
  const rgb = new Uint8Array(rgba.length / 4 * 3);
  for (let p = 0, q = 0; p < rgba.length; p += 4, q += 3) {
    rgb[q] = rgba[p];
    rgb[q + 1] = rgba[p + 1];
    rgb[q + 2] = rgba[p + 2];
  }
  return rgb;
}

// Sprite_Pict::DrawPictureTo (0x6a3978) centres small photos at their original size. A larger one has room
// for a three-pixel border and three more pixels of backing on each side.
export function framePlace(width, height, innerWidth, innerHeight) {
  let w = width, h = height;
  if (w > innerWidth || h > innerHeight) {
    const availableWidth = Math.max(0, innerWidth - 12), availableHeight = Math.max(0, innerHeight - 12);
    if (availableHeight * w > availableWidth * h) {
      h = Math.floor(h * availableWidth / w);
      w = availableWidth;
    } else {
      w = Math.floor(w * availableHeight / h);
      h = availableHeight;
    }
  }
  return [Math.floor(innerWidth / 2) - Math.floor(w / 2), Math.floor(innerHeight / 2) - Math.floor(h / 2), w, h];
}
