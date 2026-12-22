import { handFrames } from "./hand.js";
import { playerToys } from "./ball.js";
import { launch } from "./modules.js";
import { playerDesign, frameHeight } from "./frame.js";

function picture(url) {
  if (typeof url !== "string" || !/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(url)) {
    throw new Error("Expected a rendered image.");
  }
  return url;
}

// The program comes only from shipped modules. The separate gzip payload
// contains the converted drawing data, never the original input files.
export function playerPackage({ data, program, toys, hand, petting, pickup, chew }, wallpaper, size, options) {
  if (![200, 300, 400, 500, 600].includes(size)) throw RangeError("Invalid player size.");
  const design = playerDesign(options ?? { background: wallpaper ? "photo" : "sky" });
  const height = frameHeight(design.frame, size);
  if (design.background === "daily" && (!Array.isArray(wallpaper) || !wallpaper.length || wallpaper.length > 64)) {
    throw new Error("Invalid wallpaper selection.");
  }
  const selected = playerToys.map((_, i) => toys[i] ?? null);
  const frames = handFrames.map((_, index) => hand[index]);
  const extra = selected[3] || selected[8] ? [chew] : [];
  if (![program, data, ...extra, ...selected.filter(value => value !== null)].every(value =>
      typeof value === "string" && /^H4sI[A-Za-z0-9+/]+=*$/.test(value)) ||
      !frames.every(frame => [frame?.hotspotX, frame?.hotspotY].every(n => Number.isInteger(n) && n >= 0 && n < 32))) {
    throw new Error("Invalid player package.");
  }
  const media = { data, toys: selected, chew: extra[0], petting: petting !== false, pickup: pickup !== false,
    hand: frames.map(({ image, hotspotX, hotspotY }) => ({ image: picture(image), hotspotX, hotspotY })),
    size, design, wallpaper: design.background === "daily" ? wallpaper.map(picture) :
      ["photo", "tile"].includes(design.background) ? picture(wallpaper) : null };
  // Captions and labels can contain HTML punctuation, including a closing script tag.
  const payload = JSON.stringify(media).replaceAll("<", "\\u003c");
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src blob:; script-src 'unsafe-inline' blob:; style-src 'unsafe-inline'">
<title>Petz Player</title></head>
<body style="margin:0"><main style="width:min(100%,${size}px);margin:auto"></main>
<script>(${launch.toString()})(document.querySelector("main"),"${program}",${payload});</script>
</body></html>`;
  // A host page may use a legacy encoding. Character references also keep the
  // block on one line when pasted through an editor that inserts line breaks.
  const source = html.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replace(/[^ -~]/gu, ch => `&#${ch.codePointAt(0)};`);
  const sandbox = design.link ? "allow-scripts allow-popups allow-popups-to-escape-sandbox" : "allow-scripts";
  const block = `<iframe title="Petz Player" sandbox="${sandbox}" width="${size}" height="${height}" style="border:0;display:block;max-width:100%;height:auto;aspect-ratio:${size}/${height}" srcdoc="${source}"></iframe>`;
  return { html, block };
}
