// Adoptable pigs and bunnies (port addition, owner-approved deviation; the
// PETZ_PIGS_BUNNIES switch and its General Options checkbox, read at load).
// world.nativePigsBunnies is true only when the switch was on as the game loaded.
// With it off every caller keeps the exact original path.
// - Pig.dog and Bunny.cat move to \Resource\Pigz\Pig.pig and
//   \Resource\Bunnyz\Bunny.bunny (byte copies; DownloadInfo::LoadAll 4bbb70 scans
//   them as dogs and cats, ELoadType 1 and 0, so class lookups keep working).
// - Pick a Pet 4dddc0 lists every breed; Adopt Now 4de7a0 does not neuter them.
// - A pig with a pig or a bunny with a bunny may mate (543020, 55f9f0, 57f1b0);
//   their genome gets the LnZ genes 4bed10 builds only for cats and dogs, the
//   offspring descriptor 4c8260 reads Pig's LnZ from \PtzFiles\Dog, and the
//   conception banner 529c90 names a "piglet" or a "baby bunny".
import {getNativeBreedVtableEvidence} from './native-breed-startup-values.js';

export const NATIVE_PIGS_BUNNIES_FILES = Object.freeze({
  'c:\\petz\\resource\\dogz\\pig.dog': 'C:\\Petz\\Resource\\Pigz\\Pig.pig',
  'c:\\petz\\resource\\catz\\bunny.cat': 'C:\\Petz\\Resource\\Bunnyz\\Bunny.bunny',
});
// The installed file path a payload file is mounted at.
export function nativePigsBunniesFilePath(path, on) {
  if (on !== true) return path;
  return NATIVE_PIGS_BUNNIES_FILES[path.replaceAll('/', '\\').toLowerCase()] ?? path;
}
// 'Pig.dog' or 'Bunny.cat' for a pet of those breeds while the switch is on.
export function nativePigBunnyBreed(world, actor) {
  if (world?.nativePigsBunnies !== true) return null;
  const name = getNativeBreedVtableEvidence(actor?.execution?.field0)?.name;
  return name === 'Pig.dog' || name === 'Bunny.cat' ? name : null;
}
export function nativeSamePigBunnyBreed(world, first, second) {
  const breed = nativePigBunnyBreed(world, first);
  return breed !== null && breed === nativePigBunnyBreed(world, second);
}
