import {reconcileNativeRoomHost} from './native-room-host-reconciliation.js';
import {isNativePrairieDogTable} from './native-mini-game-prairie-dog-storage.js';
import {createNativePrairieDogInitialization} from './native-mini-game-prairie-dog-initialization.js';
import {createNativeScarabCrunch,isNativeScarabCrunchTable} from './native-mini-game-scarab-crunch.js';
import {createNativeMrBonez,isNativeMrBonezTable} from './native-mini-game-mr-bonez.js';
import {createNativeMrKnight,isNativeMrKnightTable} from './native-mini-game-mr-knight.js';
import {createNativeObstacleCourse,isNativeObstacleCourseTable} from './native-mini-game-obstacle-course.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeAreaLookup} from './native-area-lookup.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {NATIVE_BANNER_SPRITE_TABLES} from './native-banner-sprite-construction.js';
import {createNativeFamilyRoomLair,isNativeLairTable} from './native-family-room-lair.js';
import {createNativeAreaWeather} from './native-area-weather.js';
import {createNativeAreaAnimation} from './native-area-animation.js';
import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';
import { updateNativeAreaMediaState } from './native-area-media-state.js';
import { updateNativeAreaMediaTransition } from './native-area-media-transition.js';
import { castNativeStartupArea } from './native-pet-startup-world-references.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {createNativeApplicationNotice} from './native-application-notice.js';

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
    if(world.invokeNativeAreaUpdateVirtual===undefined&&isNativePrairieDogTable(table)&&slot===0x324)return createNativePrairieDogInitialization(world).invoke(actor,table,slot,...args);
    if(world.invokeNativeAreaUpdateVirtual===undefined&&isNativeScarabCrunchTable(table)&&slot===0x324)return createNativeScarabCrunch(world).invoke(actor,table,slot,...args);
    if(world.invokeNativeAreaUpdateVirtual===undefined&&isNativeMrBonezTable(table)&&slot===0x324)return createNativeMrBonez(world).invoke(actor,table,slot,...args);
    if(world.invokeNativeAreaUpdateVirtual===undefined&&isNativeMrKnightTable(table)&&slot===0x324)return createNativeMrKnight(world).invoke(actor,table,slot,...args);
    if(world.invokeNativeAreaUpdateVirtual===undefined&&isNativeObstacleCourseTable(table)&&slot===0x324)return createNativeObstacleCourse(world).invoke(actor,table,slot,...args);
    if(world.invokeNativeAreaUpdateVirtual===undefined&&table===NATIVE_BANNER_SPRITE_TABLES.root&&slot===0x4c)return createNativeAlpoDrawPoint(actor,world).dirty(...args);
    if(world.invokeNativeAreaUpdateVirtual===undefined&&isNativeLairTable(table)&&slot===0x2dc)return createNativeFamilyRoomLair(world).invoke(actor,table,slot,...args); //Sprite_Lair::FixFrame 49cf70
    return call('invokeNativeAreaUpdateVirtual',actor,table,slot,...args);
  };
  function* runUpdateTask(area) {
    const option = new Int32Array(1);
    yield* resolveNativeTaskResultTask(updateScenePhase(area, 8));
    reconcileNativeRoomHost(world,area);
    const data = raw(area);
    if (data.getUint8(0x694)) {
      const media = pointer(area, 0x690);
      if (!nil(media)) call('updateNativeAreaAnimation', media, area); //4acf50
    }
    const video = pointer(area, 0x9b8);
    if (!nil(video) && (data.getUint8(0x9bc) || data.getUint8(0x9bd)))
      call('updateNativeAreaVideo', video, area); //4f1b80
    world.updateRestoredWideRoomLighting?.(area);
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
    if (notice && !(['Arabia','Wild West'].includes(notice[0]) && world.restoredRoomSet?.[notice[0]])) {
      call('readNativeAreaHelpOption', world.global6658d0, notice[1], option, 4, 3, 0);
      if (option[0] !== 1) {
        option[0] = 1;
        if (world.writeNativeAreaHelpOption === undefined) createNativeOptionWriting(world).write(world.global6658d0, notice[1], new Uint8Array(option.buffer), 4, 3); //CDataFile::SetInstData 477ab0
        else call('writeNativeAreaHelpOption', world.global6658d0, notice[1], option, 4, 3);
        raw(shell()).setInt32(0x758, notice[2], true);
        if (world.global6587d0 === undefined) fail('global6587d0');
        if (world.global6587d0) {
          const heap = world.getNativeAreaNoticeScratch === undefined ? nativeRuntimeMemoryFor(area) : null;
          // 406280 copies a 20-byte ShellRequest; the request's first 12 bytes are set here.
          const scratch = heap ? heap.registerStackStorage(new Uint8Array(20)) : call('getNativeAreaNoticeScratch', 12);
          if (!(scratch instanceof Uint8Array) || scratch.length !== (heap ? 20 : 12)) fail('notice scratch');
          const view = new DataView(scratch.buffer, scratch.byteOffset, 12);
          view.setInt32(0, 0x10, true); view.setInt32(8, 0, true);
          try { if (world.queueNativeAreaNotice === undefined) createNativeApplicationNotice(world).queue(world.global6587e0, scratch); else call('queueNativeAreaNotice', world.global6587e0, scratch); } //406280
          finally { if (heap) heap.releaseStackStorage(scratch); }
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
        const crib = world.findNativeArea4ced30 === undefined ? createNativeAreaLookup(world).find(world.global66a810, 'Crib') : call('findNativeArea4ced30', world.global66a810, 'Crib'); //Oberon::GetArea 4ced30(&s_Crib 646f44)
        if (world.moveNativeActorToArea === undefined) createNativeSceneMembership(world).moveToArea(world.global66a810, actor, crib, -1); else call('moveNativeActorToArea', world.global66a810, actor, crib, -1); //Oberon::MoveAlpoToHost 4cdf00
      }
    }
    updateLairPhase(area);
  }
  function updateLairPhase(area) {
    const data = raw(area);
    const covered=world.nativeSceneOptions?Number(world.nativeSceneOptions.mouseHolesClosed(area)):raw(shell()).getUint8(0x3ef);
    if (data.getUint8(0x68c) !== covered) {
      data.setUint8(0x68c, covered);
      for (let index = 0; index < data.getInt32(0x684, true); index++) {
        const allocation = pointer(area, 0x680);
        const actor = nativeRuntimeMemoryFor(allocation).pointerWords(allocation)[index];
        invoke(actor, 0x2dc, data.getUint8(0x68c));
      }
    }
  }
  return { runUpdate: area=>runNativeSynchronousTask(runUpdateTask(area)), runUpdateTask, updateLairPhase };
}
