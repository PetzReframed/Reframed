import {nativeSceneOfAreaTable} from './native-scene-area-tables.js';
import {createNativeKitchenInitialization} from './native-kitchen-initialization.js';
import {createNativeKitchenLifecycle} from './native-kitchen-lifecycle.js';
import {createNativeArabiaInitialization} from './native-arabia-initialization.js';
import {createNativeArabiaLifecycle} from './native-arabia-lifecycle.js';
import {createNativeBackYardInitialization} from './native-back-yard-initialization.js';
import {createNativeBackYardLifecycle} from './native-back-yard-lifecycle.js';
// Slots each scene module's Area table overrides; every other slot of these
// tables imports the DownloadArea/Area/Host body, so callers keep their
// inherited routing for them. Kitchen.env 5d48: +8 RunUpdate 10002490,
// +1c RealFillOnce 10002b00, +30 RealInitArea 10002660, +8c InitTempAlpo
// 10002dd0, +90 KillTempAlpo 10003190, +e4 10002430 (true), +f4 SetAdjRegion 10002d20.
// Arabia.env 45b8: +0 RunClicks 100016f0, +8 RunUpdate 10001680, +1c 10001ce0,
// +30 10001870, +78 RealGoToArea 100012e0, +7c RealExitArea 10001a60, +8c
// 10001aa0, +90 10001c30, +cc 10001210 (false), +e8 10001220 (true), +f0
// GetWorldBoundary 10001850, +f4 100017d0, +f8 SetHostCharacterInfo 100020f0,
// +138 MakeHostCharacter 10001cf0, +13c KillHostCharacter 10002180.
// Back Yard.env 6a20: +8 RunUpdate 10001b00, +1c 10002f90, +30 100029e0, +7c
// RealExitArea 10002710, +8c 100030f0, +90 100034a0, +cc 10001a50 (false), +e8
// 10001a60 (true), +f0 100029c0, +f4 10002730, +f8 10003af0, +11c
// PatchDownloadedScripts 100037a0, +138 10003970, +13c 10003a60.
const OVERRIDES=Object.freeze({kitchen:new Set([0x8,0x1c,0x30,0x8c,0x90,0xe4,0xf4]),arabia:new Set([0x0,0x8,0x1c,0x30,0x78,0x7c,0x8c,0x90,0xcc,0xe8,0xf0,0xf4,0xf8,0x138,0x13c]),backYard:new Set([0x8,0x1c,0x30,0x7c,0x8c,0x90,0xcc,0xe8,0xf0,0xf4,0xf8,0x11c,0x138,0x13c])});
export const nativeSceneAreaOverrides=(table,slot)=>Boolean(OVERRIDES[nativeSceneOfAreaTable(table)]?.has(slot));
export function createNativeSceneAreaVirtuals(world){
 function invoke(area,table,slot,...args){const scene=nativeSceneOfAreaTable(table);
  if(scene==='kitchen'){if(slot===0x30||slot===0xf4)return createNativeKitchenInitialization(world).invoke(area,table,slot,...args);return createNativeKitchenLifecycle(world).invoke(area,table,slot,...args);}
  if(scene==='arabia'){if(slot===0x30||slot===0xf4)return createNativeArabiaInitialization(world).invoke(area,table,slot,...args);return createNativeArabiaLifecycle(world).invoke(area,table,slot,...args);}
  if(scene==='backYard'){if(slot===0x30||slot===0xf4)return createNativeBackYardInitialization(world).invoke(area,table,slot,...args);return createNativeBackYardLifecycle(world).invoke(area,table,slot,...args);}
  throw Error(`Native scene Area virtual +${slot.toString(16)} requires a registered scene table.`);}
 // +e4/+e8: Kitchen 10002430 answers true for +e4; +e8 imports 4b2670 (false).
 // Arabia inherits +e4 (false) and answers true for +e8 (10001220).
 function flags(table,slot){const scene=nativeSceneOfAreaTable(table);if(scene==='kitchen')return Number(slot===0xe4);if(scene==='arabia'||scene==='backYard')return Number(slot===0xe8);throw Error('Native scene Area flags require a registered scene table.');}
 function* runUpdateTask(area,updateScenePhase){const scene=nativeSceneOfAreaTable(area.field0);if(scene==='kitchen')return yield* createNativeKitchenLifecycle(world).runUpdateTask(area,updateScenePhase);if(scene==='arabia')return yield* createNativeArabiaLifecycle(world).runUpdateTask(area,updateScenePhase);if(scene==='backYard')return yield* createNativeBackYardLifecycle(world).runUpdateTask(area,updateScenePhase);throw Error('Native scene Area update requires a registered scene table.');}
 // Host phase +0 (RunClicks): only Arabia overrides it; others keep Host::RunClicks 4c0b50.
 function* runClicksTask(area,updateScenePhase){const scene=nativeSceneOfAreaTable(area.field0);if(scene==='arabia')return yield* createNativeArabiaLifecycle(world).clicksTask(area,updateScenePhase);return yield* updateScenePhase(area,0);}
 return{invoke,flags,runUpdateTask,runClicksTask,overrides:nativeSceneAreaOverrides};
}
