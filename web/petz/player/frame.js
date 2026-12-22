// Both the preview and the offline player use this frame. The pen stays
// square, with the title strip outside the pet and toy coordinate system.
export function frameHeight(frame, size) {
  return frame === "95" || frame === "xp" ? size + 28 : size;
}

export function playerDesign(options = {}) {
  const { frame = "none", background = "sky", caption = "", text = "#ffffff", outline = "#15264a",
    left = "#000080", right = "#1084d0", color = "#d3e7ff" } = options;
  if (!["none", "line", "95", "xp"].includes(frame) ||
      !["sky", "solid", "clear", "photo", "tile", "daily"].includes(background) ||
      ![left, right, color, text, outline].every(value => typeof value === "string" && /^#[a-f0-9]{6}$/i.test(value)) ||
      typeof caption !== "string" || caption.length > 64) throw new Error("Invalid player style.");
  return { frame, background, caption, text, outline, left, right, color };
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
    Object.assign(label.style, { color: text, left: bar ? "9px" : "3%", right: bar ? "9px" : "40px",
      font: "bold min(15px," + (bar ? 1500 / size : 7) + "cqw) " + (xp ? "'Trebuchet MS', " : "") + "Tahoma, sans-serif",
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
