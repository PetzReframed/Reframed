import { play } from "./player.js";

const actions = ["turn", "turnLeft", "turnBack", "turnBackLeft", "idle", "idleLeft",
  "walk", "walkLeft", "walkUp", "walkDown", "rest", "restLeft",
  "pet", "petLeft", "play", "playLeft", "drink", "drinkLeft", "carry"];

function picture(url) {
  if (typeof url !== "string" || !/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(url)) {
    throw new Error("Expected a rendered image.");
  }
  return url;
}

// Only the sheets, numeric playback cues and re-encoded wallpaper cross this
// boundary. Never serialize a file, inspection, model, or arbitrary metadata.
export function playerPackage({ clips, toys }, wallpaper, size) {
  if (![400, 500, 600].includes(size)) throw RangeError("Invalid player size.");
  const media = { clips: {}, toys: [picture(toys[0]), picture(toys[1]), picture(toys[2])],
    wallpaper: wallpaper ? picture(wallpaper) : null };
  for (const key of actions) {
    const { width, height, anchor, columns, count, image, travel, entry, exit, reach, contact } = clips[key];
    if (![width, height, columns, count].every(n => Number.isSafeInteger(n) && n > 0) ||
        !Number.isSafeInteger(anchor) || count > 256) {
      throw RangeError("Invalid player frame.");
    }
    const clip = { width, height, anchor, columns, count, image: picture(image) };
    if (key.startsWith("walk") || key === "carry") {
      const cue = key === "carry" ? "grip" : "travel";
      const values = clips[key][cue];
      if (!Array.isArray(values) || values.length !== count || !Array.from(values).every(Number.isFinite) ||
          !Number.isInteger(entry) || !Number.isInteger(exit) || entry < 1 || exit <= entry || exit >= count - 1) {
        throw RangeError("Invalid player loop.");
      }
      if (cue === "travel" && (travel[0] !== 0 || travel[exit] <= travel[entry] ||
          travel.at(-1) <= travel[exit] - travel[entry])) throw RangeError("Invalid walk.");
      Object.assign(clip, { [cue]: Array.from(values), entry, exit });
    }
    if (key.startsWith("play") || key.startsWith("drink")) {
      if (!Number.isFinite(reach) || reach <= 0) throw RangeError("Invalid reach.");
      clip.reach = reach;
    }
    if (key.startsWith("play")) {
      if (!Number.isInteger(contact) || contact < 1 || contact >= count) throw RangeError("Invalid contact.");
      clip.contact = contact;
    }
    media.clips[key] = clip;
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
