// Shared resource checks for a player's breed file and the game's resource packets.
const fail = message => { throw new Error(`Native texture resources: ${message}.`); };
const validName = value => typeof value === "string" && /^[\x20-\x7e]{1,123}$/.test(value) && !/[\\/]/.test(value);
const nameKey = value => {
  if (!validName(value)) fail("invalid bounded ANSI resource name");
  return value.toUpperCase();
};

// Validate without synthesizing a BMP file header around original DIB bytes.
export function validateNativeResourceBitmap(bytes) {
  const file = bytes[0] === 66 && bytes[1] === 77, base = file ? 14 : 0;
  if (bytes.length < base + 40) fail("truncated bitmap header");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const width = view.getInt32(base + 4, true), height = view.getInt32(base + 8, true);
  const colors = view.getUint32(base + 32, true) || 256;
  if (view.getUint32(base, true) !== 40 || width <= 0 || height === 0 ||
      width * Math.abs(height) > 1024 * 1024 || view.getUint16(base + 12, true) !== 1 ||
      view.getUint16(base + 14, true) !== 8 || view.getUint32(base + 16, true) !== 0 ||
      colors > 256) fail("requires bounded uncompressed indexed bitmap");
  const paletteEnd = base + 40 + colors * 4;
  const start = file ? view.getUint32(10, true) : paletteEnd;
  const stride = Math.ceil(width / 4) * 4;
  if (start < paletteEnd || start + stride * Math.abs(height) > bytes.length) fail("truncated bitmap pixels/palette");
  for (let y = 0; y < Math.abs(height); y++) {
    for (let x = 0; x < width; x++) if (bytes[start + y * stride + x] >= colors) fail("pixel exceeds palette");
  }
}

function lnzResourceName(path) {
  if (typeof path !== "string" || !/^[\x20-\x7e]{1,259}$/.test(path) || /[/:]/.test(path) ||
      path.split("\\").some(part => part === "." || part === "..")) fail("unsupported LnZ resource reference");
  const name = path.slice(path.lastIndexOf("\\") + 1);
  if (!/\.lnz$/i.test(name)) fail("unsupported LnZ resource reference");
  return nameKey(name.slice(0, -4));
}

// This proves static dependency closure, not LnZ parsing or variation selection.
// Payload bytes remain untouched; only XLoad's rt path may strip CR/append NUL.
function lnzInventory(bytes) {
  if (!bytes.length || bytes.some(byte => (byte < 32 && byte !== 9 && byte !== 10 && byte !== 13) || byte >= 127)) {
    fail("LnZ requires bounded ASCII text without NUL");
  }
  let section = "", adult = false, directives = false;
  const references = new Map();
  const text = new TextDecoder().decode(bytes);
  for (let start = 0; start <= text.length;) {
    const newline = text.indexOf("\n", start);
    let end = newline < 0 ? text.length : newline;
    if (end > start && text.charCodeAt(end - 1) === 13) end--;
    let line = text.slice(start, end);
    start = newline < 0 ? text.length + 1 : newline + 1;
    // The original inventory removes carriage returns even within names.
    if (line.includes("\r")) line = line.replaceAll("\r", "");
    line = line.replace(/^[ \t\v\f]+/, "");
    if (line.startsWith(";") || line.startsWith("//")) continue;
    if (line.startsWith("[")) {
      if (!line.includes("]")) fail("unterminated LnZ header");
      section = line.slice(0, line.indexOf("]") + 1);
      adult ||= section === "[Ballz Info]";
      if (["[Default Linez File]", "[Little one]"].includes(section) && directives) {
        fail("LnZ dependency after random directives is unprovable");
      }
    } else if (!line) section = "";
    else if (line.startsWith("#")) {
      directives = true;
      if (["[Default Linez File]", "[Little one]"].includes(section)) fail("conditional LnZ dependency is unprovable");
    } else if (["[Default Linez File]", "[Little one]"].includes(section)) {
      if (references.has(section)) fail("requires a single static LnZ dependency per header");
      if (section === "[Little one]") {
        const comment = line.search(/;|\/\//);
        if (comment >= 0) line = line.slice(0, comment).replace(/[ \t]+$/, "");
      }
      references.set(section, lnzResourceName(line));
    }
  }
  return { adult, references };
}
export { fail as nativeResourceFailure, nameKey as nativeResourceName, validName as isNativeResourceName, lnzResourceName, lnzInventory as nativeLnzInventory };
