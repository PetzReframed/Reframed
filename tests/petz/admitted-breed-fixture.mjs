import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {admitNativeBreedChild, createNativeBreedStartupValues} from '../../web/petz/native-breed-startup-values.js';

// Exercise the module-owned dispatch table after a custom breed has been admitted.
export async function authoredChildBinding(parent, world = {}) {
  const bytes = new TextEncoder().encode('Reframed authored breed fixture for ' + parent.name);
  admitNativeBreedChild(createHash('sha256').update(bytes).digest('hex'), parent.sha256);
  return createNativeBreedStartupValues({}, bytes, world);
}

export function originalBreedBinding(parent, world = {}) {
  const folder = parent.name.endsWith('.cat') ? 'Catz' : 'Dogz';
  const bytes = readFileSync(join(process.env.PETZ_GAME_DIR, 'Resource', folder, parent.name));
  return createNativeBreedStartupValues({}, bytes, world);
}
