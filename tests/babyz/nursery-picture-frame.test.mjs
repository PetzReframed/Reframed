import assert from "node:assert/strict";
import test from "node:test";
import { bindPictureCopy, bindPictureFrame, pictureRect, pictureWithRoomPalette } from "../../tools/babyz/picture_frame.mjs";

function bitmapFile(bits, compression = 0, planes = 1) {
  const data = new ArrayBuffer(54);
  const view = new DataView(data);
  view.setUint16(0, 0x424d);
  view.setUint32(14, 40, true);
  view.setInt32(18, 10, true);
  view.setInt32(22, 8, true);
  view.setUint16(26, planes, true);
  view.setUint16(28, bits, true);
  view.setUint32(30, compression, true);
  return new Blob([data]);
}

test("a frame taken from the Attic opens its own BMP picker in the room where the hand left it", async () => {
  const palette = Array(256).fill("#000000");
  palette[40] = "#444444";
  palette[96] = "#eeeeee";
  const shown = [], painted = [], status = {};
  const scenes = [{dataset: {heldToy: "rattle"}}, {dataset: {}}];
  let scene = scenes[0];
  const frame = {closest: () => scene, addEventListener(type, fn) { this[type] = fn; }};
  const input = {isConnected: false, ownerDocument: {body: {append(node) { node.isConnected = true; }}},
                 click() { assert.ok(this.isConnected); this.opened = true; }, remove() { this.isConnected = false; },
                 addEventListener(type, fn) { this[type] = fn; }};
  const ctx = {fillRect() { painted.push(this.fillStyle); }, drawImage() {}};
  const canvas = {dataset: {palette: palette.join(",")}, getContext: () => ctx,
                  toDataURL: () => "data:image/png;base64,chosen"};
  const doc = {getElementById: id => id === "baby-touch" ? status : {content: {}},
               importNode: () => ({querySelector: tag => ({input, canvas})[tag]})};
  const options = {frame, width: 40, height: 30, picture: "data:image/png;base64,old",
                   show: (...args) => shown.push(args)};
  const decode = async () => ({width: 10, height: 8, close() {}});
  await bindPictureCopy(doc, options, decode, async () => ({width: 30, height: 40}));
  assert.deepEqual(shown, []); // Ignore a saved inset with the wrong dimensions.
  const menu = new Event("contextmenu", {cancelable: true});
  frame.contextmenu(menu);
  assert.ok(menu.defaultPrevented && !input.opened);
  scene = scenes[1];
  scene.querySelector = () => null;
  frame.contextmenu(menu);
  assert.ok(input.opened);
  input.cancel();
  assert.equal(input.isConnected, false);
  frame.contextmenu(menu);
  input.files = [bitmapFile(24)];
  await input.change();
  assert.equal(input.isConnected, false);
  assert.match(status.textContent, /8-bit BMP/);
  assert.deepEqual(shown, []);
  frame.contextmenu(menu);
  const bytes = new Uint8Array(58);
  bytes.set(new Uint8Array(await bitmapFile(8).arrayBuffer()));
  const header = new DataView(bytes.buffer);
  header.setUint32(10, 58, true);
  header.setUint32(46, 1, true);
  input.files = [new Blob([bytes])];
  await input.change();
  assert.deepEqual([canvas.width, canvas.height], [40, 30]);
  assert.deepEqual(painted, [palette[40], palette[96]]);
  assert.equal(status.textContent, "");
  assert.deepEqual(shown, [["data:image/png;base64,chosen", false]]);
  await bindPictureCopy(doc, {...options, picture: shown[0][0]}, decode, async () => ({width: 40, height: 30}));
  assert.deepEqual(shown[1], ["data:image/png;base64,chosen", true]);
});

test("Right tap chooses a picture once on release without picking up the frame", () => {
  const room = {hidden: false}, scene = {dataset: {}, querySelector: () => null, closest: () => room};
  const frame = Object.assign(new EventTarget(), {dataset: {}, closest: () => scene,
    setPointerCapture(id) { this.captured = id; }});
  const input = new EventTarget(), canvas = {dataset: {palette: Array(256).fill("#000000").join(",")}};
  let choices = 0, grabs = 0;
  const doc = {getElementById: () => ({content: {}}),
    importNode: () => ({querySelector: tag => ({input, canvas})[tag]}),
    dispatchEvent({type, detail}) {
      assert.equal(type, "babyz-select-picture");
      choices++;
      detail.choice = null;
    }};
  bindPictureCopy(doc, {frame, width: 40, height: 30}, null);
  frame.addEventListener("pointerdown", event => { if (event.button === 0) grabs++; });
  const send = (type, extra = {}) => frame.dispatchEvent(Object.assign(new Event(type, {cancelable: true}),
    {pointerId: 3, pointerType: "touch", button: 0, isPrimary: true, ...extra}));
  const tap = () => assert.equal(send("pointerdown", {babyzRightTap: true}), false);
  tap();
  assert.equal(frame.captured, 3);
  send("pointerup", {pointerId: 4});
  assert.equal(send("contextmenu"), false);
  assert.equal(choices, 0);
  send("pointerup");
  send("lostpointercapture");
  send("contextmenu");
  assert.equal(choices, 1);
  for (const event of ["pointercancel", "lostpointercapture"]) {
    tap();
    send(event);
    send("pointerup");
  }
  scene.dataset.heldToy = "rattle";
  tap();
  delete scene.dataset.heldToy;
  send("pointerup");
  tap();
  room.hidden = true;
  send("pointerup");
  room.hidden = false;
  assert.deepEqual([choices, grabs], [1, 0]);
  assert.equal(send("pointerdown"), true);
  send("pointerup");
  send("pointerdown", {pointerType: "mouse", button: 2});
  send("contextmenu", {pointerType: "mouse", button: 2});
  assert.deepEqual([choices, grabs], [2, 1]);
});

test("the frame picker leaves a travelling copy alone until a valid photo arrives in its own room", async () => {
  const room = {hidden: false}, scene = {dataset: {}, querySelector: () => null, closest: () => room};
  const frame = {dataset: {}, closest: () => scene, addEventListener(type, fn) { this[type] = fn; }};
  const input = {addEventListener() {}, click: () => assert.fail("the gallery handles the selection")};
  const paints = [], shown = [], status = {}, png = "data:image/png;base64,new";
  const canvas = {dataset: {palette: Array(256).fill("#000000").join(",")}, toDataURL: () => png,
    getContext: () => ({fillRect() {}, drawImage: (...args) => paints.push(args)})};
  let finish, closed = 0;
  const doc = {getElementById: id => id === "baby-touch" ? status : {content: {}},
    importNode: () => ({querySelector: tag => ({input, canvas})[tag]}),
    dispatchEvent({type, detail}) {
      assert.equal(type, "babyz-select-picture");
      assert.ok(detail.available());
      detail.choice = new Promise(resolve => { finish = resolve; });
    }};
  const open = () => frame.contextmenu(new Event("contextmenu", {cancelable: true}));
  const bitmap = {width: 10, height: 8, close() { closed++; }};
  await bindPictureCopy(doc, {frame, width: 40, height: 30, show(url, restored) {
    shown.push([url, restored]);
    return false;
  }}, () => assert.fail("a gallery photo is already decoded"));
  const cancelled = open();
  finish();
  await cancelled;
  const late = open();
  room.hidden = true;
  finish({bitmap});
  await late;
  assert.equal(closed, 1);
  assert.deepEqual(shown, []);
  assert.deepEqual(paints, []);
  room.hidden = false;
  const accepted = open();
  finish({bitmap});
  await accepted;
  assert.equal(closed, 2);
  assert.deepEqual(paints, [[bitmap, 15, 11, 10, 8]]);
  assert.deepEqual(shown, [[png, false]]);
  assert.match(status.textContent, /could not be saved/);
});

test("the Nursery button can show a gallery photo even when the browser refuses to replace the saved inset", async () => {
  const scene = {dataset: {}, querySelector: () => null};
  const frame = {closest: () => scene, querySelector: () => null, addEventListener() {}};
  const canvas = {hidden: true, width: 40, height: 30, dataset: {storageKey: "picture"},
    toDataURL: () => "data:image/png;base64,new", getContext: () => ({fillRect() {}, drawImage() {}})};
  const button = {addEventListener(type, fn) { this[type] = fn; }}, status = {};
  const nodes = {"choose-picture": button, "picture-file": {addEventListener() {}}, "red-picture-frame": frame,
    "picture-status": status, "chosen-picture": canvas};
  const doc = {getElementById: id => nodes[id], dispatchEvent({detail}) {
    detail.choice = Promise.resolve({bitmap: {width: 4, height: 3}});
  }};
  let writes = 0;
  const storage = {getItem: () => null, setItem() { writes++; throw new Error("Quota exceeded"); }};
  await bindPictureFrame(doc, null, () => storage);
  await button.click();
  assert.equal(writes, 1);
  assert.equal(canvas.hidden, false);
  assert.match(status.textContent, /could not be saved/);
});

test("the Nursery frame keeps its selected picture when an extended Windows DIB is chosen", async () => {
  function picture(headerSize) {
    const offset = 14 + headerSize + 8;
    const bytes = new Uint8Array(offset + 4), view = new DataView(bytes.buffer);
    view.setUint16(0, 0x424d);
    view.setUint32(2, bytes.length, true);
    view.setUint32(10, offset, true);
    view.setUint32(14, headerSize, true);
    view.setInt32(18, 1, true);
    view.setInt32(22, 1, true);
    view.setUint16(26, 1, true);
    view.setUint16(28, 8, true);
    view.setUint32(34, 4, true);
    view.setUint32(46, 2, true);
    if (headerSize >= 108) view.setUint32(70, 0x73524742, true); // LCS_sRGB
    bytes.set([90, 60, 30, 0], offset - 4);
    bytes[offset] = 1;
    return new Blob([bytes], {type: "image/bmp"});
  }
  const writes = [], decodes = [], paints = [];
  const canvas = {dataset: {storageKey: "picture"}, width: 20, height: 20, hidden: true,
    getContext: () => ({fillRect() {}, drawImage(image) { paints.push(image); }}), toDataURL: () => "chosen"};
  const input = {addEventListener(type, handler) { this[type] = handler; }};
  const status = {};
  const nodes = {"choose-picture": {addEventListener() {}}, "picture-file": input,
    "chosen-picture": canvas, "picture-status": status};
  await bindPictureFrame({getElementById: id => nodes[id]}, async file => {
    decodes.push(file);
    return {width: 1, height: 1, close() {}};
  }, () => ({getItem: () => null, setItem: (key, value) => writes.push([key, value])}));
  input.files = [picture(40)];
  await input.change();
  assert.equal(canvas.hidden, false);
  for (const size of [108, 124]) {
    input.files = [picture(size)];
    await input.change();
    assert.match(status.textContent, /40-byte Windows bitmap header/);
  }
  assert.equal(decodes.length, 1);
  assert.equal(paints.length, 1);
  assert.deepEqual(writes, [["picture", "chosen"]]);
});

test("the picture frame centers small pictures and scales oversized pictures inside its six-pixel margin", () => {
  assert.deepEqual(pictureRect(40, 30, 11, 5), [15, 13, 11, 5]);
  assert.deepEqual(pictureRect(40, 30, 160, 40), [6, 12, 28, 7]);
  assert.deepEqual(pictureRect(40, 30, 40, 160), [18, 6, 4, 18]);
});

test("the picture frame maps imported BMP colors through the Nursery palette", async () => {
  const bytes = new Uint8Array(70);
  const view = new DataView(bytes.buffer);
  view.setUint32(14, 40, true);
  view.setUint32(10, 66, true);
  view.setUint32(46, 3, true);
  bytes.set([0x56,0x34,0x12,0, 0x5b,0x3e,0x10,0, 0xa5,0x71,0x8f,0, 2,1,0,0], 54);
  const room = Array(256).fill("#000000");
  room[0] = "#123456";
  room[1] = "#103e5b";
  room[247] = "#1a3b5c";
  room[10] = "#8877a9";
  room[11] = "#8877ab";
  const source = new Blob([bytes]);
  const mapped = await pictureWithRoomPalette(source, bytes.buffer, room);
  const copy = new Uint8Array(await mapped.arrayBuffer());
  // Index 0 uses the last reserved-color override, index 1 keeps its exact match,
  // and the last entry chooses the earlier color equidistant from #8877aa.
  assert.deepEqual([...copy.slice(54, 66)], [0x5c,0x3b,0x1a,0, 0x5b,0x3e,0x10,0, 0xa9,0x77,0x88,0]);
  assert.deepEqual(copy.slice(66), bytes.slice(66));
  assert.deepEqual(new Uint8Array(await source.arrayBuffer()), bytes);
  view.setUint32(10, 62, true);
  await assert.rejects(pictureWithRoomPalette(source, bytes.buffer, room), /palette/);
});

test("the Nursery restores the saved picture without replacing a newer selection", async () => {
  const key = "babyz:Nursery:picture:red";
  const values = new Map();
  const storage = {getItem: k => values.get(k), setItem: (k, v) => values.set(k, v)};
  const png = "data:image/png;base64,authored";
  const saved = {width: 40, height: 30};
  const chosen = {width: 10, height: 8, close() {}};
  function enter(decodeInset) {
    const drawn = [];
    const canvas = {width: 40, height: 30, hidden: true, dataset: {storageKey: key},
      getContext: () => ({fillRect() {}, drawImage(image) { drawn.push(image); }}), toDataURL: () => png};
    const input = {files: [bitmapFile(8)], addEventListener(type, handler) { this[type] = handler; }};
    const nodes = {"picture-file": input, "chosen-picture": canvas, "picture-status": {},
      "choose-picture": {addEventListener() {}}};
    const restored = bindPictureFrame({getElementById: id => nodes[id]}, async () => chosen, () => storage, decodeInset);
    return {input, restored, drawn};
  }
  const first = enter(async () => saved);
  await first.input.change();
  assert.equal(values.get(key), png);
  const next = enter(async url => { assert.equal(url, png); return saved; });
  await next.restored;
  assert.deepEqual(next.drawn, [saved]);
  let finish;
  const racing = enter(() => new Promise(resolve => { finish = resolve; }));
  await racing.input.change();
  finish(saved);
  await racing.restored;
  assert.deepEqual(racing.drawn, [chosen]);
});

test("two imported picture frames select, reject and restore photos independently", async () => {
  const nodes = {}, values = new Map(), draws = new Map();
  const doc = {getElementById: id => nodes[id]};
  const storage = {getItem: k => values.get(k), setItem: (k, v) => values.set(k, v)};
  function bind(suffix) {
    const key = "babyz:Nursery:picture:red" + suffix;
    const input = {files: [], click() { this.opened = true; }, addEventListener(type, fn) { this[type] = fn; }};
    const button = {addEventListener(type, fn) { this[type] = fn; }};
    const status = {textContent: ""};
    const canvas = {width: 40, height: 30, hidden: true, dataset: {storageKey: key},
      getContext: () => ({fillRect() {}, drawImage(image) { draws.set(suffix, image); }}),
      toDataURL: () => "data:image/png;base64," + suffix};
    for (const [id, element] of Object.entries({"choose-picture": button, "picture-file": input,
      "picture-status": status, "chosen-picture": canvas})) nodes[id + suffix] = element;
    const restored = bindPictureFrame(doc, async () => ({width: 10, height: 10, close() {}}), () => storage,
      async url => ({width: 40, height: 30, url}), suffix);
    return {input, button, status, canvas, restored};
  }
  const a = bind("-21"), b = bind("-21-2");
  b.button.click();
  assert.equal(b.input.opened, true);
  assert.equal(a.input.opened, undefined);
  b.input.files = [bitmapFile(8)];
  await b.input.change();
  a.input.files = [bitmapFile(4)];
  await a.input.change();
  assert.equal(b.canvas.hidden, false);
  assert.equal(a.canvas.hidden, true);
  assert.equal(b.status.textContent, "");
  assert.match(a.status.textContent, /8-bit/);
  a.input.files = [bitmapFile(8)];
  await a.input.change();
  await Promise.all([bind("-21").restored, bind("-21-2").restored]);
  for (const suffix of ["-21", "-21-2"]) assert.equal(draws.get(suffix).url, "data:image/png;base64," + suffix);
});

test("right-clicking a moving Nursery frame opens its chooser and old pictures restore inside the frame", async () => {
  const key = "babyz:Nursery:picture:red-19", png = "data:image/png;base64,saved";
  const image = {display: "none", setAttribute(name, value) { this[name] = value; },
                 removeAttribute(name) { delete this[name]; }};
  const input = {addEventListener() {}, click() { this.opened = true; }};
  const canvas = {hidden: true, dataset: {storageKey: key}, width: 40, height: 30,
    getContext: () => ({drawImage() {}}), toDataURL: () => png};
  const scene = {dataset: {heldToy: "rattle"}, querySelector: () => null};
  const frame = {querySelector: () => image, closest: () => scene,
                 addEventListener(type, fn) { this[type] = fn; }};
  const nodes = {"red-picture-frame-19": frame, "picture-file-19": input, "chosen-picture-19": canvas,
    "picture-status-19": {}, "choose-picture-19": {addEventListener() {}}};
  await bindPictureFrame({getElementById: id => nodes[id]}, null,
    () => ({getItem: name => name === key ? png : null}), async () => ({width: 40, height: 30}), "-19");
  assert.equal(image.href, png);
  assert.equal(image.display, undefined);
  assert.equal(canvas.hidden, true);
  const event = new Event("contextmenu", {cancelable: true});
  frame.contextmenu(event);
  assert.ok(event.defaultPrevented && !input.opened);
  delete scene.dataset.heldToy;
  frame.contextmenu(event);
  assert.ok(input.opened);
});

test("choosing a picture updates only the inset and cancel or a rejected bitmap preserves it", async () => {
  const events = {};
  const paints = [];
  let opened = 0;
  const button = {addEventListener: (type, callback) => events[type] = callback};
  const input = {...button, click: () => opened++, files: []};
  const context = {
    fillRect(...rect) { paints.push([this.fillStyle, ...rect]); },
    drawImage(image, ...rect) { paints.push([image.width, ...rect]); },
  };
  const canvas = {width: 40, height: 30, hidden: true, dataset: {mat: "mat", border: "border"},
    getContext: () => context};
  const status = {textContent: ""};
  const elements = {"choose-picture": button, "picture-file": input, "chosen-picture": canvas, "picture-status": status};
  const bitmap = {width: 10, height: 8, close() {}};
  bindPictureFrame({getElementById: id => elements[id]}, async () => bitmap);
  events.click();
  assert.equal(opened, 1);
  input.files = [bitmapFile(8)];
  await events.change();
  assert.equal(canvas.hidden, false);
  assert.deepEqual(paints, [["mat", 0, 0, 40, 30], ["border", 12, 8, 16, 14], [10, 15, 11, 10, 8]]);
  input.files = [];
  await events.change();
  assert.equal(status.textContent, "");
  input.files = [bitmapFile(24)];
  await events.change();
  assert.match(status.textContent, /8-bit BMP/);
  assert.equal(paints.length, 3);
});

test("the Nursery picture picker distinguishes unreadable, compressed and non-indexed BMPs", async () => {
  const status = {};
  const input = {addEventListener(type, fn) { this[type] = fn; }};
  const canvas = {hidden: true, dataset: {}};
  const nodes = {"picture-status": status, "picture-file": input, "chosen-picture": canvas,
    "choose-picture": {addEventListener() {}}};
  let decoded = 0;
  bindPictureFrame({getElementById: id => nodes[id]}, async () => { decoded++; throw Error("bad pixels"); });
  for (const [file, message] of [
    [new Blob(["BM"]), /Windows BMP/],
    [bitmapFile(24, 1), /uncompressed BMP/],
    [bitmapFile(24), /indexed 8-bit/],
    [bitmapFile(8, 0, 2), /indexed 8-bit/],
    [bitmapFile(8), /could not be read/],
  ]) {
    input.files = [file];
    await input.change();
    assert.match(status.textContent, message);
    assert.equal(canvas.hidden, true);
  }
  assert.equal(decoded, 1);
});
