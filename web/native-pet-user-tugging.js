import {isNativeUtilitySpriteTable} from './native-utility-sprite-tables.js';
import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePetEndFloorPlay} from './native-pet-end-floor-play.js';
import {createNativePetRelativePoint} from './native-pet-relative-point.js';
import {createNativePetSocialAwareness} from './native-pet-social-awareness.js';
import {createNativeScriptSpriteAttachment} from './native-script-sprite-attachment.js';
import {createNativePetAlertActions} from './native-pet-alert-actions.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import { isNativeBreedVtable } from './native-breed-startup-values.js';
import { NATIVE_AREA_TABLES } from './native-area-construction.js';
import { NATIVE_UTILITY_SPRITE_VTABLES } from './native-pet-utility-sprites.js';
import { nativeRuntimeMemoryFor } from './native-runtime-memory.js';
import { createNativePetState } from './native-pet-state.js';
import { createNativePettingContact } from './native-petting-contact.js';
import { createNativeStackReset } from './native-stack-reset.js';
import { createNativeTraitMapping } from './native-trait-mapping.js';
import { createNativeReferenceLink } from './native-reference-link.js';
import { randomSample } from './goal-selection.js';

// Complete51e910..51eb5c control flow. Virtual tables are captured at native
// loads, including paired trait/chance calls and cursor callbacks. Unrecovered
// target virtuals remain explicit; absent held pointers take the native return.
export function createNativePetUserTugging(world) {
  const fail = name => { throw new Error(`Native pet user tugging requires ${name}.`); };
  const call = (name, ...args) => {
    if (typeof world[name] !== 'function') fail(name);
    const result = world[name](...args); if (result?.then) fail(`synchronous ${name}`); return result;
  };
  const known = table => isNativeBreedVtable(table) || [0x5b7e28, 0x5b88c0, 0x5b92d8].includes(table?.address);
  const nil = value => value === null || value === 0;
  const truth = value => (Number(value) & 255) !== 0;
  const flag = (owner, offset) => {
    const heap = nativeRuntimeMemoryFor(owner);
    const value = heap ? heap.bytes(owner, offset, 1)[0] : owner[`flag${offset.toString(16)}`];
    if (!Number.isInteger(value) || value < 0 || value > 255) fail('live byte flag');
    return value;
  };
  function invoke(actor, table, slot, ...args) {
    if (slot === 0x224 && ['jackolantern','paintcan','paintbrush','easterbasket','easteregg','menorah','wwfind','flute','brush','bowl','hotc','musicbox','seed','wcan','bfly'].includes(nativeFamilyRoomToyKind(table))) return createNativeToyUpdateVirtuals(world)(actor,table,slot,...args);
    if (slot === 0x224 && (nativeStarterToyKind(table) || nativeAdoptionBallKind(table))) return createNativeToyUpdateVirtuals(world)(actor,table,slot,...args); //4a88b0
    if (known(table)) {
      if (slot === 0x318) return createNativePetRelativePoint(world).relativePoint(actor,...args);
      if (slot === 0x328 || slot === 0x18c) return createNativePetSocialAwareness(world).invoke(actor,table,slot,...args);
      if (slot === 0x3a0) return createNativeScriptSpriteAttachment(world).invoke(actor,table,slot,...args);
      if (slot === 0x820) return createNativePetAlertActions(world).invoke(actor,table,slot,...args);
      if (slot === 0x100) return actor.execution.field32fc;
      if (slot === 0x26c) {
        const target = args[0]; if (nil(target)) return false;
        const targetTable = target.execution.field0;
        if (known(targetTable)) return true;
        if (nativeStarterToyKind(targetTable) || nativeAdoptionBallKind(targetTable)) return false; //starter and ball modules import IsPet 4b2670
        if (isNativeUtilitySpriteTable(targetTable) || ['jackolantern','paintcan','paintbrush','easterbasket','easteregg','menorah','wwfind','flute','brush','tbox','snkb','glmp','bask','shel','clot','treat','food','crumb','bowl','hotc','spra','mist','musicbox','seed','wcan','bfly','danc','ppom'].includes(nativeFamilyRoomToyKind(targetTable))) return false; //Sprite_Jack_X1 44f0 (+10 4b2670, +224 4a88b0), Brush, Sprite_TBox, Sprite_Trea, Sprite_Food, Sprite_Crum, Sprite_Bowl, Sprite_HotC, Sprite_Spra and Sprite_Mist +10=4b2670
        return call('invokeNativePetUserTuggingVirtual', target, targetTable, 0x10);
      }
      if (slot === 0x240) return false; //4b2670
      if (slot === 0x410) return createNativeTraitMapping(actor, world).map(...args);
      if (slot === 0x2b8) return (randomSample(() => call('nextRandom')) >> 2) % 100 < args[0];
      if (slot === 0xe8) return createNativePettingContact(actor, world).getModelBall(args[0]);
      if (slot === 0x84) return createNativeStackReset(actor, world).resetStack(...args);
    }
    return call('invokeNativePetUserTuggingVirtual', actor, table, slot, ...args);
  }
  function* endTugTask(actor,table,value) {
    if(known(table)&&world.invokeNativePetUserTuggingVirtual===undefined)return yield* createNativePetEndFloorPlay(world).invokeTask(actor,0x620,value);
    return yield* resolveNativeTaskResultTask(invoke(actor,table,0x620,value));
  }
  function* handleUserTuggingTask(actor) {
    const s = actor.execution, v = (slot, ...args) => invoke(actor, s.field0, slot, ...args);
    if (flag(s, 0x496c)) {
      const manager = s.field3d50, table = manager.field0;
      if (!nil(call('invokeNativePetUserTuggingGoalVirtual', actor, manager, table, 8, -1, 0, 0, 100))) yield* endTugTask(actor,s.field0,0);
      return;
    }
    const held = v(0x100);
    if (nil(held) || truth(v(0x26c, held))) return;
    const shell = () => call('getScriptCallbackGlobals', actor);
    if (!flag(shell(), 0x2da) || flag(shell(), 0x2db)) return;
    const captured = s.field0;
    if (world.global66a338 === undefined) fail('global66a338');
    const point = {}, rect = {};
    invoke(actor, captured, 0x318, point, world.global66a338);
    v(0x328, rect, held);
    if (![point.field0, point.field4, rect.field0, rect.field4, rect.field8, rect.fieldc].every(Number.isInteger)) fail('native cursor point and held rectangle');
    if (point.field0 < rect.field0 || point.field0 >= rect.field8 || point.field4 < rect.field4 || point.field4 >= rect.fieldc) return;
    let physical = false;
    const host = s.field3b64;
    if (!nil(host)) {
      const alpo = host.field0 === NATIVE_AREA_TABLES.root || host.field0 === NATIVE_AREA_TABLES.crib || (isNativeFamilyRoomAreaTable(host.field0)||(isNativeNurseryAreaTable(host.field0)||isNativeSceneAreaTable(host.field0)))
        ? null : call('castNativeHost', actor, host, 'AlpoSprite');
      if (!nil(alpo)) physical = truth(invoke(alpo, alpo.execution.field0, 0x240));
    }
    let table = s.field0;
    const first = invoke(actor, table, 0x410, 2, 80, 0);
    let relinquish = false;
    if (truth(invoke(actor, table, 0x2b8, first))) {
      table = s.field0;
      const second = invoke(actor, table, 0x410, 4, 100, 0);
      relinquish = truth(invoke(actor, table, 0x2b8, second));
    }
    const ball = s.field3310;
    if (ball === v(0xe8, 3) && shell().field30 !== 0 && v(0x18c, 1) !== 0 && !physical && !relinquish) {
      s.flag496c = 1;
      createNativeReferenceLink(world).assign(s.field4b10, world.global66a338);
      v(0x84, 1, 5);
      yield* createNativePetState(actor, world).newStateTask(59);
      return;
    }
    v(0x3a0, -1, 666);
    invoke(held, held.execution.field0, 0x224);
    v(0x820, 9);
  }
  const handleUserTugging=(...args)=>runNativeSynchronousTask(handleUserTuggingTask(...args));
  return { handleUserTugging,handleUserTuggingTask, hostServices: { handleUserTugging,handleUserTuggingTask } };
}
