// Classic menu bar, dropdown menus, dialogs and floating status notices on the Babyz house page
// (web/babyz/classic-ui.mjs).
import assert from "node:assert/strict";
import test from "node:test";
import {bindBabyzClassicUi} from "../../web/babyz/classic-ui.mjs";
import {bindEntryPlayback} from "../../web/babyz/entry-playback.mjs";
import {BABY_NAMES} from "./kept-baby-fixture.mjs";

function makeElement(tagName, props = {}) {
  const attrs = new Map();
  const listeners = new Map();
  const node = {
    tagName: tagName.toUpperCase(),
    id: props.id ?? "",
    hidden: props.hidden ?? false,
    disabled: props.disabled ?? false,
    open: props.open ?? false,
    textContent: props.textContent ?? "",
    title: props.title ?? "",
    type: props.type ?? "",
    value: props.value ?? "",
    className: props.className ?? "",
    dataset: {...props.dataset},
    style: {},
    children: [],
    parentElement: null,
    get childNodes() { return [...node.children]; },
    get firstChild() { return node.children[0] ?? null; },
    classList: {
      values: new Set(),
      add(...names) { for (const name of names) this.values.add(name); },
      remove(...names) { for (const name of names) this.values.delete(name); },
      contains(name) { return this.values.has(name); },
      toggle(name, force) {
        const next = force === undefined ? !this.values.has(name) : Boolean(force);
        if (next) this.values.add(name);
        else this.values.delete(name);
        return next;
      },
    },
    setAttribute(name, value) {
      const text = String(value);
      attrs.set(name, text);
      if (name === "id") node.id = text;
    },
    getAttribute(name) { return attrs.get(name) ?? null; },
    hasAttribute(name) { return attrs.has(name); },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const list = listeners.get(type);
      if (list) listeners.set(type, list.filter(entry => entry !== fn));
    },
    dispatchEvent(event) {
      if (!(event instanceof Event)) {
        event.target ??= node;
        event.preventDefault ??= () => { event.defaultPrevented = true; };
      }
      for (const fn of [...(listeners.get(event.type) ?? [])]) fn(event);
      return !event.defaultPrevented;
    },
    append(...items) {
      for (const item of items) {
        if (typeof item === "string") continue;
        item.remove?.();
        item.parentElement = node;
        node.children.push(item);
      }
    },
    appendChild(item) {
      node.append(item);
      return item;
    },
    remove() {
      const list = node.parentElement?.children;
      if (list) list.splice(list.indexOf(node), 1);
      node.parentElement = null;
    },
    insertBefore(item, ref) {
      item.parentElement = node;
      const index = node.children.indexOf(ref);
      if (index < 0) node.children.push(item);
      else node.children.splice(index, 0, item);
    },
    replaceChildren(...items) {
      for (const child of node.children) child.parentElement = null;
      node.children = [];
      node.append(...items);
    },
    contains(other) {
      for (let n = other; n; n = n.parentElement) if (n === node) return true;
      return false;
    },
    closest(selector) {
      if (selector === "button") return node.tagName === "BUTTON" ? node : node.parentElement?.closest?.(selector) ?? null;
      if (selector === "dialog") return node.tagName === "DIALOG" ? node : node.parentElement?.closest?.(selector) ?? null;
      return null;
    },
    querySelectorAll(selector) {
      const found = [];
      const walk = current => {
        for (const child of current.children) {
          if (selector === "button[popovertarget]" && child.tagName === "BUTTON" && child.hasAttribute("popovertarget")) found.push(child);
          else if (selector === "button" && child.tagName === "BUTTON") found.push(child);
          else if (selector === "input[type=checkbox]" && child.tagName === "INPUT" && child.type === "checkbox") found.push(child);
          else if (selector === "[data-manager-tab]" && child.dataset?.managerTab) found.push(child);
          else if (selector === "[data-manager-panel]" && child.dataset?.managerPanel) found.push(child);
          walk(child);
        }
      };
      walk(node);
      return found;
    },
    querySelector(selector) {
      if (selector === "nav") return node.children.find(child => child.tagName === "NAV") ?? null;
      return node.querySelectorAll(selector)[0] ?? null;
    },
    getBoundingClientRect() { return {left: 10, top: 0, right: 80, bottom: 22, width: 70, height: 22}; },
    focus() { node.ownerDocument.activeElement = node; },
    click() { node.dispatchEvent({type: "click", target: node}); },
    showModal() { node.open = true; },
    show() { node.open = true; },
    close() { node.open = false; },
  };
  for (const [key, value] of Object.entries(props.attrs ?? {})) node.setAttribute(key, value);
  return node;
}

function makeHousePage({pathname = "/babyz/", desktop = false, fullscreenEnabled = true} = {}) {
  const byId = new Map();
  const listeners = new Map();
  const openedUrls = [], assignedUrls = [], timers = [], observers = [];
  let fullscreenElement = null;
  class FakeMutationObserver {
    constructor(callback) {
      this.callback = callback;
      this.targets = new Set();
      observers.push(this);
    }
    observe(target) {
      this.targets.add(target);
    }
    disconnect() {
      this.targets.clear();
    }
  }
  const view = {
    innerWidth: 1024,
    innerHeight: 768,
    __REFRAMED_DESKTOP__: desktop,
    MutationObserver: FakeMutationObserver,
    location: {assign(url) { assignedUrls.push(url); }},
    open(url) { openedUrls.push(url); },
    addEventListener() {},
    setTimeout(fn, delay) {
      const id = timers.length;
      timers.push({fn, delay, cleared: false});
      return id;
    },
    clearTimeout(id) {
      if (timers[id]) timers[id].cleared = true;
    },
  };
  const setObservedText = (node, value) => {
    node.textContent = value;
    for (const observer of observers) {
      if (observer.targets.has(node)) observer.callback([{target: node}]);
    }
  };
  const doc = {
    defaultView: view,
    location: {pathname},
    fullscreenEnabled,
    get fullscreenElement() { return fullscreenElement; },
    documentElement: {
      clientWidth: 1024,
      clientHeight: 768,
      requestFullscreen() {
        fullscreenElement = doc.documentElement;
        doc.dispatchEvent({type: "fullscreenchange"});
        return Promise.resolve();
      },
    },
    exitFullscreen() {
      fullscreenElement = null;
      doc.dispatchEvent({type: "fullscreenchange"});
      return Promise.resolve();
    },
    activeElement: null,
    createElement(tag) {
      const node = makeElement(tag);
      node.ownerDocument = doc;
      return node;
    },
    getElementById: id => byId.get(id) ?? null,
    querySelectorAll: () => [],
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    dispatchEvent(event) {
      for (const fn of [...(listeners.get(event.type) ?? [])]) fn(event);
      return true;
    },
  };
  const reg = (tag, props = {}) => {
    const node = makeElement(tag, props);
    node.ownerDocument = doc;
    if (node.id) byId.set(node.id, node);
    return node;
  };
  const makePopover = id => {
    const menu = reg("div", {id});
    let open = false;
    menu.matches = selector => selector === ":popover-open" && open;
    menu.showPopover = () => {
      for (const other of menus) if (other !== menu && other.matches(":popover-open")) other.hidePopover();
      open = true;
      menu.dispatchEvent({type: "toggle", newState: "open"});
    };
    menu.hidePopover = () => {
      if (!open) return;
      open = false;
      menu.dispatchEvent({type: "toggle", newState: "closed"});
    };
    menus.push(menu);
    return menu;
  };
  const menus = [];
  const house = reg("main", {id: "babyz-house"});
  house.getBoundingClientRect = () => ({left: 0, top: 0, right: 1024, bottom: 768, width: 1024, height: 768});
  const toolbar = reg("header", {id: "house-toolbar"});
  const nav = reg("nav");
  const headings = {};
  for (const [label, target] of [["File", "house-files"], ["Options", "house-settings"],
      ["Babyz", "house-babies-menu"], ["Tools", "house-tools-menu"],
      ["Scene", "house-scene-menu"], ["Web", "house-web-menu"], ["Help", "house-help-menu"]]) {
    const btn = reg("button", {textContent: label, attrs: {popovertarget: target}});
    nav.append(btn);
    headings[target] = btn;
  }
  toolbar.append(nav);
  house.append(toolbar);

  const fileMenu = makePopover("house-files");
  const backUp = reg("button", {id: "babyz-back-up", textContent: "Back Up"});
  const restore = reg("button", {id: "babyz-restore", textContent: "Restore"});
  const photos = reg("button", {id: "babyz-photos-open", textContent: "Picture Gallery"});
  const book = reg("button", {id: "babyz-book-open", textContent: "Baby Book"});
  const localFiles = reg("button", {id: "babyz-local-files-open", textContent: "File Manager"});
  const downloadBaby = reg("button", {id: "babyz-download-baby", textContent: "Download .baby", hidden: true});
  const desktopExit = reg("button", {id: "babyz-desktop-exit", textContent: "Exit"});
  fileMenu.append(backUp, restore, photos, book, localFiles, downloadBaby, desktopExit);

  const settingsMenu = makePopover("house-settings");
  const optionsBtn = reg("button", {id: "house-options-button", textContent: "General Options..."});
  const settingsSep = reg("hr");
  const cleanupBtn = reg("button", {id: "house-cleanup-button", textContent: "Clean Up Toyz..."});
  settingsMenu.append(optionsBtn, settingsSep, cleanupBtn);

  const babiesMenu = makePopover("house-babies-menu");
  const quickSep = reg("hr", {id: "house-babies-quick-sep", hidden: true});
  const adoptOpen = reg("button", {id: "house-adopt-open", textContent: "Create a Baby..."});
  const playmatesOpen = reg("button", {id: "house-playmates-open", textContent: "Play Together..."});
  const grandmaOpen = reg("button", {id: "house-grandma-open", textContent: "Grandma's House..."});
  const renameOpen = reg("button", {id: "house-rename-baby-open", textContent: "Rename Baby..."});
  babiesMenu.append(quickSep, adoptOpen, playmatesOpen, grandmaOpen, renameOpen);

  const toolsMenu = makePopover("house-tools-menu");
  const toyCaseOpen = reg("button", {id: "house-toy-case-open", textContent: "Toy Case..."});
  toolsMenu.append(toyCaseOpen);

  const sceneMenu = makePopover("house-scene-menu");
  const sceneToggle = reg("button", {textContent: "Turn Off Bubbles", attrs: {role: "menuitemcheckbox"}});
  sceneMenu.append(sceneToggle);
  const webMenu = makePopover("house-web-menu");
  const helpMenu = makePopover("house-help-menu");
  const helpOpen = reg("button", {id: "house-help-open", textContent: "Babyz Help..."});
  const helpGuide = reg("button", {id: "house-help-guide", textContent: "Babyz Guide"});
  helpMenu.append(helpOpen, reg("hr"), helpGuide);

  const adoptDialog = reg("dialog", {id: "house-adopt"});
  const playmatesDialog = reg("dialog", {id: "house-playmates-dialog"});
  const playmatesForm = reg("form", {id: "babyz-playmates"});
  const playmatesList = reg("fieldset", {id: "babyz-playmates-list"});
  const playmatesSubmit = reg("button", {type: "submit", textContent: "OK"});
  playmatesForm.append(playmatesList, playmatesSubmit);
  playmatesDialog.append(playmatesForm);
  const grandmaDialog = reg("dialog", {id: "house-grandma-dialog"});
  const renameDialog = reg("dialog", {id: "house-rename-dialog"});
  const toyCaseDialog = reg("dialog", {id: "house-toy-case"});
  doc.querySelector = sel => sel === "#babyz-playmates button[type=submit]" ? playmatesSubmit : null;
  const stockForm = reg("form", {id: "babyz-stock-form"});
  const stockName = reg("input", {id: "babyz-stock-name", value: BABY_NAMES.kept});
  const stockImport = reg("button", {id: "babyz-stock-import"});
  stockForm.append(stockName, stockImport);
  renameDialog.append(stockForm);
  const voiceLine = reg("p", {id: "babyz-voice", hidden: true});
  const voiceOptions = reg("button", {id: "babyz-voice-options"});
  const storageStatus = reg("output", {id: "babyz-storage-status", textContent: `${BABY_NAMES.kept} is kept in this browser, in the Playroom.`});
  const cleanupStatus = reg("output", {id: "house-cleanup-status"});

  return {
    doc, view, house, toolbar, headings, fileMenu, settingsMenu, sceneMenu, babiesMenu, toolsMenu, webMenu, helpMenu,
    backUp, downloadBaby, adoptDialog, playmatesDialog, grandmaDialog, renameDialog, toyCaseDialog,
    playmatesList, playmatesSubmit, playmatesOpen, grandmaOpen, renameOpen, toyCaseOpen,
    stockForm, stockName, stockImport, voiceLine, voiceOptions, storageStatus, cleanupStatus,
    openedUrls, assignedUrls, timers, setObservedText,
  };
}

test("classic menubar organizes File groups, hides empty separators and supports hover and arrow navigation", () => {
  const page = makeHousePage();
  bindBabyzClassicUi(page.doc, {view: page.view});
  assert.equal(page.toolbar.getAttribute("role"), "menubar");
  assert.equal(page.toolbar.style.background, "ButtonFace");
  assert.equal(page.toolbar.style.color, "ButtonText");
  assert.equal(page.toolbar.style.height, "22px");
  assert.equal(page.toolbar.style.font, "12px Tahoma, sans-serif");
  assert.equal(page.headings["house-files"].style.background, "ButtonFace");
  assert.equal(page.headings["house-files"].style.padding, "2px 8px");
  assert.equal(page.fileMenu.style.background, "ButtonFace");
  assert.equal(page.fileMenu.style.border, "1px solid ButtonShadow");
  assert.equal(page.fileMenu.style.padding, "2px");
  assert.equal(page.fileMenu.style.display, "");
  assert.equal(page.fileMenu.children[0].style.padding, "2px 8px");
  assert.equal(page.settingsMenu.children[0].style.padding, "2px 8px");
  assert.equal(page.sceneMenu.children[0].style.paddingLeft, "22px");
  assert.deepEqual(
    page.fileMenu.children.map(node => node.tagName === "HR" ? (node.hidden ? "hr(hidden)" : "hr") : `${node.id}:${node.textContent}`),
    [
      "babyz-local-files-open:File Manager...",
      "babyz-photos-open:Picture Gallery...",
      "babyz-book-open:Baby Book...",
      "hr",
      "babyz-back-up:Back Up...",
      "babyz-restore:Restore...",
      "hr(hidden)",
      "babyz-download-baby:Download .baby",
      "hr",
      "babyz-desktop-exit:Exit",
    ],
  );
  // Hovering another heading switches menus only when a menu is already open.
  page.headings["house-settings"].dispatchEvent({type: "pointerenter", pointerType: "mouse"});
  assert.equal(page.settingsMenu.matches(":popover-open"), false);
  page.fileMenu.showPopover();
  assert.equal(page.headings["house-files"].getAttribute("aria-expanded"), "true");
  assert.equal(page.fileMenu.style.display, "flex");
  page.headings["house-settings"].dispatchEvent({type: "pointerenter", pointerType: "mouse"});
  assert.equal(page.fileMenu.matches(":popover-open"), false);
  assert.equal(page.fileMenu.style.display, "");
  assert.equal(page.settingsMenu.matches(":popover-open"), true);
  assert.equal(page.settingsMenu.style.display, "flex");
  // A click right after hover-switching cancels the native popover toggle so Options stays open.
  const firstClick = {type: "click", target: page.headings["house-settings"], defaultPrevented: false,
                      preventDefault() { this.defaultPrevented = true; }};
  page.headings["house-settings"].dispatchEvent(firstClick);
  assert.equal(firstClick.defaultPrevented, true);
  const secondClick = {type: "click", target: page.headings["house-settings"], defaultPrevented: false,
                       preventDefault() { this.defaultPrevented = true; }};
  page.headings["house-settings"].dispatchEvent(secondClick);
  assert.equal(secondClick.defaultPrevented, false);
  // ArrowRight switches to Babyz and focuses its first enabled item; Escape restores focus to Babyz.
  page.settingsMenu.dispatchEvent({type: "keydown", key: "ArrowRight"});
  assert.equal(page.babiesMenu.matches(":popover-open"), true);
  assert.equal(page.doc.activeElement.textContent, "Create a Baby...");
  page.babiesMenu.dispatchEvent({type: "keydown", key: "Escape"});
  assert.equal(page.babiesMenu.matches(":popover-open"), false);
  assert.equal(page.doc.activeElement, page.headings["house-babies-menu"]);
});

test("Web menu matches Petz Reframed links and adapts to hosted browser vs desktop builds", () => {
  const browser = makeHousePage({pathname: "/babyz/", desktop: false});
  bindBabyzClassicUi(browser.doc, {view: browser.view});
  assert.deepEqual(browser.webMenu.children.filter(n => n.tagName === "BUTTON").map(n => n.textContent),
                   ["Reframed", "GitHub", "Discord", "Choose Another Game"]);
  browser.webMenu.children[0].click();
  assert.deepEqual(browser.openedUrls, ["https://reframed.petzonline.party"]);
  browser.webMenu.children.at(-1).click();
  assert.deepEqual(browser.assignedUrls, ["/games/"]);

  const desktop = makeHousePage({pathname: "/babyz/", desktop: true});
  bindBabyzClassicUi(desktop.doc, {view: desktop.view});
  assert.deepEqual(desktop.webMenu.children.filter(n => n.tagName === "BUTTON").map(n => n.textContent),
                   ["Reframed", "GitHub", "Discord"]);
  desktop.webMenu.children[1].click();
  assert.deepEqual(desktop.assignedUrls, ["https://github.com/PetzReframed/Reframed"]);
  assert.deepEqual(desktop.openedUrls, []);
});

test("Back up now and Full screen toolbar icons wire directly to backup and fullscreen", async () => {
  const page = makeHousePage();
  let backupClicks = 0;
  page.backUp.addEventListener("click", () => { backupClicks++; });
  bindBabyzClassicUi(page.doc, {view: page.view});
  const backupIcon = page.toolbar.children.find(node => node.id === "house-backup-now");
  const fullIcon = page.toolbar.children.find(node => node.id === "house-fullscreen");
  assert.ok(backupIcon);
  assert.ok(fullIcon);
  assert.equal(backupIcon.title, "Download a backup of your Babyz");
  backupIcon.click();
  assert.equal(backupClicks, 1);
  assert.equal(fullIcon.getAttribute("aria-pressed"), "false");
  fullIcon.click();
  await Promise.resolve();
  assert.equal(fullIcon.getAttribute("aria-pressed"), "true");
  assert.equal(fullIcon.title, "Exit full screen");
});

test("Babyz and Tools menu commands open standalone classic dialogs", () => {
  const page = makeHousePage();
  let renameOpenEvents = 0, toyCaseOpenEvents = 0;
  page.renameDialog.addEventListener("babyz-dialog-open", () => { renameOpenEvents++; });
  page.toyCaseDialog.addEventListener("babyz-dialog-open", () => { toyCaseOpenEvents++; });
  bindBabyzClassicUi(page.doc, {view: page.view});
  page.doc.getElementById("house-adopt-open").click();
  assert.equal(page.adoptDialog.open, true);
  page.adoptDialog.close();
  // Play Together stays disabled without another baby at home.
  assert.equal(page.playmatesOpen.disabled, true);
  assert.equal(page.playmatesSubmit.disabled, true);
  page.doc.getElementById("house-grandma-open").click();
  assert.equal(page.grandmaDialog.open, true);
  page.grandmaDialog.close();
  page.doc.getElementById("house-rename-baby-open").click();
  assert.equal(page.renameDialog.open, true);
  assert.equal(renameOpenEvents, 1);
  page.renameDialog.close();
  page.doc.getElementById("house-toy-case-open").click();
  assert.equal(page.toyCaseDialog.open, true);
  assert.equal(toyCaseOpenEvents, 1);
  assert.equal(page.doc.getElementById("house-speech-open"), null);

  // Rapid multi-clicking a button prevents text selection and clears any active range without suppressing clicks.
  let clearedRanges = 0;
  page.view.getSelection = () => ({removeAllRanges() { clearedRanges++; }});
  const targetBtn = page.doc.getElementById("house-adopt-open");
  let singlePrevented = false, doublePrevented = false;
  page.doc.dispatchEvent({type: "mousedown", detail: 1, target: targetBtn, preventDefault() { singlePrevented = true; }});
  assert.equal(singlePrevented, false);
  assert.equal(clearedRanges, 0);
  page.doc.dispatchEvent({type: "mousedown", detail: 2, target: targetBtn, preventDefault() { doublePrevented = true; }});
  assert.equal(doublePrevented, true);
  assert.equal(clearedRanges, 1);
});

test("floating status notices suppress routine storage messages and surface real feedback and errors", () => {
  const page = makeHousePage();
  const observers = [];
  page.view.MutationObserver = class {
    constructor(cb) { this.cb = cb; }
    observe(target) { observers.push({target, cb: this.cb}); }
  };
  const {notices} = bindBabyzClassicUi(page.doc, {view: page.view});
  const toast = page.house.children.find(node => node.id === "house-status-toast");
  const notifyStorage = text => {
    page.storageStatus.textContent = text;
    for (const obs of observers) if (obs.target === page.storageStatus) obs.cb();
  };
  assert.ok(toast);
  // Initial routine "is kept in this browser" line stays quiet.
  assert.equal(toast.hidden, true);
  // Picture error events surface immediately as alerts and auto-hide after 8 seconds.
  page.doc.dispatchEvent({type: "babyz-picture-error", detail: "Choose an indexed 8-bit BMP for this frame."});
  assert.equal(toast.hidden, false);
  assert.equal(toast.getAttribute("role"), "alert");
  assert.equal(toast.textContent, "Choose an indexed 8-bit BMP for this frame.");
  assert.equal(page.timers.at(-1).delay, 8000);
  page.timers.at(-1).fn();
  assert.equal(toast.hidden, true);

  // Camera NO_BABY alert auto-hides on its timer, and also clears immediately when a baby is brought out,
  // a room change occurs, a photo is taken, or Escape is pressed.
  notifyStorage("There are no Babyz out to photograph. Please bring one out before you start taking pictures.");
  assert.equal(toast.hidden, false);
  assert.equal(toast.getAttribute("role"), "alert");
  assert.equal(page.timers.at(-1).delay, 8000);
  notifyStorage("Pat is kept in this browser, in the Playroom.");
  assert.equal(toast.hidden, true);

  notifyStorage("There are no Babyz out to photograph. Please bring one out before you start taking pictures.");
  assert.equal(toast.hidden, false);
  page.doc.dispatchEvent({type: "babyz-room-enter"});
  assert.equal(toast.hidden, true);

  notifyStorage("There are no Babyz out to photograph. Please bring one out before you start taking pictures.");
  assert.equal(toast.hidden, false);
  page.doc.dispatchEvent({type: "keydown", key: "Escape"});
  assert.equal(toast.hidden, true);

  // Routine confirmation notices auto-hide on timer.
  notices.show("Put away 2 toys.", "status", {duration: 6000});
  assert.equal(toast.hidden, false);
  assert.equal(toast.getAttribute("role"), "status");
  page.timers.at(-1).fn();
  assert.equal(toast.hidden, true);
});

test("camera and storage alert notices auto-expire and clear on household updates, room travel or Escape", () => {
  const page = makeHousePage();
  const initialRoutine = page.storageStatus.textContent;
  bindBabyzClassicUi(page.doc, {view: page.view});
  const toast = page.house.children.find(node => node.id === "house-status-toast");
  assert.ok(toast);
  assert.equal(toast.hidden, true);

  // Camera pressed with no baby out shows an alert and schedules an 8-second auto-hide timer.
  const noBaby = "There are no Babyz out to photograph. Please bring one out before you start taking pictures.";
  page.setObservedText(page.storageStatus, noBaby);
  assert.equal(toast.hidden, false);
  assert.equal(toast.getAttribute("role"), "alert");
  assert.equal(toast.textContent, noBaby);
  const autoHideTimer = page.timers.at(-1);
  assert.equal(autoHideTimer.delay, 8000);
  assert.equal(autoHideTimer.cleared, false);
  autoHideTimer.fn();
  assert.equal(toast.hidden, true);

  // Bringing a baby out updates #babyz-storage-status to routine kept text and hides the alert immediately.
  page.setObservedText(page.storageStatus, noBaby);
  assert.equal(toast.hidden, false);
  const secondTimer = page.timers.at(-1);
  page.setObservedText(page.storageStatus, initialRoutine);
  assert.equal(toast.hidden, true);
  assert.equal(secondTimer.cleared, true);

  // Room travel and Escape also dismiss an active alert immediately.
  page.setObservedText(page.storageStatus, noBaby);
  assert.equal(toast.hidden, false);
  page.doc.dispatchEvent({type: "babyz-room-enter", detail: {room: "Nursery"}});
  assert.equal(toast.hidden, true);

  page.doc.dispatchEvent({type: "babyz-picture-error", detail: "Choose an indexed 8-bit BMP for this frame."});
  assert.equal(toast.hidden, false);
  page.doc.dispatchEvent({type: "keydown", key: "Escape"});
  assert.equal(toast.hidden, true);
});

test("entry playback runs cleanly on the house page without developer pose inspector controls", () => {
  const makeFrame = (field, value, hidden = false) => {
    const attrs = new Map(hidden ? [["display", "none"]] : []);
    return {
      dataset: {[field]: String(value)},
      setAttribute(name, v) { attrs.set(name, v); },
      removeAttribute(name) { attrs.delete(name); },
      getAttribute(name) { return attrs.get(name) ?? null; },
    };
  };
  const frames = [makeFrame("frame", 10), makeFrame("frame", 11, true)];
  const alternate = [makeFrame("alternateFrame", 20, true), makeFrame("alternateFrame", 21, true)];
  const attrs = new Map();
  const pose = {
    dataset: {},
    setAttribute(name, v) { attrs.set(name, v); },
    getAttribute(name) { return attrs.get(name) ?? null; },
    closest: () => null,
  };
  const doc = {
    querySelectorAll: selector => selector === "#baby-pose g[data-frame]" ? frames
      : selector === "#baby-pose g[data-alternate-frame]" ? alternate : [],
    getElementById: id => id === "room-entry-pose" ? pose : id === "entry-alternate-0" ? {} : null,
    addEventListener() {},
  };
  const clock = {
    Math: {random: () => 0.99},
    matchMedia: () => ({matches: true}),
    setTimeout: () => 1,
    clearTimeout() {},
  };
  bindEntryPlayback(doc, clock);
  assert.equal(typeof pose.babyzReplayEntry, "function");
  pose.babyzReplayEntry();
  assert.ok(["0", "1", "2", "3"].includes(pose.dataset.entryVariant));
  assert.ok(["#entry-reference-0", "#entry-alternate-0"].includes(pose.getAttribute("href")));
});

test("bindBabyzClassicUi delays automatic Welcome until babyz-house-ready when start-host is mounting", async () => {
  const page = makeHousePage();
  page.doc.location = {protocol: "https:", pathname: "/babyz/"};
  page.doc.adoptedStyleSheets = [];
  page.view.CSSStyleSheet = class { replaceSync(text) { this.text = text; } };
  page.view.Blob = Blob;
  page.view.URL = {createObjectURL: () => "blob:test"};
  page.view.Event = class {
    constructor(type, {cancelable = false} = {}) { this.type = type; this.cancelable = cancelable; this.defaultPrevented = false; }
    preventDefault() { if (this.cancelable) this.defaultPrevented = true; }
  };

  const register = (tag, props) => {
    const node = makeElement(tag, props);
    node.ownerDocument = page.doc;
    const origGet = page.doc.getElementById;
    if (node.id) page.doc.getElementById = id => (id === node.id ? node : origGet(id));
    return node;
  };

  const startHost = register("div", {id: "babyz-start-host"});
  const welcomeOpen = register("button", {id: "house-welcome-open", hidden: true});
  page.helpMenu.append(welcomeOpen);
  const title = register("h2", {id: "babyz-welcome-title", textContent: "Welcome to Babyz Reframed"});
  const logo = register("img", {id: "babyz-welcome-logo"});
  const play = register("button", {id: "babyz-welcome-play", textContent: "Play"});
  const dialog = register("dialog", {id: "babyz-welcome-dialog"});
  dialog.append(title, logo, play);
  dialog.querySelector = sel => sel === "#babyz-welcome-title" ? title
    : sel === "#babyz-welcome-logo" ? logo
    : sel === "#babyz-welcome-play" ? play : null;

  const [intro, availability, i18n] = await Promise.all([
    import("../../web/shared/browser-intro-welcome.js"),
    import("../../web/shared/ui-availability.js"),
    import("../../web/shared/browser-i18n.js"),
  ]);
  const warnings = [];
  const ui = bindBabyzClassicUi(page.doc, {
    view: page.view,
    welcome: {
      load: async name => name === "browser-intro-welcome.js" ? intro
        : name === "ui-availability.js" ? availability : i18n,
      fetch: async url => url === "/api/runtime-config"
        ? {ok: true, status: 200, json: async () => ({gameChooser: true})}
        : {ok: true, status: 200, text: async () => JSON.stringify({entries: []})},
      warn: (...args) => warnings.push(args),
    },
  });
  assert.ok(ui.welcome);
  assert.equal(welcomeOpen.hidden, false);
  await new Promise(r => setImmediate(r));
  assert.equal(dialog.open, false, "stays closed while #babyz-start-host still covers the page");

  startHost.remove();
  page.doc.dispatchEvent({type: "babyz-house-ready"});
  await new Promise(r => setImmediate(r));
  assert.deepEqual(warnings, []);
  assert.equal(dialog.open, true, "opens right when babyz-house-ready fires");
  assert.equal(page.house.dataset.welcome, "open");
});
