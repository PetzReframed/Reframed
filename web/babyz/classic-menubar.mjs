// Shared Reframed menu bar helpers for Babyz Reframed, matching Petz Reframed and Oddballz Reframed
// (shared/browser-menubar.js) across both the start screen (start-page.mjs) and the running house (classic-ui.mjs).
import {BROWSER_WEB_LINKS} from "../shared/browser-application-menu-platform.js";
import {BROWSER_BACK_UP_NOW, BROWSER_FULL_SCREEN, browserFullScreenAvailable, installBrowserBackUpNowStyle,
  toggleBrowserFullScreen} from "../shared/browser-back-up-now.js";
import {presentBrowserMenuItem, presentBrowserMenuPanel, presentBrowserMenubar} from "../shared/browser-menubar.js";

export const GUIDE_URL = "https://github.com/PetzReframed/Reframed/tree/main/docs/babyz";

const FILE_GROUPS = [
  [
    ["babyz-local-files-open", "File Manager..."],
    ["babyz-photos-open", "Picture Gallery..."],
    ["babyz-book-open", "Baby Book..."],
  ],
  [
    ["babyz-back-up", "Back Up..."],
    ["babyz-restore", "Restore..."],
  ],
  [
    ["babyz-download-adoption", "Download Adoption..."],
    ["babyz-restore-adoption", "Restore This Baby from ZIP..."],
    ["babyz-download-baby", "Download .baby"],
    ["babyz-download-portrait", "Download with New Picture..."],
    ["babyz-export-baby", "Export .baby..."],
  ],
];

const FILE_KNOWN = new Set(FILE_GROUPS.flatMap(group => group.map(([id]) => id)));

const OPTIONS_GROUPS = [
  [
    ["house-options-button", "General Options..."],
    ["babyz-sound-options", "Sound Options..."],
    ["babyz-options-voice-commands", "Voice Commands..."],
    ["babyz-behavior-options", "Behavior Options..."],
    ["babyz-keybind-options", "Keybind Options..."],
    ["babyz-online-options", "Online Options..."],
    ["babyz-desktop-online", "Online Options..."],
  ],
  [
    ["house-original", "Original Room Size"],
  ],
  [
    ["babyz-debug-options", "Debug Options..."],
  ],
  [
    ["house-cleanup-button", "Clean Up Toyz..."],
  ],
];
const OPTIONS_KNOWN = new Set(OPTIONS_GROUPS.flatMap(group => group.map(([id]) => id)));

const HELP_GROUPS = [
  [
    ["house-help-open", "Babyz Help..."],
    ["house-report-bug", "Report a Bug..."],
  ],
  [
    ["house-welcome-open", "Welcome..."],
  ],
  [
    ["house-about-open", "About..."],
    ["house-licence-open", "Licence..."],
    ["house-help-guide", "Babyz Guide"],
  ],
  [
    ["babyz-desktop-updates", "Check for Updates"],
  ],
];
const HELP_KNOWN = new Set(HELP_GROUPS.flatMap(group => group.map(([id]) => id)));

export function openExternal(view, url) {
  if (view.__REFRAMED_DESKTOP__ === true) view.location.assign(url);
  else view.open(url, "_blank", "noopener,noreferrer");
}

function menuOpen(menu) {
  return Boolean(menu && (menu.matches?.(":popover-open") || menu.dataset?.menuOpen === "true"));
}

function showMenu(menu) {
  if (!menu) return;
  if (typeof menu.showPopover === "function") {
    if (!menu.matches?.(":popover-open")) menu.showPopover();
  } else {
    menu.dataset.menuOpen = "true";
    menu.hidden = false;
  }
  menu.style.display = "flex";
}

export function hideMenu(menu) {
  if (!menu) return;
  if (typeof menu.hidePopover === "function") {
    if (menu.matches?.(":popover-open")) menu.hidePopover();
  } else {
    delete menu.dataset.menuOpen;
    menu.hidden = true;
  }
  menu.style.display = "";
}

function styleMenuPanel(menu) {
  if (!menu) return;
  const open = menuOpen(menu);
  presentBrowserMenuPanel(menu);
  if (!open) menu.style.display = "";
}

function menuUsesCheckGutter(menu) {
  if (!menu) return false;
  if (menu.id === "house-goto") return true;
  return Array.from(menu.children).some(child =>
    child.tagName === "BUTTON" && !child.hidden &&
    (child.getAttribute("role") === "menuitemcheckbox" || child.getAttribute("role") === "menuitemradio"));
}

function visibleMenuButtons(menu) {
  return Array.from(menu.children).filter(node => node.tagName === "BUTTON" && !node.hidden);
}

function enabledMenuButtons(menu) {
  return visibleMenuButtons(menu).filter(node => !node.disabled);
}

export function syncSeparators(menu) {
  let seenItem = false;
  let pendingSep = null;
  const checkGutter = menuUsesCheckGutter(menu);
  for (const child of Array.from(menu.children)) {
    if (child.tagName === "BUTTON") {
      const role = child.getAttribute("role") || "menuitem";
      presentBrowserMenuItem(child, role);
      if (checkGutter) {
        child.style.position = "relative";
        child.style.paddingLeft = "22px";
      } else {
        child.style.position = "";
      }
      if (!child.hidden) {
        if (pendingSep) {
          if (pendingSep.hidden) pendingSep.hidden = false;
          pendingSep = null;
        }
        seenItem = true;
      }
    } else if (child.tagName === "HR") {
      Object.assign(child.style, {alignSelf: "stretch", margin: "3px 1px"});
      if (seenItem) {
        if (pendingSep && !pendingSep.hidden) pendingSep.hidden = true;
        pendingSep = child;
      } else if (!child.hidden) {
        child.hidden = true;
      }
    }
  }
  if (pendingSep && !pendingSep.hidden) pendingSep.hidden = true;
}

function syncGroupedMenu(doc, menu, groupSpecs, knownIds) {
  if (!menu) return;
  const extras = Array.from(menu.children).filter(node => node.tagName === "BUTTON" && !knownIds.has(node.id));
  const hiddenInputs = Array.from(menu.children).filter(node => node.tagName === "INPUT");
  const groups = groupSpecs.map(rows => rows.map(([id, label]) => {
    const button = doc.getElementById(id);
    if (!button || (typeof menu.contains === "function" && !menu.contains(button))) return null;
    if (button.textContent !== label) button.textContent = label;
    if (!button.getAttribute("role")) button.setAttribute("role", "menuitem");
    return button;
  }).filter(Boolean));
  if (extras.length) {
    for (const button of extras) {
      if (!button.getAttribute("role")) button.setAttribute("role", "menuitem");
    }
    groups.push(extras);
  }
  const desired = [];
  for (const group of groups) {
    if (!group.length) continue;
    if (desired.length) {
      const hr = doc.createElement("hr");
      hr.className = "house-menu-sep";
      desired.push(hr);
    }
    desired.push(...group);
  }
  desired.push(...hiddenInputs);
  // Only reorder when the button list or order actually changed, avoiding observer loops.
  const current = Array.from(menu.children);
  const same = current.length === desired.length && current.every((node, i) =>
    node === desired[i] || (node.tagName === "HR" && desired[i].tagName === "HR"));
  if (!same) menu.replaceChildren(...desired);
  syncSeparators(menu);
}

export function syncFileMenu(doc, menu) {
  syncGroupedMenu(doc, menu, FILE_GROUPS, FILE_KNOWN);
}

export function syncOptionsMenu(doc, menu) {
  syncGroupedMenu(doc, menu, OPTIONS_GROUPS, OPTIONS_KNOWN);
}

export function syncHelpMenu(doc, menu) {
  syncGroupedMenu(doc, menu, HELP_GROUPS, HELP_KNOWN);
}

function docWidth(doc) {
  return doc.documentElement?.clientWidth || 1024;
}

function positionMenu(view, heading, menu) {
  const rect = heading.getBoundingClientRect?.();
  if (!rect || !rect.width) return;
  const vw = view.innerWidth || docWidth(heading.ownerDocument);
  const vh = view.innerHeight || heading.ownerDocument.documentElement?.clientHeight || 768;
  const barRect = heading.closest?.("[role=menubar]")?.getBoundingClientRect?.();
  const rightLimit = barRect?.width ? Math.min(vw - 4, Math.round(barRect.right)) : vw - 4;
  const top = Math.max(0, Math.round(rect.bottom));
  const width = menu.offsetWidth || 180;
  const left = Math.max(0, Math.min(Math.round(rect.left), Math.max(0, rightLimit - width)));
  menu.style.left = left + "px";
  menu.style.top = top + "px";
  menu.style.maxHeight = Math.max(120, vh - top - 6) + "px";
}

export function bindWebMenu(doc, view, {includeGames = true} = {}) {
  const menu = doc.getElementById("house-web-menu");
  if (!menu) return;
  menu.replaceChildren();
  for (const link of BROWSER_WEB_LINKS) {
    const button = doc.createElement("button");
    button.type = "button";
    button.setAttribute("role", "menuitem");
    button.dataset.webUrl = link.url;
    button.textContent = link.text;
    button.addEventListener("click", () => {
      hideMenu(menu);
      openExternal(view, link.url);
    });
    menu.append(button);
  }
  if (includeGames && doc.location?.pathname?.startsWith("/babyz/") && view.__REFRAMED_DESKTOP__ !== true) {
    const sep = doc.createElement("hr");
    sep.className = "house-menu-sep";
    const games = doc.createElement("button");
    games.type = "button";
    games.id = "house-web-games-item";
    games.setAttribute("role", "menuitem");
    games.textContent = "Choose Another Game";
    games.addEventListener("click", () => {
      hideMenu(menu);
      view.location.assign("/games/");
    });
    menu.append(sep, games);
  }
  syncSeparators(menu);
}

export function bindMenubarIcons(doc, view, bar) {
  const backUpSource = doc.getElementById("babyz-back-up");
  const rightTap = doc.getElementById("house-right-tap");
  const canStyle = typeof view?.CSSStyleSheet === "function" && Array.isArray(doc.adoptedStyleSheets);
  if (canStyle) installBrowserBackUpNowStyle(doc);
  const cleanups = [];
  const place = node => {
    if (rightTap && rightTap.parentElement === bar) bar.insertBefore(node, rightTap);
    else bar.append(node);
  };
  let backUpBusy = false;
  if (backUpSource) {
    const icon = doc.createElement("button");
    const glyph = doc.createElement("span");
    icon.type = "button";
    icon.id = "house-backup-now";
    icon.setAttribute("role", "menuitem");
    icon.dataset.portCommand = BROWSER_BACK_UP_NOW.kind;
    glyph.setAttribute("aria-hidden", "true");
    icon.append(glyph);
    function syncBackUp() {
      const busy = backUpBusy && backUpSource.disabled;
      if (!backUpSource.disabled) backUpBusy = false;
      const label = busy ? "Backing up\u2026" : "Download a backup of your Babyz";
      icon.disabled = backUpSource.disabled;
      icon.setAttribute("aria-busy", String(busy));
      icon.title = label;
      icon.setAttribute("aria-label", label);
    }
    icon.addEventListener("click", () => {
      if (icon.disabled) return;
      backUpBusy = true;
      syncBackUp();
      backUpSource.click();
    });
    if (typeof view?.MutationObserver === "function") {
      const observer = new view.MutationObserver(syncBackUp);
      observer.observe(backUpSource, {attributes: true, attributeFilter: ["disabled"]});
      cleanups.push(() => observer.disconnect());
    }
    syncBackUp();
    place(icon);
  }
  if (browserFullScreenAvailable(doc)) {
    const icon = doc.createElement("button");
    const glyph = doc.createElement("span");
    icon.type = "button";
    icon.id = "house-fullscreen";
    icon.setAttribute("role", "menuitem");
    icon.dataset.portCommand = BROWSER_FULL_SCREEN.kind;
    glyph.setAttribute("aria-hidden", "true");
    icon.append(glyph);
    function syncFull() {
      const on = doc.fullscreenElement != null;
      const label = on ? "Exit full screen" : "Full screen";
      icon.setAttribute("aria-pressed", String(on));
      icon.title = label;
      icon.setAttribute("aria-label", label);
    }
    icon.addEventListener("click", () => { void toggleBrowserFullScreen(doc); });
    doc.addEventListener("fullscreenchange", syncFull);
    cleanups.push(() => doc.removeEventListener("fullscreenchange", syncFull));
    syncFull();
    place(icon);
  }
  return () => { for (const fn of cleanups) fn(); };
}

export function bindClassicMenubar(doc, {
  view = doc?.defaultView ?? globalThis,
  bar = doc?.getElementById?.("house-toolbar"),
  includeGames = true,
  idle = false,
} = {}) {
  if (!bar) return null;
  const cleanups = [];
  presentBrowserMenubar(bar);
  const nav = bar.querySelector("nav");
  const headings = nav ? Array.from(nav.querySelectorAll("button[popovertarget]")) : [];
  const entries = headings.map(heading => ({
    heading,
    menu: doc.getElementById(heading.getAttribute("popovertarget")),
  })).filter(entry => entry.menu);

  const openEntry = () => entries.find(({menu}) => menuOpen(menu)) ?? null;
  const visibleEntries = () => entries.filter(({heading}) => !heading.hidden);
  let hoverOpened = null;

  function focusSibling(current, step, open = false) {
    const list = visibleEntries();
    const index = list.indexOf(current);
    if (index < 0) return;
    const next = list[(index + step + list.length) % list.length];
    if (open) {
      showMenu(next.menu);
      enabledMenuButtons(next.menu)[0]?.focus();
    } else {
      next.heading.focus();
    }
  }

  bindWebMenu(doc, view, {includeGames});
  const fileMenu = doc.getElementById("house-files");
  syncFileMenu(doc, fileMenu);
  if (fileMenu && typeof view?.MutationObserver === "function") {
    let syncing = false;
    const observer = new view.MutationObserver(() => {
      if (syncing) return;
      syncing = true;
      try {
        syncFileMenu(doc, fileMenu);
      } finally {
        observer.takeRecords?.();
        syncing = false;
      }
    });
    observer.observe(fileMenu, {childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"]});
    cleanups.push(() => observer.disconnect());
  }

  const settingsMenu = doc.getElementById("house-settings");
  syncOptionsMenu(doc, settingsMenu);
  if (settingsMenu && typeof view?.MutationObserver === "function") {
    let syncing = false;
    const observer = new view.MutationObserver(() => {
      if (syncing) return;
      syncing = true;
      try {
        syncOptionsMenu(doc, settingsMenu);
      } finally {
        observer.takeRecords?.();
        syncing = false;
      }
    });
    observer.observe(settingsMenu, {childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"]});
    cleanups.push(() => observer.disconnect());
  }

  const helpMenu = doc.getElementById("house-help-menu");
  syncHelpMenu(doc, helpMenu);
  if (helpMenu && typeof view?.MutationObserver === "function") {
    let syncing = false;
    const observer = new view.MutationObserver(() => {
      if (syncing) return;
      syncing = true;
      try {
        syncHelpMenu(doc, helpMenu);
      } finally {
        observer.takeRecords?.();
        syncing = false;
      }
    });
    observer.observe(helpMenu, {childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"]});
    cleanups.push(() => observer.disconnect());
  }

  for (const entry of entries) {
    const {heading, menu} = entry;
    presentBrowserMenuItem(heading, "menuitem");
    heading.setAttribute("aria-haspopup", "menu");
    heading.setAttribute("aria-expanded", "false");
    styleMenuPanel(menu);
    syncSeparators(menu);

    menu.addEventListener("beforetoggle", event => {
      if (event.newState !== "open") return;
      menu.style.display = "flex";
      if (menu === fileMenu) syncFileMenu(doc, fileMenu);
      else if (menu === settingsMenu) syncOptionsMenu(doc, settingsMenu);
      else if (menu === helpMenu) syncHelpMenu(doc, helpMenu);
      else syncSeparators(menu);
      positionMenu(view, heading, menu);
    });

    menu.addEventListener("toggle", event => {
      const open = event.newState ? event.newState === "open" : menuOpen(menu);
      heading.setAttribute("aria-expanded", String(open));
      menu.style.display = open ? "flex" : "";
      if (open) {
        if (menu === fileMenu) syncFileMenu(doc, fileMenu);
        else if (menu === settingsMenu) syncOptionsMenu(doc, settingsMenu);
        else if (menu === helpMenu) syncHelpMenu(doc, helpMenu);
        else syncSeparators(menu);
        positionMenu(view, heading, menu);
      } else if (hoverOpened === menu) {
        hoverOpened = null;
      }
    });

    heading.addEventListener("pointerenter", event => {
      if (event.pointerType !== "mouse") return;
      const current = openEntry();
      if (current && current !== entry) {
        hoverOpened = menu;
        showMenu(menu);
      }
    });

    heading.addEventListener("click", event => {
      if (hoverOpened === menu && menuOpen(menu)) {
        hoverOpened = null;
        event.preventDefault();
      }
    });

    heading.addEventListener("keydown", event => {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        showMenu(menu);
        enabledMenuButtons(menu)[0]?.focus();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        focusSibling(entry, 1, Boolean(openEntry()));
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        focusSibling(entry, -1, Boolean(openEntry()));
      }
    });

    menu.addEventListener("keydown", event => {
      const items = enabledMenuButtons(menu);
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        if (!items.length) return;
        event.preventDefault();
        const at = items.indexOf(doc.activeElement);
        const step = event.key === "ArrowDown" ? 1 : -1;
        const next = at < 0 ? (step > 0 ? 0 : items.length - 1) : (at + step + items.length) % items.length;
        items[next].focus();
      } else if (event.key === "Home" && items.length) {
        event.preventDefault();
        items[0].focus();
      } else if (event.key === "End" && items.length) {
        event.preventDefault();
        items.at(-1).focus();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        focusSibling(entry, 1, true);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        focusSibling(entry, -1, true);
      } else if (event.key === "Escape") {
        event.preventDefault();
        hideMenu(menu);
        heading.focus();
      }
    });

    menu.addEventListener("click", event => {
      if (menu.id === "house-goto") return;
      const button = event.target.closest?.("button");
      if (button && !button.disabled) hideMenu(menu);
    });
  }

  const onResize = () => {
    const current = openEntry();
    if (current) positionMenu(view, current.heading, current.menu);
  };
  view?.addEventListener?.("resize", onResize);
  cleanups.push(() => view?.removeEventListener?.("resize", onResize));

  if (!idle) cleanups.push(bindMenubarIcons(doc, view, bar));

  return {
    entries,
    dispose() {
      for (const entry of entries) hideMenu(entry.menu);
      for (const fn of cleanups) fn();
    },
  };
}
