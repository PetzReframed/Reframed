// Adoptable pigs and bunnies (port addition, deliberate deviation; one switch
// for each animal: the deployment's PETZ_PIGS_BUNNIES default and the box of File >
// Local Files' Breeds: Pigz or Breeds: Bunnyz, read at load).
// world.nativePigsBunnies says which were on as the game loaded: {pig, bunny}, or
// true for both (as tests and older callers give it); anything else is neither.
// With an animal off every caller keeps the exact original path for it.
// - Pig.dog moves to \Resource\Pigz\Pig.pig while the pig is on, and Bunny.cat to
//   \Resource\Bunnyz\Bunny.bunny while the bunny is (byte copies; DownloadInfo::LoadAll
//   4bbb70 scans them as dogs and cats, ELoadType 1 and 0, so class lookups keep working).
// - Pick a Pet 4dddc0 lists the special breed of each animal that is on (the rows it
//   leaves out stay the last of the catalog: nativePigsBunniesSkip); Adopt Now 4de7a0
//   does not neuter it.
// - A pig with a pig or a bunny with a bunny may mate (543020, 55f9f0, 57f1b0);
//   their genome gets the LnZ genes 4bed10 builds only for cats and dogs, the
//   offspring descriptor 4c8260 reads Pig's LnZ from \PtzFiles\Dog, and the
//   conception banner 529c90 names a "piglet" or a "baby bunny".
import {getNativeBreedVtableEvidence} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {PETZ_HOSTED_SPECIES} from './species.js';

// The original file of each animal (lower case) and the file it moves to, and its animal: the species table's rows
// with a breed of their own (species.js).
export const NATIVE_PIGS_BUNNIES_FILES = Object.freeze(Object.fromEntries(PETZ_HOSTED_SPECIES.map(s => [s.originalPath.toLowerCase(), s.path])));
const ANIMALS = Object.freeze(Object.fromEntries(PETZ_HOSTED_SPECIES.map(s => [s.originalPath.toLowerCase(), s.animal])));
const NONE = Object.freeze({pig: false, bunny: false}), PIG = Object.freeze({pig: true, bunny: false});
const BUNNY = Object.freeze({pig: false, bunny: true}), BOTH = Object.freeze({pig: true, bunny: true});
// The two switches as one value, {pig, bunny}: true is both, an object gives each, anything else is neither.
export function nativePigsBunniesValue(value) {
  if (value === true) return BOTH;
  if (!value || typeof value !== 'object') return NONE;
  return value.pig === true ? (value.bunny === true ? BOTH : PIG) : (value.bunny === true ? BUNNY : NONE);
}
// Which of the two animals this game offers.
export const nativePigsBunniesOn = world => nativePigsBunniesValue(world?.nativePigsBunnies);
// Whether the special breed of a species is on: the pig is the dogs' and the bunny the cats' (LoadInfo +310: 0, a cat).
export const nativeSpecialBreedOn = (world, species) => nativePigsBunniesOn(world)[species === 0 ? 'bunny' : 'pig'];
// The installed file path a payload file is mounted at.
export function nativePigsBunniesFilePath(path, on) {
  const key = path.replaceAll('/', '\\').toLowerCase();
  return nativePigsBunniesValue(on)[ANIMALS[key]] === true ? NATIVE_PIGS_BUNNIES_FILES[key] : path;
}
// The Case loads a saved pet by its game-relative path, including the folder
// and extension. A live adoption switch can change without remounting files.
export function resolveSavedPigBunnyPath(world, bytes) {
  const mounted = world.nativePigsBunniesPaths ?? world.nativePigsBunnies;
  if (mounted === undefined) return;
  const end = bytes.indexOf(0);
  if (end <= 0) return;
  const path = String.fromCharCode(...bytes.subarray(0, end)).replaceAll('/', '\\');
  const key = ('C:\\Petz' + path).toLowerCase();
  for (const species of PETZ_HOSTED_SPECIES) {
    if (key !== species.originalPath.toLowerCase() && key !== species.path.toLowerCase()) continue;
    const target = nativePigsBunniesFilePath(species.originalPath, mounted).slice(7);
    for (let i = 0; i < target.length; i++) bytes[i] = target.charCodeAt(i);
    bytes[target.length] = 0;
    return;
  }
}
// How many rows at the end of the sorted breed catalog Pick A Pet, Random and rehoming leave out: the special breeds
// that are off. The catalog sorts enabled animals first (native-runtime-initialization.js compareBreed).
// Each disabled species can have additional custom breeds after its stock row.
export function nativePigsBunniesSkip(world, mode) {
  const on = nativePigsBunniesOn(world);
  const stock = (mode !== 0 && !on.pig ? 1 : 0) + (mode !== 1 && !on.bunny ? 1 : 0);
  if (!stock) return 0;
  const rows = world?.global66a598, count = world?.global66a59c | 0, heap = rows ? nativeRuntimeMemoryFor(rows) : null;
  if (!heap) return stock;
  let skip = stock;
  while (skip < count) {
    const bytes = heap.bytes(rows, (count - skip - 1) * 0x430, 0x430);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
    if (!(view.getUint32(0x314, true) & 8) || nativeSpecialBreedOn(world, view.getInt32(0x310, true))) break;
    skip++;
  }
  return skip;
}
// Whether the player keeps a pig, and whether a bunny (the roster, 66aa00: a row's LoadInfo +314 bit 3 marks a special
// breed, +310 is its species), so that the box of that animal stays ticked while one is kept.
export function nativePigsBunniesRoster(world) {
  const rows = world?.global66aa00, count = world?.global66aa04 | 0, heap = rows ? nativeRuntimeMemoryFor(rows) : null, out = {pig: false, bunny: false};
  if (!heap) return out;
  for (let i = 0; i < count; i++) {
    const b = heap.bytes(rows, Math.imul(i, 0x430), 0x430), d = new DataView(b.buffer, b.byteOffset, 0x430);
    if (d.getUint32(0x314, true) & 8) out[d.getInt32(0x310, true) === 0 ? 'bunny' : 'pig'] = true;
  }
  return out;
}
// 'Pig.dog' or 'Bunny.cat' for a pet of those breeds while its animal is on.
export function nativePigBunnyBreed(world, actor) {
  const on = nativePigsBunniesOn(world);
  if (on === NONE) return null;
  const name = getNativeBreedVtableEvidence(actor?.execution?.field0)?.name;
  return PETZ_HOSTED_SPECIES.some(s => s.original === name && on[s.animal]) ? name : null;
}
export function nativeSamePigBunnyBreed(world, first, second) {
  const breed = nativePigBunnyBreed(world, first);
  return breed !== null && breed === nativePigBunnyBreed(world, second);
}
// The Pig's breed id: its LoadInfo id (resources/petz/breeds/pigz/Pig/load info.json), which a pig keeps at +3692 and
// its genes that choose a breed hold, whether its animal is on or off.
export const NATIVE_PIG_BREED_ID = 0x3fc;
// Port species Horsez (.horse): on by default (PETZ_HORSES / petz-port.horses).
export const nativeHorsesOn = world => world?.nativeHorses !== false;
export function nativeHorsesRoster(world) {
  const rows = world?.global66aa00, count = world?.global66aa04 | 0, heap = rows ? nativeRuntimeMemoryFor(rows) : null;
  if (!heap) return false;
  for (let i = 0; i < count; i++) {
    const b = heap.bytes(rows, Math.imul(i, 0x430) + 0x202, 260);
    const end = b.indexOf(0);
    const path = String.fromCharCode(...(end < 0 ? b : b.subarray(0, end))).replaceAll('/', '\\').toLowerCase();
    if (path.includes('\\resource\\horsez\\') || path.endsWith('.horse')) return true;
  }
  return false;
}
