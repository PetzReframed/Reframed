import { launch } from "./modules.js";

function picture(url) {
  if (typeof url !== "string" || !/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(url)) {
    throw new Error("Expected a rendered image.");
  }
  return url;
}

// The program comes only from shipped modules. The separate gzip payload
// contains the converted drawing data, never the original input files.
export function playerPackage({ data, program, toys, hand }, wallpaper, size) {
  if (![400, 500, 600].includes(size)) throw RangeError("Invalid player size.");
  const selected = [toys[0], toys[1], toys[2]];
  if (![program, data, ...selected.filter(value => value !== null)].every(value =>
      typeof value === "string" && /^H4sI[A-Za-z0-9+/]+=*$/.test(value)) ||
      ![hand.hotspotX, hand.hotspotY].every(Number.isSafeInteger)) {
    throw new Error("Invalid player package.");
  }
  const media = { data, toys: selected,
    hand: { image: picture(hand.image), hotspotX: hand.hotspotX, hotspotY: hand.hotspotY },
    wallpaper: wallpaper ? picture(wallpaper) : null };
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' blob:; style-src 'unsafe-inline'">
<title>Petz Player</title></head>
<body style="margin:0"><main style="width:min(100%,${size}px);margin:auto"></main>
<script>(${launch.toString()})(document.querySelector("main"),"${program}",${JSON.stringify(media)});</script>
</body></html>`;
  // A host page may use a legacy encoding. Character references also keep the
  // block on one line when pasted through an editor that inserts line breaks.
  const source = html.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replace(/[^ -~]/gu, ch => `&#${ch.codePointAt(0)};`);
  const block = `<iframe title="Petz Player" sandbox="allow-scripts" width="${size}" height="${size}" style="border:0;display:block;max-width:100%;height:auto;aspect-ratio:1" srcdoc="${source}"></iframe>`;
  return { html, block };
}
