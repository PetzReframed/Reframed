import {createNativeMouseActivity} from './native-mouse-activity.js';
import {createNativeApplicationSettingsSave} from './native-application-settings-save.js';
import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
import {isNativeKitchenAreaTable} from './native-kitchen-construction.js';
import {isNativeSouthSeasAreaTable} from './native-south-seas-construction.js';

// Port addition: the rows the Scene menu (shared/browser-application-menu-platform.js BROWSER_SCENE_ROWS) has in the
// room the game is in. A row is there only where its setting has an effect:
// - mouse-holes, "Mouse Holes Closed": the original's option (Shell +3ef, stored as "Cover Mouse Hole", General
//   Options box 0x3fb in the original), in a room whose Area answers +e8 with true (mice live there). A dogs-only
//   installation (Shell +278 is 1) has no row: no mouse comes there, and the original disables the box.
// - ants, "Disable Ants" (gameplay.disableAnts): a room the ants visit (native-backyard-ants.js).
// - cockroaches, "Disable Cockroaches" (gameplay.disableCockroaches): a room whose Area answers +e4 with true.
// - leaking-faucet, "Disable Leaking Faucet": either Kitchen. The stored leakingFaucet flag stays positive.
// - mosquito, "Disable Mosquito" (gameplay.disableMosquito): the South Seas of either room set, the room whose themed
//   toy can be the Mosquito (native-south-seas-lifecycle.js).
// - ship, "Disable Ship" (gameplay.disableShip): the South Seas of either room set, the room the pirate ship sails
//   into (native-south-seas-props.js).
// refresh(area) takes the current scene once in every world update (native-world-update.js). Only it reads the Area, so
// the menu never asks an Area that a change of rooms has already destroyed. A subscriber hears when the rows change.
export function createNativeSceneOptions(world,{gameplay}){
 const activity=createNativeMouseActivity(world),listeners=new Set();
 const shell=()=>world.getShlGlobals(),covered=()=>world.getNativeRuntimeMemory().bytes(shell(),0x3ef,1);
 // The base Area answers both with false (4b2670). Only these classes have answers of their own.
 const answers=(area,slot)=>{const table=(area.execution??area).field0;return(isNativeSceneAreaTable(table)||isNativeFamilyRoomAreaTable(table)||isNativeEditorAreaTable(table))&&(Number(activity.invoke(area,table,slot))&255)!==0;};
 const switched=setting=>({checked:()=>setting.enabled===true,toggle(){setting.set(!setting.enabled);}});
 const settings={
  'mouse-holes':{here:area=>shell().field278!==1&&answers(area,0xe8),checked:()=>covered()[0]!==0,toggle(){const cell=covered();cell[0]=cell[0]?0:1;createNativeApplicationSettingsSave(world).saveShellOption(shell(),0x3ef);}},
  ants:{here:area=>world.nativeBackyardAnts?.visits(area)===true,...switched(gameplay.disableAnts)},
  cockroaches:{here:area=>answers(area,0xe4),...switched(gameplay.disableCockroaches)},
  'leaking-faucet':{here:area=>isNativeKitchenAreaTable((area.execution??area).field0),...switched(gameplay.leakingFaucet),checked:()=>gameplay.leakingFaucet.enabled===false},
  mosquito:{here:area=>isNativeSouthSeasAreaTable((area.execution??area).field0),...switched(gameplay.disableMosquito)},
  ship:{here:area=>isNativeSouthSeasAreaTable((area.execution??area).field0),...switched(gameplay.disableShip)},
 };
 let kinds=[];
 const rows=()=>kinds.map(kind=>({kind,checked:settings[kind].checked(),toggle:settings[kind].toggle}));
 function refresh(area){
  const now=Object.keys(settings).filter(kind=>settings[kind].here(area));
  if(now.join()===kinds.join())return;
  kinds=now;for(const listener of [...listeners])listener();
 }
 return{rows,refresh,subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);}};
}
