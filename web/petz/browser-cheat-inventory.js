import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage} from './native-actor-storage.js';
import {nativeLoadInfoRows} from './native-breed-load-info.js';
import {isNativeCaseTable} from './native-case-construction.js';
import {createNativeCaseHostAdd} from './native-case-host-add.js';
import {nativeOberonSceneReferences} from './native-oberon-construction.js';
import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from './native-toy-resource-inventory.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from './native-family-room-toy-resource-inventory.js';
import {NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY} from './native-enchanted-box-resource-inventory.js';
import {BrowserCheatRefusal,browserCheatSaid} from './browser-cheat-options.js';

// Port-only cheats use the current native catalogs. Thumbnail-only modules,
// unpublished candidate resources and secondary actors are not unlockable toys.
const supportedPaths=new Set([...NATIVE_TOY_RESOURCE_INVENTORY,...NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY,...NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY]
 .filter(row=>row.container.startsWith('Toyz/')).map(row=>('\\Resource\\'+row.container.replaceAll('/','\\')).toLowerCase()));
const text=bytes=>{const end=bytes.indexOf(0);if(end<0)throw Error('Cheat inventory requires terminated native names.');return String.fromCharCode(...bytes.subarray(0,end));};
const key=bytes=>text(bytes).replaceAll('/','\\').toLowerCase();
const nil=value=>value===null||value===0||value===undefined;
export function createBrowserCheatInventory(world){
 function caseActor(){const value=world.global66ab54,heap=nativeRuntimeMemoryFor(value);if(nil(value)||!heap)return null;const actor=createNativeActorStorage(heap,heap.owner(value),'alpo');return isNativeCaseTable(actor.execution.field0)?actor:null;}
 function toys(){const result=[],seen=new Set();if(nil(world.global66a348))return result;const rows=nativeLoadInfoRows(world.global66a348);
  for(let i=0;i<(world.global66a34c|0);i++){const row=rows[i],path=key(row.field202),id=(row.field0<<16)>>16;
   // Case4e49f0 eligibility, restricted to implemented primary ToySprite exports.
   // The Case refuses the Hermit Crab (no away strip; petz/world/bugs/original/case-takes-a-hermit-crab-and-crashes.md), so it is never unlocked.
   if(!(row.field314&2)||id>=15000||row.field308!==0||!supportedPaths.has(path)||path==='\\resource\\toyz\\hermit crab.toy'||seen.has(path))continue;
   seen.add(path);result.push(row);
  }return result;
 }
 function known(actor){const result=new Set(),s=actor.execution;if(!nil(s.field3dc8))for(let i=0;i<s.field3dcc;i++)result.add(key(nativeLoadInfoRows(s.field3dc8)[i].field202));return result;}
 function rooms(){const manager=world.global66a810;if(nil(manager)||nil(world.global66a578))return{available:0,total:0};const scenes=nil(manager.field34)?[]:nativeOberonSceneReferences(manager.field34),rows=nativeLoadInfoRows(world.global66a578),names=new Set();
  for(let i=0;i<(world.global66a57c|0);i++){const row=rows[i];if(!(row.field314&0x40)||(row.field314&0x20))continue;const name=text(row.field102);if(name==='Nursery')continue;
   for(let j=0;j<(manager.field38|0);j++){const area=scenes[j].fieldc;if(nil(area)||!isNativeSceneAreaTable(area.field0)||(area.field53c&4))continue;if(text(area.field32a)===name){names.add(name);break;}}
  }
  // GoTo has no progression lock for these loaded travel Areas. Do not clear
  // hidden flags, reveal internal Areas, or invent a room that is not installed.
  return{available:names.size,total:names.size};
 }
 // What the Case's cheats say is a sentence of the catalog (browser-cheat-options.js): a reason, a result or a refusal.
 function snapshot(){const actor=caseActor(),ready=actor!==null&&!nil(world.global6658d0)&&Number.isInteger(world.global66a34c),list=ready?toys():[],existing=actor?known(actor):new Set();return{ready,...(!ready?browserCheatSaid('reason','cheats.refusal.caseNotReady'):{}),toys:{available:list.filter(row=>existing.has(key(row.field202))).length,total:list.length},rooms:rooms()};}
 function apply(request){const action=request?.action;if(action!=='unlock-toys'&&action!=='unlock-rooms')throw Error('Unknown inventory cheat action.');const before=snapshot();if(!before.ready)throw new BrowserCheatRefusal('cheats.refusal.caseNotReady');
  if(action==='unlock-rooms')return{...before,...browserCheatSaid('message','cheats.result.roomsAvailable')};
  const actor=caseActor(),existing=known(actor),api=createNativeCaseHostAdd(world);let added=0;
  for(const row of toys()){const path=key(row.field202);if(existing.has(path))continue;api.addLoadInfo(actor,row);existing.add(path);added++;}
  return{...snapshot(),...(added?browserCheatSaid('message','cheats.result.toysAdded',{count:added}):browserCheatSaid('message','cheats.result.toysUnlocked'))};
 }
 return Object.freeze({snapshot,apply});
}
