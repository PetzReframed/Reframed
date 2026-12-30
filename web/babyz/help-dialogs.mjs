// Help > About... and Help > Licence... classic dialogs for Babyz Reframed,
// matching Petz Reframed's two-group About dialog and standalone Licence dialog.
import {classicPortPanel, classicPushButton} from "../shared/browser-classic-dialog-style.js";
import {loadShared as defaultLoadShared} from "./photos.mjs";

const BABYZ_REFRAMED_PARAGRAPHS = Object.freeze([
  "Babyz Reframed rebuilds Babyz to play in your browser or on your desktop. Adopt up to three babies, explore the seven-room house and watch them grow.",
  "Your babies, photos, Baby Books, custom records, textures and room settings stay in this browser. Use File > Back Up... to keep a ZIP copy of your household outside the browser.",
]);

const BABYZ_REFRAMED_LINKS = Object.freeze([
  Object.freeze({label: "Source code", url: "https://github.com/PetzReframed/Reframed"}),
  Object.freeze({label: "Babyz documentation", url: "https://github.com/PetzReframed/Reframed/tree/main/docs/babyz"}),
]);

const BABYZ_ORIGINAL_LINES = Object.freeze([
  "Babyz, Your Virtual Bundles of Joy — Version 1.0",
  "Original game, artwork, characters and sounds created by PF.Magic / Mindscape.",
  "Copyright 1999 The Learning Company Inc. and its affiliates and licensors. All Rights Reserved. Babyz is a trademark of The Learning Company Inc.",
]);

function makeClassicGroup(doc, title, listContent) {
  const fieldset = doc.createElement("fieldset");
  const legend = doc.createElement("legend");
  legend.textContent = title;
  Object.assign(fieldset.style, {margin: "0 0 8px", padding: "6px 8px 8px"});
  fieldset.appendChild(legend);
  fieldset.appendChild(listContent);
  return fieldset;
}

function makeSunkenScrollList(doc, heightPx = 112) {
  const list = doc.createElement("div");
  list.className = "nd-list nd-sunken nd-scroll";
  Object.assign(list.style, {
    boxSizing: "border-box",
    height: heightPx === null ? "auto" : `${heightPx}px`,
    overflowY: "auto",
    overflowWrap: "anywhere",
    padding: "4px 6px",
    background: "#fff",
    color: "#000",
  });
  return list;
}

export function bindBabyzHelpDialogs(doc, {
  view = doc?.defaultView ?? globalThis,
  container = doc?.getElementById?.("babyz-house") ?? doc?.body,
  load = defaultLoadShared,
  fetch: fetchImpl = (...args) => view.fetch(...args),
  openExternal = url => view.open?.(url, "_blank", "noopener,noreferrer"),
} = {}) {
  if (!doc || !container) return null;

  const aboutBtn = doc.getElementById("house-about-open");
  const licenceBtn = doc.getElementById("house-licence-open");
  const protocol = doc.location?.protocol ?? "";
  const desktop = view?.__REFRAMED_DESKTOP__ === true;
  const hostedOrDesktop = desktop || protocol === "http:" || protocol === "https:";
  if (licenceBtn) licenceBtn.hidden = !hostedOrDesktop;

  let active = null;
  function closeActive() {
    if (!active) return;
    const {overlay, previous} = active;
    active = null;
    overlay.remove();
    if (previous?.isConnected) previous.focus?.();
  }

  function mountModalPanel(title, {width = 438, height = null, datasetKey = "portAbout"} = {}) {
    closeActive();
    const previous = doc.activeElement;
    const overlay = doc.createElement("div");
    overlay.dataset[datasetKey] = "true";
    Object.assign(overlay.style, {
      position: "absolute",
      inset: "22px 0 0",
      zIndex: "10000",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: "10px",
      boxSizing: "border-box",
    });
    const {dialog, body} = classicPortPanel(doc, title, closeActive, "Close window");
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-label", title);
    dialog.tabIndex = -1;
    Object.assign(dialog.style, {
      width: `${width}px`,
      maxWidth: "100%",
      maxHeight: "100%",
      ...(height ? {height: `${height}px`} : {}),
    });
    Object.assign(body.style, {display: "flex", flexDirection: "column", minHeight: "0"});

    const focusables = [];
    for (const type of ["pointerdown", "pointerup", "pointermove", "click", "dblclick", "wheel", "keyup"]) {
      overlay.addEventListener(type, event => event.stopPropagation());
    }
    overlay.addEventListener("keydown", event => {
      event.stopPropagation();
      if (event.key === "Escape") {
        event.preventDefault();
        closeActive();
      } else if (event.key === "Tab") {
        const targets = focusables.filter(node => node?.isConnected && !node.disabled);
        if (!targets.length) return;
        event.preventDefault();
        const at = targets.indexOf(doc.activeElement);
        const next = at < 0
          ? (event.shiftKey ? targets.length - 1 : 0)
          : (at + (event.shiftKey ? -1 : 1) + targets.length) % targets.length;
        targets[next].focus();
      }
    });
    overlay.appendChild(dialog);
    container.appendChild(overlay);
    active = {overlay, dialog, previous};
    return {overlay, dialog, body, focusables};
  }

  function openAbout() {
    const {body, focusables} = mountModalPanel("About Babyz Reframed", {width: 440, datasetKey: "babyzAbout"});
    const reframedList = makeSunkenScrollList(doc, 124);
    reframedList.dataset.portAboutList = "reframed";
    for (const [index, text] of BABYZ_REFRAMED_PARAGRAPHS.entries()) {
      const p = doc.createElement("div");
      if (index > 0) p.style.marginTop = "6px";
      p.textContent = text;
      reframedList.appendChild(p);
    }
    const ul = doc.createElement("div");
    ul.style.marginTop = "6px";
    for (const item of BABYZ_REFRAMED_LINKS) {
      const row = doc.createElement("div");
      row.style.marginTop = "2px";
      const bullet = doc.createElement("span");
      bullet.textContent = "• ";
      const link = doc.createElement("a");
      link.textContent = item.label;
      link.tabIndex = 0;
      link.title = item.url;
      link.dataset.href = item.url;
      link.setAttribute("role", "link");
      Object.assign(link.style, {color: "#0000ff", textDecoration: "underline", cursor: "pointer"});
      link.addEventListener("click", event => {
        event.preventDefault();
        openExternal(item.url);
      });
      link.addEventListener("keydown", event => {
        if (event.key === "Enter") {
          event.preventDefault();
          openExternal(item.url);
        }
      });
      row.append(bullet, link);
      ul.appendChild(row);
      focusables.push(link);
    }
    reframedList.appendChild(ul);
    body.appendChild(makeClassicGroup(doc, "Babyz Reframed", reframedList));

    const originalList = makeSunkenScrollList(doc, 96);
    originalList.dataset.portAboutList = "original";
    for (const [index, text] of BABYZ_ORIGINAL_LINES.entries()) {
      const line = doc.createElement("div");
      if (index === 0) line.style.fontWeight = "bold";
      if (index > 0) line.style.marginTop = "5px";
      line.textContent = text;
      originalList.appendChild(line);
    }
    const origGroup = makeClassicGroup(doc, "Babyz Original", originalList);
    origGroup.dataset.windowGrow = "true";
    body.appendChild(origGroup);

    const footer = doc.createElement("div");
    Object.assign(footer.style, {display: "flex", justifyContent: "flex-end", marginTop: "4px"});
    const ok = classicPushButton(doc, "OK");
    ok.classList.add("nd-default");
    ok.addEventListener("click", closeActive);
    footer.appendChild(ok);
    body.appendChild(footer);
    focusables.push(ok);
    ok.focus();
  }

  async function openLicence() {
    const {overlay, body, focusables} = mountModalPanel("Licence", {width: 438, height: 429, datasetKey: "licence"});
    const list = makeSunkenScrollList(doc, null);
    list.dataset.portAboutList = "licence";
    Object.assign(list.style, {flex: "1 1 0", minHeight: "120px"});
    const loading = doc.createElement("div");
    loading.textContent = "Loading licence\u2026";
    list.appendChild(loading);

    const group = makeClassicGroup(doc, "Licence", list);
    Object.assign(group.style, {display: "flex", flexDirection: "column", flex: "1 1 0", minHeight: "0"});
    body.appendChild(group);

    const footer = doc.createElement("div");
    Object.assign(footer.style, {display: "flex", justifyContent: "flex-end", flex: "none", marginTop: "4px"});
    const ok = classicPushButton(doc, "OK");
    ok.classList.add("nd-default");
    ok.addEventListener("click", closeActive);
    footer.appendChild(ok);
    body.appendChild(footer);

    let source;
    let helpPages = null;
    try {
      [helpPages, source] = await Promise.all([
        load("browser-help-pages.js"),
        fetchImpl("/content/licence.md", {cache: "no-store"}).then(res => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.text();
        }),
      ]);
    } catch (error) {
      source = error;
    }

    if (active?.overlay !== overlay) return;
    list.textContent = "";
    if (typeof source !== "string" || !helpPages) {
      const alert = doc.createElement("div");
      alert.setAttribute("role", "alert");
      alert.textContent = `This page could not be loaded (${source?.message ?? source}).`;
      list.appendChild(alert);
    } else {
      const legend = group.querySelector("legend");
      const title = helpPages.helpFrontMatter(source).title;
      if (legend && title) legend.textContent = title;
      const parsed = helpPages.helpBlocks(source);
      parsed.forEach((block, index) => {
        const line = doc.createElement("div");
        line.style.marginTop = index === 0 ? "0" : block.type === "item" && parsed[index - 1]?.type === "item" ? "1px" : "5px";
        const writeInlines = inlines => {
          for (const token of inlines) {
            if (token.t === "link") {
              const a = doc.createElement("a");
              a.textContent = token.text;
              a.tabIndex = 0;
              a.title = token.url;
              a.dataset.href = token.url;
              a.setAttribute("role", "link");
              Object.assign(a.style, {color: "#0000ff", textDecoration: "underline", cursor: "pointer"});
              a.addEventListener("click", event => {
                event.preventDefault();
                openExternal(token.url);
              });
              a.addEventListener("keydown", event => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  openExternal(token.url);
                }
              });
              focusables.splice(Math.max(0, focusables.length - 1), 0, a);
              line.appendChild(a);
            } else {
              const el = doc.createElement(token.t === "strong" ? "b" : token.t === "em" ? "i" : "span");
              el.textContent = token.text;
              line.appendChild(el);
            }
          }
        };
        if (block.type === "heading") {
          line.style.fontWeight = "bold";
          writeInlines(block.inlines);
        } else if (block.type === "code") {
          line.style.whiteSpace = "pre-wrap";
          line.textContent = block.text;
        } else if (block.type === "item") {
          Object.assign(line.style, {paddingLeft: "16px", textIndent: "-14px"});
          const bullet = doc.createElement("span");
          Object.assign(bullet.style, {display: "inline-block", width: "14px", textIndent: "0"});
          bullet.textContent = block.ordered ? `${block.number}.` : "•";
          line.appendChild(bullet);
          writeInlines(block.inlines);
        } else {
          writeInlines(block.inlines);
        }
        list.appendChild(line);
      });
    }

    if (!focusables.includes(ok)) focusables.push(ok);
    ok.focus();
  }

  aboutBtn?.addEventListener("click", openAbout);
  licenceBtn?.addEventListener("click", () => { void openLicence(); });

  return Object.freeze({openAbout, openLicence, close: closeActive});
}
