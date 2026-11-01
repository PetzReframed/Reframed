import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {createNativeLightFrameHost} from './native-light-frame-host.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import { nativeRuntimeMemoryFor } from './native-runtime-memory.js';
import { createNativeHeapRecordViews } from './native-actor-storage.js';

//47f4a0..47f50e: both captured-table pairs and the second held-pointer reload
// are significant. Native null pointers return without any virtual consumer.
export function createNativeShiftSpriteUpdate(world) {
  const fail = name => { throw new Error(`Native shift sprite update requires ${name}.`); };
  const invoke = (actor, table, slot, ...args) => {
    if (typeof world.invokeNativeShiftSpriteUpdateVirtual !== 'function') {
      const pet=isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address);
      // Bowl, treat box and treat tables hold the same exe bodies for +10c/+28/+3c/+40/+44/+48 as the brush.
      // Every ball, chew, disc, doll and Plush module, the EdibleSprite modules (Milk Bottle, Bone, Stick, Tug Toy)
      // and the Auto-Rolling Ball import the same bodies too (the dolls' +40 is their own, reached through +10c).
      // So does Sprite_Jack_X1 44f0 (a dog's Jack reaction goal can leave it in the pet's mouth).
      // MouseSprite keeps these exact inherited ScriptSprite/Alpo virtual bodies too, and so do the Enchanted and
      // Haunted Box roots (the Enchanted Box's +40 100012a0 is its own, reached through +10c in the light frame host).
      if (table!==NATIVE_MOUSE_SPRITE_TABLES.root && !pet && !['jackolantern','carpet','paintcan','paintbrush','easterbasket','easteregg','menorah','wwfind','flute','brush','bowl','tbox','snkb','glmp','bask','shel','clot','treat','food','crumb','hotc','spra','mist','musicbox','seed','wcan','bfly','danc','ppom'].includes(nativeFamilyRoomToyKind(table)) && !nativeAdoptionBallKind(table) && !['milk','bone','stick','tug','autoroll'].includes(nativeStarterToyKind(table)) && !isNativeEnchantedBoxTable(table)) fail('invokeNativeShiftSpriteUpdateVirtual');
      const geometry=createNativeLightFrameHost(world);
      if(slot===0x3c){const p=geometry.invoke(actor,table,slot,{});Object.assign(args[0],{field0:p.x,field4:p.y});return args[0];}
      //47f510..47f527 forwards the captured x/y through live +40, using argument storage as POINT output.
      if(slot===0x10c)return geometry.invoke(actor,actor.execution.field0,0x40,{},...args);
      if(slot===0x28){const heap=nativeRuntimeMemoryFor(actor),owner=heap.owner(actor),offset=heap.bytes(actor).byteOffset-heap.bytes(owner).byteOffset;return createNativeHeapRecordViews(heap,owner).record(offset+0x140,16);}
      if(slot===0x44||slot===0x48)return createNativeAlpoDrawPoint(actor,world).forwardDirty(slot,...args);
      fail('invokeNativeShiftSpriteUpdateVirtual');
    }
    const value = world.invokeNativeShiftSpriteUpdateVirtual(actor, table, slot, ...args);
    if (value?.then) fail('synchronous virtual'); return value;
  };
  const nil = value => value === null || value === 0;
  const regions = new WeakMap();
  function region(actor) {
    if (!regions.has(actor)) {
      const heap = nativeRuntimeMemoryFor(actor); if (!heap) fail('actual sprite region storage');
      const owner = heap.owner(actor), offset = heap.bytes(actor).byteOffset - heap.bytes(owner).byteOffset;
      const views = createNativeHeapRecordViews(heap, owner);
      for (const slot of [0, 12, 44]) views.pointers.add(offset + 0x160 + slot);
      regions.set(actor, views.record(offset + 0x160, 0x34));
    }
    return regions.get(actor);
  }
  function updateShiftSprite(actor) {
    const s = actor.execution, carried = s.field330c;
    if (!nil(carried) && s.field3310 > -1) {
      const table = s.field0, childTable = carried.execution.field0, output = {};
      const point = invoke(actor, table, 0x3c, output);
      if (!Number.isInteger(point?.field0) || !Number.isInteger(point?.field4)) fail('returned native draw point');
      invoke(carried, childTable, 0x10c, point.field0, point.field4);
    }
    const held = s.field32fc;
    if (!nil(held)) {
      const childTable = held.execution.field0, table = s.field0;
      const depth = invoke(held, childTable, 0x28, 0);
      invoke(actor, table, 0x48, depth);
      const currentHeld = s.field32fc, liveTable = s.field0;
      invoke(actor, liveTable, 0x44, region(currentHeld), 0);
    }
  }
  return { updateShiftSprite, hostServices: { updateShiftSprite } };
}
