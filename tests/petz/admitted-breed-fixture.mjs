import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {gameFiles, gameFilesAvailable} from './game-files.mjs';
import {join} from 'node:path';
import {admitNativeBreedChild, createNativeBreedStartupValues, NATIVE_BREED_STARTUP_EVIDENCE} from '../../web/petz/native-breed-startup-values.js';

// Exercise the module-owned dispatch table after a custom breed has been admitted.
export async function authoredChildBinding(parent, world = {}, moduleOwner = {}) {
  const bytes = new TextEncoder().encode('Reframed authored breed fixture for ' + parent.name);
  admitNativeBreedChild(createHash('sha256').update(bytes).digest('hex'), parent.sha256);
  return createNativeBreedStartupValues(moduleOwner, bytes, world);
}

export const breedFilesAvailable = Boolean(process.env.PETZ_GAME_DIR) || gameFilesAvailable;
const breedPath = name => 'Resource/' + (name.endsWith('.cat') ? 'Catz/' : 'Dogz/') + name;
let modules;
export function originalBreedBytes(name) {
  if (process.env.PETZ_GAME_DIR) return readFileSync(join(process.env.PETZ_GAME_DIR, breedPath(name)));
  // Decode all 32 together. Starting a Python decoder per breed is much slower.
  if (!modules) {
    const names = NATIVE_BREED_STARTUP_EVIDENCE.map(row => row.name);
    const bytes = gameFiles(...names.map(breedPath));
    modules = new Map(names.map((file, i) => [file, bytes[i]]));
  }
  return modules.get(name).slice();
}

export function originalBreedBinding(parent, world = {}) {
  return createNativeBreedStartupValues({}, originalBreedBytes(parent.name), world);
}
