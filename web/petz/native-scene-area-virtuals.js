import {createNativeRestoredAreaLifecycle,isRestoredTravelScene,isRestoredCloset} from './native-restored-area-lifecycle.js';
import {createNativeWildWestAreaLifecycle} from './native-wild-west-area-lifecycle.js';
import {createNativeAreaWorldBoundary} from './native-area-world-boundary.js';
import {createNativeSnowSceneInitialization} from './native-snow-scene-initialization.js';
import {createNativeCircusAreaInitialization} from './native-circus-area-initialization.js';
import {createNativeCircusAreaLifecycle} from './native-circus-area-lifecycle.js';
import {createNativeSnowSceneLifecycle} from './native-snow-scene-lifecycle.js';
import {nativeSceneOfAreaTable} from './native-scene-area-tables.js';
import {createNativeKitchenInitialization} from './native-kitchen-initialization.js';
import {createNativeKitchenLifecycle} from './native-kitchen-lifecycle.js';
import {createNativeArabiaInitialization} from './native-arabia-initialization.js';
import {createNativeArabiaLifecycle} from './native-arabia-lifecycle.js';
import {createNativeBackYardInitialization} from './native-back-yard-initialization.js';
import {createNativeBackYardLifecycle} from './native-back-yard-lifecycle.js';
import {createNativeAsianTempleInitialization} from './native-asian-temple-initialization.js';
import {createNativeAsianTempleLifecycle} from './native-asian-temple-lifecycle.js';
import {createNativeFantasyCastleInitialization} from './native-fantasy-castle-initialization.js';
import {createNativeFantasyCastleLifecycle} from './native-fantasy-castle-lifecycle.js';
import {createNativeBeachInitialization} from './native-beach-initialization.js';
import {createNativeBeachLifecycle} from './native-beach-lifecycle.js';
import {createNativeSouthSeasInitialization} from './native-south-seas-initialization.js';
import {createNativeSouthSeasLifecycle} from './native-south-seas-lifecycle.js';
import {createNativeSalonInitialization} from './native-salon-initialization.js';
import {createNativeSalonLifecycle} from './native-salon-lifecycle.js';
import {createNativeHauntedMansionInitialization} from './native-haunted-mansion-initialization.js';
import {createNativeHauntedMansionLifecycle} from './native-haunted-mansion-lifecycle.js';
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
// AsianTemple.env 4fcc: +0 RunClicks 10002120, +8 RunUpdate 10002190, +1c 10002960, +30
// 10002690, +78 RealGoToArea 10002560, +7c RealExitArea 100026e0, +8c 10002700, +90
// 10002900, +cc 10001ed0 (false), +e8 10001ee0 (true), +f0 10002540, +f4 10002490, +f8
// 10002a60, +138 10002a50 (empty), +13c 10002af0.
// Fantasy Castle.env 5328: +0 RunClicks 10002bf0, +8 RunUpdate 10002cd0, +1c 10002be0 (ret 8),
// +78 RealGoToArea 10002a50, +7c RealExitArea 100027b0, +8c 10002400, +90 100026f0, +cc 100022c0
// (true), +f4 10002a00, +f8 10002970 (+30 jumps to 4b0060; the table ends at +134).
// Beach.env 6d3c: +8 RunUpdate 10002810, +1c 10002d60, +78 RealGoToArea 10002cd0, +8c 10002da0, +90
// 100035c0, +cc 10002780 (false), +f0 10002cb0, +f4 10002ba0 (the table ends at +134).
// South Seas.env 4994: +8 RunUpdate 100018d0, +1c 100021b0 (ret 8), +30 10001a90, +78 100021a0 (a jump to
// Area::RealGoToArea), +7c RealExitArea 10001ae0, +8c 10001b00, +90 100020d0, +cc 10001650 (false), +e8
// 10001660 (true), +f0 10001a70, +f4 100019c0, +f8 100025c0, +138 100021c0, +13c 10002650 (ends at +13c).
// Salon.env 90b4: +8 RunUpdate 10004e30, +1c 10004d40, +30 10004580, +78 RealGoToArea 10004ca0, +7c
// RealExitArea 100050e0, +8c 10004740, +90 10004b70, +cc 100043e0 (true), +f4 10004c40 (ends at +134).
// Haunted Mansion.env 7030: +0 RunClicks 10003440, +8 RunUpdate 10003be0, +1c 100039c0, +78 RealGoToArea
// 10003650, +7c RealExitArea 100034b0, +8c 10003310 (ret), +90 10003320 (ret), +cc 10003300 (true), +f4
// 10003520 (+30 imports 4b0060; the table ends at +134).
const OVERRIDES=Object.freeze({wildWest:new Set([0,8,0x1c,0x30,0x78,0x7c,0x8c,0x90,0xcc,0xe8,0xf0,0xf4,0xf8,0x138,0x13c]),circus:new Set([0x8,0x1c,0x30,0x7c,0x8c,0x90,0xcc,0xe8,0xf0,0xf4,0xf8,0x138,0x13c]),snowScene:new Set([0x8,0x1c,0x30,0x7c,0x8c,0x90,0xcc,0xe8,0xf0,0xf4,0xf8,0x11c,0x138,0x13c]),hauntedMansion:new Set([0x0,0x8,0x1c,0x78,0x7c,0x8c,0x90,0xcc,0xf4]),salon:new Set([0x8,0x1c,0x30,0x78,0x7c,0x8c,0x90,0xcc,0xf4]),kitchen:new Set([0x8,0x1c,0x30,0x8c,0x90,0xe4,0xf4]),arabia:new Set([0x0,0x8,0x1c,0x30,0x78,0x7c,0x8c,0x90,0xcc,0xe8,0xf0,0xf4,0xf8,0x138,0x13c]),backYard:new Set([0x8,0x1c,0x30,0x7c,0x8c,0x90,0xcc,0xe8,0xf0,0xf4,0xf8,0x11c,0x138,0x13c]),asianTemple:new Set([0x0,0x8,0x1c,0x30,0x78,0x7c,0x8c,0x90,0xcc,0xe8,0xf0,0xf4,0xf8,0x138,0x13c]),fantasyCastle:new Set([0x0,0x8,0x1c,0x78,0x7c,0x8c,0x90,0xcc,0xf4,0xf8]),beach:new Set([0x8,0x1c,0x78,0x8c,0x90,0xcc,0xf0,0xf4]),southSeas:new Set([0x8,0x1c,0x30,0x78,0x7c,0x8c,0x90,0xcc,0xe8,0xf0,0xf4,0xf8,0x138,0x13c])});
const travelSlots = new Set([8,0xc,0x10,0x30,0x78,0x7c,0xdc]);
export function nativeSceneAreaOverrides(table,slot) {
 const scene = nativeSceneOfAreaTable(table);
 if (isRestoredTravelScene(scene)) return travelSlots.has(slot);
 if (isRestoredCloset(scene)) return slot===0x30 || slot===0xf4 || scene==='Toy Closet' && slot===0x54;
 return Boolean(OVERRIDES[scene]?.has(slot));
}
export function createNativeSceneAreaVirtuals(world){
 function invoke(area,table,slot,...args){const scene=nativeSceneOfAreaTable(table);
  if(slot===0xf0&&scene!==null)return createNativeAreaWorldBoundary(world).invoke(area,table,...args); //GetWorldBoundary: one owner for every Area
  if(isRestoredTravelScene(scene)||isRestoredCloset(scene))return createNativeRestoredAreaLifecycle(world).invoke(area,scene,slot,...args);
  if(scene==='wildWest')return createNativeWildWestAreaLifecycle(world).invoke(area,table,slot,...args);
  if(scene==='circus'){if(slot===0x30||slot===0xf4)return createNativeCircusAreaInitialization(world).invoke(area,table,slot,...args);return createNativeCircusAreaLifecycle(world).invoke(area,table,slot,...args);}
  if(scene==='snowScene'){if(slot===0x30||slot===0xf4)return createNativeSnowSceneInitialization(world).invoke(area,table,slot,...args);return createNativeSnowSceneLifecycle(world).invoke(area,table,slot,...args);}
  if(scene==='kitchen'){if(slot===0x30||slot===0xf4)return createNativeKitchenInitialization(world).invoke(area,table,slot,...args);return createNativeKitchenLifecycle(world).invoke(area,table,slot,...args);}
  if(scene==='arabia'){if(slot===0x30||slot===0xf4)return createNativeArabiaInitialization(world).invoke(area,table,slot,...args);return createNativeArabiaLifecycle(world).invoke(area,table,slot,...args);}
  if(scene==='backYard'){if(slot===0x30||slot===0xf4)return createNativeBackYardInitialization(world).invoke(area,table,slot,...args);return createNativeBackYardLifecycle(world).invoke(area,table,slot,...args);}
  if(scene==='asianTemple'){if(slot===0x30||slot===0xf4)return createNativeAsianTempleInitialization(world).invoke(area,table,slot,...args);return createNativeAsianTempleLifecycle(world).invoke(area,table,slot,...args);}
  if(scene==='fantasyCastle'){if(slot===0x30||slot===0xf4)return createNativeFantasyCastleInitialization(world).invoke(area,table,slot,...args);return createNativeFantasyCastleLifecycle(world).invoke(area,table,slot,...args);}
  if(scene==='salon'){if(slot===0x30||slot===0xf4)return createNativeSalonInitialization(world).invoke(area,table,slot,...args);return createNativeSalonLifecycle(world).invoke(area,table,slot,...args);}
  if(scene==='beach'){if(slot===0x30||slot===0xf4)return createNativeBeachInitialization(world).invoke(area,table,slot,...args);return createNativeBeachLifecycle(world).invoke(area,table,slot,...args);}
  if(scene==='southSeas'){if(slot===0x30||slot===0xf4)return createNativeSouthSeasInitialization(world).invoke(area,table,slot,...args);return createNativeSouthSeasLifecycle(world).invoke(area,table,slot,...args);}
  if(scene==='hauntedMansion'){if(slot===0x30||slot===0xf4)return createNativeHauntedMansionInitialization(world).invoke(area,table,slot,...args);return createNativeHauntedMansionLifecycle(world).invoke(area,table,slot,...args);}
  throw Error(`Native scene Area virtual +${slot.toString(16)} requires a registered scene table.`);}
 // +e4/+e8: Kitchen 10002430 answers true for +e4; +e8 imports 4b2670 (false).
 // Arabia inherits +e4 (false) and answers true for +e8 (10001220).
 function flags(table,slot){const scene=nativeSceneOfAreaTable(table);if(isRestoredTravelScene(scene)||isRestoredCloset(scene))return 0;if(scene==='kitchen')return Number(slot===0xe4);if(scene==='arabia'||scene==='backYard'||scene==='asianTemple'||scene==='southSeas')return Number(slot===0xe8);if(scene==='wildWest'||scene==='circus'||scene==='snowScene'||scene==='fantasyCastle'||scene==='beach'||scene==='salon'||scene==='hauntedMansion')return 0;throw Error('Native scene Area flags require a registered scene table.');}
 function* runUpdateTask(area,updateScenePhase){const scene=nativeSceneOfAreaTable(area.field0);
  if(isRestoredTravelScene(scene)||isRestoredCloset(scene))return yield* createNativeRestoredAreaLifecycle(world).runUpdateTask(area,scene,updateScenePhase);
  if(scene==='wildWest')return yield* createNativeWildWestAreaLifecycle(world).runUpdateTask(area,updateScenePhase);if(scene==='circus')return yield* createNativeCircusAreaLifecycle(world).runUpdateTask(area,updateScenePhase);if(scene==='snowScene')return yield* createNativeSnowSceneLifecycle(world).runUpdateTask(area,updateScenePhase);if(scene==='hauntedMansion')return yield* createNativeHauntedMansionLifecycle(world).runUpdateTask(area,updateScenePhase);if(scene==='southSeas')return yield* createNativeSouthSeasLifecycle(world).runUpdateTask(area,updateScenePhase);if(scene==='salon')return yield* createNativeSalonLifecycle(world).runUpdateTask(area,updateScenePhase);if(scene==='kitchen')return yield* createNativeKitchenLifecycle(world).runUpdateTask(area,updateScenePhase);if(scene==='arabia')return yield* createNativeArabiaLifecycle(world).runUpdateTask(area,updateScenePhase);if(scene==='backYard')return yield* createNativeBackYardLifecycle(world).runUpdateTask(area,updateScenePhase);if(scene==='asianTemple')return yield* createNativeAsianTempleLifecycle(world).runUpdateTask(area,updateScenePhase);if(scene==='fantasyCastle')return yield* createNativeFantasyCastleLifecycle(world).runUpdateTask(area,updateScenePhase);if(scene==='beach')return yield* createNativeBeachLifecycle(world).runUpdateTask(area,updateScenePhase);throw Error('Native scene Area update requires a registered scene table.');}
 // Host phase +0 (RunClicks): Arabia, AsianTemple and the Fantasy Castle override it; others keep Host::RunClicks 4c0b50.
 function* runClicksTask(area,updateScenePhase){const scene=nativeSceneOfAreaTable(area.field0);if(scene==='wildWest')return yield* createNativeWildWestAreaLifecycle(world).clicksTask(area,updateScenePhase);if(scene==='hauntedMansion')return yield* createNativeHauntedMansionLifecycle(world).clicksTask(area,updateScenePhase);if(scene==='arabia')return yield* createNativeArabiaLifecycle(world).clicksTask(area,updateScenePhase);if(scene==='asianTemple')return yield* createNativeAsianTempleLifecycle(world).clicksTask(area,updateScenePhase);if(scene==='fantasyCastle')return yield* createNativeFantasyCastleLifecycle(world).clicksTask(area,updateScenePhase);return yield* updateScenePhase(area,0);}
 return{invoke,flags,runUpdateTask,runClicksTask,overrides:nativeSceneAreaOverrides};
}
