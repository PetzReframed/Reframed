// Both the preview and the offline player use this frame. The pen stays
// square, with the title strip outside the pet and toy coordinate system.
export function frameHeight(frame, size) {
  return frame === "95" || frame === "xp" ? size + 28 : size;
}

export function websiteLink(value) {
  if (typeof value !== "string" || !/^https?:\/\/[^/\s]/i.test(value) || /[\x00-\x1f\\]/.test(value)) return "";
  try {
    const url = new URL(value);
    return url.username || url.password ? "" : url.href;
  } catch {
    return "";
  }
}

export const penButtonStyle = {
  background: "linear-gradient(white, #e4e2d6)", border: "1px solid #636d80", borderRadius: "4px",
  color: "#11489a", font: "bold 16px sans-serif", boxSizing: "border-box", width: "30px", height: "30px",
  position: "absolute", top: "2%", boxShadow: "1px 2px 3px #0d36733d",
};

export function playerDesign(options = {}) {
  const link = websiteLink(options.link);
  if (!link && options.link !== undefined && options.link !== "") throw new Error("Invalid player link.");
  const { frame = "none", background = "sky", caption = "", text = "#ffffff", outline = "#15264a",
    left = "#000080", right = "#1084d0", color = "#d3e7ff", petName = "", credit = "",
    nameSize = 16, creditSize = 10, nameColor = "#ffffff", creditColor = "#ffffff", labelOutline = "#000000",
    stroke = 2, font = "Tahoma", bold = true, italic = false, position = "bottom center" } = options;
  if (!["none", "line", "95", "xp"].includes(frame) ||
      !["sky", "solid", "clear", "photo", "tile", "daily"].includes(background) ||
      ![left, right, color, text, outline, nameColor, creditColor, labelOutline].every(value =>
        typeof value === "string" && /^#[a-f0-9]{6}$/i.test(value)) ||
      typeof caption !== "string" || caption.length > 64 || typeof petName !== "string" || petName.length > 64 ||
      typeof credit !== "string" || credit.length > 96 || typeof bold !== "boolean" || typeof italic !== "boolean" ||
      ![nameSize, creditSize].every(px => Number.isInteger(px) && px >= 8 && px <= 36) ||
      ![0, 1, 2, 3].includes(stroke) || !["Tahoma", "Arial", "Comic Sans MS", "Georgia", "Trebuchet MS", "Verdana"].includes(font) ||
      typeof position !== "string" || !/^(top|bottom) (left|center|right)$/.test(position)) throw new Error("Invalid player style.");
  return { frame, background, caption, text, outline, left, right, color, petName, credit, link,
    nameSize, creditSize, nameColor, creditColor, labelOutline, stroke, font, bold, italic, position };
}

// Use the visitor's calendar date, including on days when the clocks change.
export function dailyIndex(count, date = new Date()) {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000) % count;
}

export function base64Bytes(data) {
  const raw = atob(data), out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export function imageBlob(url) {
  const [header, data] = url.split(",");
  return new Blob([base64Bytes(data)], { type: header.slice(5, -7) });
}

// Native text strokes form long miters at the tips of letters like W and V.
// A disk of sharp shadows keeps the outline within the selected pixel radius.
export function labelShadow(radius, color) {
  if (!radius) return "none";
  const offsets = [];
  for (let y = -radius; y <= radius; y++) {
    for (let x = -radius; x <= radius; x++) {
      if (Math.round(Math.hypot(x, y)) <= radius) offsets.push(x + "px " + y + "px " + color);
    }
  }
  return offsets.join(",");
}

// Keep the lettering above the moving scene and out of the pet and toy hit tests.
function createPetLabel(pen) {
  const label = document.createElement("div"), name = document.createElement("div"), credit = document.createElement("div");
  Object.assign(label.style, { position: "absolute", zIndex: "1", pointerEvents: "none", userSelect: "none",
    overflowWrap: "anywhere", textWrap: "balance" });
  label.append(name, credit);
  pen.append(label);
  let style;
  function fit(line, size) {
    if (!line.textContent) return;
    line.style.fontSize = size + "px";
    line.style.whiteSpace = "nowrap";
    const width = line.clientWidth, used = line.scrollWidth;
    if (used > width && width) line.style.fontSize = Math.max(8, Math.floor(size * width / used)) + "px";
    line.style.whiteSpace = "normal";
    // Leave room for both outlines and a gap, even on a wrapped credit.
    line.style.lineHeight = "max(1.25em, 1em + " + (2 * style.stroke + 2) + "px)";
  }
  function resize() {
    if (label.hidden) return;
    fit(name, style.nameSize);
    fit(credit, style.creditSize);
  }
  new ResizeObserver(resize).observe(pen);
  return (options, floatingCaption) => {
    style = options;
    const [side, align] = style.position.split(" ");
    const top = side === "top";
    const belowControls = floatingCaption || style.link;
    const inset = top && !belowControls ? "calc(2% + 38px)" : "9px";
    label.hidden = !style.petName && !style.credit;
    name.textContent = style.petName;
    name.style.color = style.nameColor;
    credit.textContent = style.credit;
    credit.style.color = style.creditColor;
    Object.assign(label.style, { textAlign: align, top: top ? (belowControls ? "calc(2% + 38px)" : "7px") : "auto",
      bottom: top ? "auto" : "7px", left: align === "center" ? inset : "9px", right: inset,
      fontFamily: '"' + style.font + '", ' + (style.font === "Georgia" ? "serif" : "sans-serif"),
      fontStyle: style.italic ? "italic" : "normal", fontWeight: style.bold ? "bold" : "normal",
      textShadow: labelShadow(style.stroke, style.labelOutline) });
    resize();
  };
}

export function createPlayerFrame(root) {
  const title = document.createElement("div"), label = document.createElement("span");
  const pen = document.createElement("div"), edge = document.createElement("div");
  Object.assign(root.style, { position: "relative", overflow: "hidden", containerType: "inline-size" });
  Object.assign(pen.style, { position: "relative", aspectRatio: "1", display: "grid", placeItems: "center" });
  Object.assign(title.style, { pointerEvents: "none", width: "100%", zIndex: "1" });
  Object.assign(label.style, { position: "absolute", top: "50%", transform: "translateY(-50%)",
    whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" });
  Object.assign(edge.style, { position: "absolute", inset: "0", pointerEvents: "none", zIndex: "2" });
  title.append(label);
  root.append(title, pen, edge);
  const updateLabel = createPetLabel(pen);
  const link = document.createElement("a");
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = "↗︎";
  Object.assign(link.style, penButtonStyle, { right: "calc(2% + 34px)", display: "grid", placeItems: "center",
    zIndex: "2", textDecoration: "none", cursor: "pointer", fontSize: "19px" });
  let previous, url, midnight;
  function update(style, wallpaper, size) {
    const { frame, background, left, right, color, caption, text, outline } = style;
    const xp = frame === "xp", classic = frame === "95", bar = xp || classic;
    root.style.borderRadius = xp ? "8px 8px 3px 3px" : "0";
    edge.style.boxShadow = xp ? "inset 0 0 0 3px #0758dc, inset 0 0 0 4px #9ac0fa" :
      classic ? "inset 1px 1px white, inset -1px -1px black, inset 3px 3px #c0c0c0, inset -3px -3px #808080" :
      frame === "line" ? "inset 0 0 0 1px #222" : "none";
    title.hidden = !bar && !caption;
    Object.assign(title.style, { position: bar ? "relative" : "absolute", top: "0", left: "0",
      aspectRatio: bar ? size + " / 28" : "auto", height: bar ? "auto" : "38px",
      background: xp ? "linear-gradient(#4598ff,#0864f2 14%,#0055e6 45%,#0042c0)" :
        classic ? "linear-gradient(to right," + left + "," + right + ")" : "transparent" });
    label.textContent = caption || "Petz Player";
    if (style.link) {
      link.href = style.link;
      link.setAttribute("aria-label", "Open " + link.host + " in a new tab");
      if (!link.parentNode) pen.append(link);
    } else link.remove();
    updateLabel(style, !bar && caption);
    Object.assign(label.style, { color: text, left: bar ? "9px" : "3%",
      right: bar ? "9px" : style.link ? "calc(2% + 72px)" : "calc(2% + 38px)",
      font: "bold min(15px," + (bar ? 1500 / size : style.link ? 6 : 7) + "cqw) " + (xp ? "'Trebuchet MS', " : "") + "Tahoma, sans-serif",
      textShadow: [[-1,-1],[1,-1],[-1,1],[1,1]].map(([x,y]) => x + "px " + y + "px " + outline).join(",") });

    clearTimeout(midnight);
    let image = wallpaper;
    if (background === "daily" && wallpaper?.length) {
      const now = new Date();
      image = wallpaper[dailyIndex(wallpaper.length, now)];
      const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      midnight = setTimeout(() => update(style, wallpaper, size), tomorrow - now);
    }
    if (image !== previous) {
      if (url) URL.revokeObjectURL(url);
      previous = image;
      url = image ? URL.createObjectURL(imageBlob(image)) : null;
    }
    pen.style.background = url ? 'url("' + url + '") ' + (background === "photo" ? "center / cover no-repeat" : "repeat") :
      background === "solid" ? color : background === "clear" ? "transparent" : "linear-gradient(#b7d7fe, #f2f8ff)";
  }
  return { pen, update };
}
