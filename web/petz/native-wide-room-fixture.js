import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {castNativeStartupAlpoSprite} from './native-pet-startup-world-references.js';
import {isNativeAdoptionSpriteTable} from './native-adoption-sprite-construction.js';
import {NATIVE_CURSOR_TABLES} from './native-cursor-construction.js';
import {isNativeLairTable} from './native-family-room-lair.js';
import {isNativeKitchenCabinetTable} from './native-kitchen-cabinet.js';
import {nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {nativeWeatherParticleKind} from './native-weather-particles.js';
import {nativeWeatherSpriteKind} from './native-weather-sprite-construction.js';

function pointer(actor, offset) {
  if (actor?.execution) return actor.execution['field' + offset.toString(16)];
  const memory = nativeRuntimeMemoryFor(actor);
  return memory && memory.bytes(actor).length >= offset + 4 ? memory.readPointer(actor, offset) : null;
}

export function isWideRoomFixture(actor) {
  const table = pointer(actor, 0);
  if (!table || isNativeAdoptionSpriteTable(table)) return false;
  if (table.module) return /^Area[/\\].+\.env$/i.test(table.module.container);
  return isNativeLairTable(table) || isNativeKitchenCabinetTable(table) ||
    ['snowground', 'vaselid', 'salonclosetcase'].includes(nativeKitchenPropKind(table)) ||
    Boolean(nativeWeatherParticleKind(table) || nativeWeatherSpriteKind(table));
}

// Host membership describes the group painted by a parent's Draw. A toy on an
// environmental shelf keeps its own anchor. Case controls and nested pet parts
// share their foreground parent's anchor; the cursor never anchors a grab.
export function wideRoomActorRoot(actor) {
  let root = actor;
  const visited = new Set();
  while (root && !visited.has(root)) {
    visited.add(root);
    const host = pointer(root, 0x3b64);
    const parent = host && castNativeStartupAlpoSprite(host, () => null);
    if (!parent || visited.has(parent) || isWideRoomFixture(parent) ||
        pointer(parent, 0) === NATIVE_CURSOR_TABLES.root) break;
    root = parent;
  }
  return root;
}
