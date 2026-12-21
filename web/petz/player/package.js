import { play } from "./player.js";

const actions = ["idle", "walk", "walkLeft", "pet", "play", "playLeft", "drink", "drinkLeft"];

function picture(url) {
  if (typeof url !== "string" || !/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(url)) {
    throw new Error("Expected a rendered image.");
  }
  return url;
}

// Only the renderer's sheets, dimensions and re-encoded wallpaper cross this
// boundary. Never serialize a file, inspection, model, or arbitrary metadata.
export function playerPackage({ clips, toys }, wallpaper, size) {
  if (![400, 500, 600].includes(size)) throw RangeError("Invalid player size.");
  const media = { clips: {}, toys: [picture(toys[0]), picture(toys[1]), picture(toys[2])],
    wallpaper: wallpaper ? picture(wallpaper) : null };
  for (const key of actions) {
    const { width, height, columns, count, image } = clips[key];
    if (![width, height, columns, count].every(n => Number.isSafeInteger(n) && n > 0)) {
      throw RangeError("Invalid player frame.");
    }
    media.clips[key] = { width, height, columns, count, image: picture(image) };
  }
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'">
<title>Petz Player</title></head>
<body style="margin:0"><main style="width:min(100%,${size}px);margin:auto"></main>
<script>(${play.toString()})(document.querySelector("main"),${JSON.stringify(media)});</script>
</body></html>`;
  // A host page may use a legacy encoding. Character references also keep the
  // block on one line when pasted through an editor that inserts line breaks.
  const source = html.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replace(/[^ -~]/gu, ch => `&#${ch.codePointAt(0)};`);
  const block = `<iframe title="Petz Player" sandbox="allow-scripts" width="${size}" height="${size}" style="border:0;display:block;max-width:100%;height:auto;aspect-ratio:1" srcdoc="${source}"></iframe>`;
  return { html, block };
}
