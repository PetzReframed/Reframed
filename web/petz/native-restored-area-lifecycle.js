import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeWorldSceneOrder} from './native-world-scene-order.js';
import {createNativeAreaActivation} from './native-area-activation.js';
import {createNativeAreaUpdate} from './native-area-update.js';
import {createNativeAreaLookup} from './native-area-lookup.js';
import {createNativeOberonInitialization} from './native-oberon-initialization.js';
import {createNativeDownloadAreaInitialization} from './native-download-area-initialization.js';
import {createNativeDownloadAreaSound} from './native-download-area-sound.js';
import {createNativeFamilyRoomLifecycle} from './native-family-room-lifecycle.js';
import {createNativeHostSavedObjects} from './native-host-saved-objects.js';
import {createNativeHostObjectSaving} from './native-host-object-saving.js';
import {createNativeHostToyInitialization} from './native-host-toy-initialization.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {createNativeAreaRestoredPets} from './native-area-restored-pets.js';
import {resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativeRestoredClosets} from './native-restored-closets.js';

const sounds = Object.freeze({
  ArabiaTrn:[0xf0,12], 'Gypsy CircusTrn':[0xf0,12], 'Snow SceneTrn':[0xf2,18],
  'South Seas IslandTrn':[0xf0,10], 'Wild WestTrn':[0xf0,25],
});
export const isRestoredTravelScene = name => Object.hasOwn(sounds,name);
export const isRestoredCloset = name => name === 'Toy Closet' || name === 'Clothes Closet';

export function createNativeRestoredAreaLifecycle(world) {
  function move(actor,area) {
    if (world.moveNativeActorToArea) return world.moveNativeActorToArea(world.global66a810,actor,area,-1);
    return createNativeSceneMembership(world).moveToArea(world.global66a810,actor,area,-1);
  }
  // TransitionArea::RealGoToArea 4b1660. The Case and the pets stay where the last room left them.
  function enterTravel(area) {
    const shell = world.getShlGlobals(), dialog = world.getNativeApplicationGlobals();
    shell.field274 = 2;
    area.fieldc70 = 0;
    area.fieldc7c = area.flagc6c ? area.fieldc74 : area.fieldc78;
    area.flagc6c = 0;
    world.global66a138 = 1;
    dialog.flag30 = 1;
    if (dialog.field24 && world.isWindow(dialog.field24) && dialog.flag28) world.showWindow(dialog.field24,0);
    const activation = createNativeAreaActivation(world);
    activation.loadBitmaps(area);
    move(world.global66a338,area);
    activation.placeWindow(area,Number(Boolean(shell.flag2c)));
    if (world.getShlGlobals().flag2c) activation.showWindow();
    if (world.finalizeNativeAreaScene4ce3a0) world.finalizeNativeAreaScene4ce3a0(world.global66a810);
    else activation.finalize(world.global66a810);
    if (world.updateWorldSceneCollisions) world.updateWorldSceneCollisions(area,1);
    else createNativeWorldSceneOrder(world).sort(area,1);
    world.global66a138 = 0;
  }
  function exitTravel(area) {
    area.flagc80 = 0;
    const hart = world.global66ac48;
    if (hart) {
      const crib = world.findNativeArea4ced30 ? world.findNativeArea4ced30(world.global66a810,'Crib') :
        createNativeAreaLookup(world).find(world.global66a810,'Crib');
      move(hart,crib);
    }
  }
  function playTravelSound(area,name) {
    const [first,count] = sounds[name], id = first + ((world.nextRandom() >> 2) % count);
    const heap = nativeRuntimeMemoryFor(area), frame = heap.registerStackStorage(new Uint8Array(20));
    try {
      const out = createNativeHeapRecordViews(heap,frame).record(0,20);
      createNativeDownloadAreaSound(world).invoke(area,area.field0,0x130,out,id,0,100,0,0);
    } finally { heap.releaseStackStorage(frame); }
    area.flagc80 = 1;
  }
  function* runUpdateTask(area,name,updateScenePhase) {
    const base = createNativeAreaUpdate(world,updateScenePhase);
    if (isRestoredCloset(name)) return yield* base.runUpdateTask(area);
    // 4b1570 runs Host::RunUpdate, then requests the destination on the first tick past the limit.
    yield* resolveNativeTaskResultTask(updateScenePhase(area,8));
    area.fieldc70 = (area.fieldc70 + 1) | 0;
    if (area.fieldc70 > area.fieldc7c) {
      const bytes = world.global66a820.field32a, end = bytes.indexOf(0);
      const scene = String.fromCharCode(...bytes.subarray(0,end));
      if (!scene.endsWith('Trn')) throw Error('Transition Area needs a destination name ending in Trn.');
      const name = scene.slice(0,-3);
      const destination = name === 'Gypsy Circus' ? 'Circus' : name === 'South Seas Island' ? 'South Seas' : name;
      if (world.requestNativeOberonArea4ceb10) world.requestNativeOberonArea4ceb10(world.global66a810,destination);
      else createNativeOberonInitialization(world).request(world.global66a810,destination);
    }
    base.updateLairPhase(area);
    if (!area.flagc80) playTravelSound(area,name);
  }
  function invoke(area,name,slot,...args) {
    const closet = isRestoredCloset(name);
    switch (slot) {
      case 0x30: return closet ? createNativeRestoredClosets(world).initialize(area,name) :
        createNativeDownloadAreaInitialization(world).initialize(area,true);
      case 0xf4: if (closet) return createNativeRestoredClosets(world).configureRegions(area,name); return;
      case 0x54: return closet ? createNativeRestoredClosets(world).shellMode(name) : 2;
      case 0x70: case 0x78: return closet ? createNativeFamilyRoomLifecycle(world).enter(area) : enterTravel(area);
      case 0x74: case 0x7c: return closet ? createNativeFamilyRoomLifecycle(world).exit(area) : exitTravel(area);
      case 0xc: if (closet) return createNativeHostSavedObjects(world).load(area); return;
      case 0x10: if (closet) return createNativeHostObjectSaving(world).save(area,...args); return;
      case 0x1c: case 0x8c: case 0x90: return;
      case 0xcc: case 0x3c: case 0x40: return 1;
      case 0xdc: return Number(closet);
      case 0xe4: case 0xe8: return 0;
      case 0x20: return createNativeHostToyInitialization(world).initialize(area,...args);
      case 0x84: return createNativeAreaRestoredPets(world).restore(area);
      case 0xbc: return createNativePetRestoredAdmission(world).floor(area,area.field0,...args);
      case 0x12c: case 0x130: return createNativeDownloadAreaSound(world).invoke(area,area.field0,slot,...args);
      default: throw Error('Unsupported restored Area virtual +' + slot.toString(16));
    }
  }
  return {invoke,runUpdateTask};
}
