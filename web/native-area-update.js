import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {NATIVE_BANNER_SPRITE_TABLES} from './native-banner-sprite-construction.js';
import {createNativeAreaWeather} from './native-area-weather.js';
import {createNativeAreaAnimation} from './native-area-animation.js';
import { nativeRuntimeMemoryFor } from './native-runtime-memory.js';
import { updateNativeAreaMediaState } from './native-area-media-state.js';
import { updateNativeAreaMediaTransition } from './native-area-media-transition.js';
import { castNativeStartupArea } from './native-pet-startup-world-references.js';

// Area/Crib RunUpdate4addf0..4ae1a5. Child traversal precedes every media,
// first-visit and visibility effect. Optional consumers remain explicit native
// calls; an absent service is never treated as successful playback/admission.
export function createNativeAreaUpdate(world, updateScenePhase) {
  const fail = name => { throw new Error(`Native Area update requires ${name}.`); };
  const call = (name, ...args) => {
    if (name === 'addPetUpdateAccessory' && world[name] === undefined) return createNativeSceneMembership(world).addToCurrent(...args);
    if (name === 'updateNativeAreaVideo' && world[name] === undefined) return createNativeAreaWeather(world).update(...args);
    if (name === 'updateNativeAreaAnimation' && world[name] === undefined) return createNativeAreaAnimation(world).update(...args);
    if (typeof world[name] !== 'function') fail(name);
    const result = world[name](...args);
    if (result?.then) fail(`synchronous ${name}`);
    return result;
  };
  const raw = owner => {
    const heap = nativeRuntimeMemoryFor(owner);
    if (!heap) fail('shared heap receiver');
    const bytes = heap.bytes(owner);
    return new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  };
  const pointer = (owner, offset) => nativeRuntimeMemoryFor(owner).readPointer(owner, offset);
  const nil = value => value === null || value === 0;
  const shell = () => call('getScriptCallbackGlobals');
  const special = () => {
    if (world.global66a240 === undefined) fail('global66a240');
    return world.global66a240; //4b3c80 reloads the actual global each call.
  };
  const invoke = (actor, slot, ...args) => {
    const table=actor.execution.field0;
    if(world.invokeNativeAreaUpdateVirtual===undefined&&table===NATIVE_BANNER_SPRITE_TABLES.root&&slot===0x4c)return createNativeAlpoDrawPoint(actor,world).dirty(...args);
    return call('invokeNativeAreaUpdateVirtual',actor,table,slot,...args);
  };
  function* runUpdateTask(area) {
    const option = new Int32Array(1);
    yield* resolveNativeTaskResultTask(updateScenePhase(area, 8));
    const data = raw(area);
    if (data.getUint8(0x694)) {
      const media = pointer(area, 0x690);
      if (!nil(media)) call('updateNativeAreaAnimation', media); //4acf50
    }
    const video = pointer(area, 0x9b8);
    if (!nil(video) && (data.getUint8(0x9bc) || data.getUint8(0x9bd)))
      call('updateNativeAreaVideo', video); //4f1b80
    const linked = pointer(area, 0x9d4);
    if (!nil(linked) && data.getUint8(0x9d8)) {
      const target = pointer(linked, 4);
      if (!nil(target) && raw(linked).getUint8(0x14)) invoke(target, 0x324);
    }
    const bytes = nativeRuntimeMemoryFor(area).bytes(area, 0x32a, 256);
    let name = '';
    for (const byte of bytes) {
      if (!byte) break;
      if (byte > 127) fail('ANSI Area name comparison');
      name += String.fromCharCode(byte);
    }
    const notice = [
      ['Wild West', 'WildWest Help', 0x20b3], ['Fantasy Castle', 'FantCast Help', 0x20b2],
      ['Arabia', 'Arabia Help', 0x20b5], ['Haunted Mansion', 'HauntedMan Help', 0x20b4],
      ['AsianTemple', 'AsianTem Help', 0x20b6],
    ].find(row => row[0].toLowerCase() === name.toLowerCase());
    if (notice) {
      call('readNativeAreaHelpOption', world.global6658d0, notice[1], option, 4, 3, 0);
      if (option[0] !== 1) {
        option[0] = 1;
        call('writeNativeAreaHelpOption', world.global6658d0, notice[1], option, 4, 3);
        raw(shell()).setInt32(0x758, notice[2], true);
        if (world.global6587d0 === undefined) fail('global6587d0');
        if (world.global6587d0) {
          const scratch = call('getNativeAreaNoticeScratch', 12);
          if (!(scratch instanceof Uint8Array) || scratch.length !== 12) fail('12-byte notice scratch');
          const view = new DataView(scratch.buffer, scratch.byteOffset, 12);
          view.setInt32(0, 0x10, true); view.setInt32(8, 0, true);
          call('queueNativeAreaNotice', world.global6587e0, scratch); //406280
        } else call('postMessageA', shell().field540, 0x867, 0, notice[2]);
      }
    }
    updateNativeAreaMediaState(area);
    if (data.getInt32(0x9c4, true) || data.getInt32(0x9c0, true)) {
      if (world.applyNativeAreaMediaTransition === undefined) updateNativeAreaMediaTransition(area, world);
      else call('applyNativeAreaMediaTransition', area); //4ad7c0
    }
    if (!nil(special())) {
      const attached = () => castNativeStartupArea(special().execution.field3b64, world);
      if (attached() !== world.global66a820 && raw(shell()).getUint8(0x3f1)) {
        call('addPetUpdateAccessory', world.global66a810, special(), -1);
        invoke(special(), 0x4c, 1);
      }
      if (attached() === world.global66a820 && !raw(shell()).getUint8(0x3f1)) {
        const actor = special();
        const crib = call('findNativeArea', world.global66a810, 'Crib', -1); //4ced30
        call('moveNativeActorToArea', world.global66a810, actor, crib); //4cdf00
      }
    }
    if (data.getUint8(0x68c) !== raw(shell()).getUint8(0x3ef)) {
      data.setUint8(0x68c, raw(shell()).getUint8(0x3ef));
      for (let index = 0; index < data.getInt32(0x684, true); index++) {
        const allocation = pointer(area, 0x680);
        const actor = nativeRuntimeMemoryFor(allocation).pointerWords(allocation)[index];
        invoke(actor, 0x2dc, data.getUint8(0x68c));
      }
    }
  }
  return { runUpdate: area=>runNativeSynchronousTask(runUpdateTask(area)), runUpdateTask };
}
