// Bunny's three unused profiles as extra looks (port addition, owner decision
// 2026-11-03; only with the pigs and bunnies switch, native-pigs-bunnies.js).
// Bunny.cat ships BUNNYALBINO, BUNNYBROWN and BUNNYPINK unreferenced, without a
// [Sounds] or [Little one] row, and their textures sit in Petz 5 Rez.dll. At load
// BN.lnz is merged with them: BN stays the structure (sounds, baby LnZ, scales,
// species) and each section below holds every look under one "#4.A" choice, the
// LnZ parser's lettered variation (as PG.lnz's "#10.B"). The choice follows the
// pet's stored LnZ seed, so a look survives saving. native-lnz-sections.js supplies
// the merged text to a BN.lnz read, but a saved pet's own LnZ text comes first, so
// bunnies made before keep their fur. The module bytes stay untouched.
import {decodeNativeBase64} from './native-base64.js';

const LOOK_SECTIONS = ['[256 Eyelid Color]', '[Texture List]', '[Ballz Info]', '[Paint Ballz]', '[Add Ball]'];
const LOOKS = ['BN', 'BUNNYALBINO', 'BUNNYBROWN', 'BUNNYPINK'];
const lines = bytes => String.fromCharCode(...bytes).split('\n').map(line => line.replace(/\r$/, ''));
const header = line => line.trimStart().startsWith('[');
// The rows the parser keeps for a section: a blank line closes it, ; and // lines are comments.
function sectionSpan(rows, name) {
  const start = rows.findIndex(line => line.trimStart().startsWith(name));
  if (start < 0) throw new Error(`Native Bunny looks require ${name}.`);
  let end = start + 1;
  while (end < rows.length && rows[end].trim() !== '' && !header(rows[end])) end++;
  return [start + 1, end];
}
const sectionRows = (rows, name) => {
  const [start, end] = sectionSpan(rows, name);
  return rows.slice(start, end).filter(line => !/^\s*(;|\/\/)/.test(line));
};
export function mergeNativeBunnyLooks(bn, albino, brown, pink) {
  const looks = [bn, albino, brown, pink].map(lines);
  const merged = looks[0].slice();
  for (const name of LOOK_SECTIONS) {
    const [start, end] = sectionSpan(merged, name);
    const body = looks.flatMap((rows, index) => [`#${4 - index}.A`, ...sectionRows(rows, name)]);
    merged.splice(start, end - start, ...body, '##');
  }
  // As text mode reads a resource ("rt"): a kept CR would stay in the [Little one] path.
  const text = merged.join('\n');
  const out = new Uint8Array(text.length + 1);
  for (let i = 0; i < text.length; i++) out[i] = text.charCodeAt(i);
  return out;
}
const isBunny = packet => packet?.modules?.[0]?.container === 'Catz/Bunny.cat';
// The look textures join the Bunny packet as Petz 5 Rez rows and declared names.
export function nativeBunnyLooksPacket(packet, looks) {
  if (!looks || !isBunny(packet)) return packet;
  const textures = [...packet.textures, ...looks.resources.map((row, index) =>
    ({ index: packet.textures.length + index, name: row.name, type: 'BMP', mode: 0 }))];
  const modules = packet.modules.map((module, index) => index === 2
    ? { ...module, resources: [...module.resources, ...looks.resources] } : module);
  return { ...packet, textures, modules };
}
const rowBytes = row => row.encoded instanceof Uint8Array ? row.encoded : decodeNativeBase64(row.encoded, row.size);
const isBnLnz = name => {
  const text = String.fromCharCode(...name.subarray(0, name.indexOf(0))).toLowerCase();
  return text.slice(text.lastIndexOf('\\') + 1) === 'bn.lnz';
};
// world.nativeBunnyLooks: undefined unless the switch is on and the bundle has the rows.
export function createNativeBunnyLooks(packets, looks) {
  const packet = packets.find(isBunny);
  if (!looks || !packet) return undefined;
  const rows = packet.modules[0].resources;
  const merged = mergeNativeBunnyLooks(...LOOKS.map(name => rowBytes(rows.find(row => row.type === 'LNZ' && row.name.toUpperCase() === name))));
  return { text: name => isBnLnz(name) ? merged : null };
}
