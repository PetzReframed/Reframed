import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage} from './native-actor-storage.js';
import {nativeLoadInfoRows} from './native-breed-load-info.js';
import {NATIVE_CASE_DEFAULT_TOYS} from './native-case-options.js';
import {isNativeCaseTable} from './native-case-construction.js';
import {createNativeOptionStorage} from './native-option-storage.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {nativeAnsiDisplay} from './native-ansi-text.js';
import {createNativeCaseHostAdd} from './native-case-host-add.js';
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
// Keep the existing lock bits for IDs below 15000. High toy IDs are signed
// WORDs in LoadInfo. Split their bits at the 2048-byte native option limit.
const LOCKS=[['Case Toy Locks',0,15000],['Case Toy Locks 32768',-32768,16384],['Case Toy Locks 49152',-16384,16384]];
const KEEP_DEFAULTS='Keep Default Toyz Unlocked';
const byName=new Intl.Collator('en',{sensitivity:'base',numeric:true});
const toyName=row=>nativeAnsiDisplay(text(row.field102)||text(row.field202).split('\\').pop().replace(/\.toy$/i,''));
export function createBrowserCheatInventory(world){
 let owner,locked,starters,keepDefaults;
 function unlockStarters(){
  for(const row of toys())if(starters.has(key(row.field202)))locked.delete(row.field0);
 }
 function locks(){
  if(nil(world.global6658d0))return null;
  if(owner!==world.global6658d0){
   const storage=createNativeOptionStorage(world),keep=Uint8Array.of(1);
   locked=new Set();
   for(const [name,first,count] of LOCKS){
    const bytes=new Uint8Array(count/8);
    if(!storage.read(world.global6658d0,name,bytes,bytes.length,3,1))continue;
    for(let i=0;i<bytes.length;i++)if(bytes[i])for(let j=0;j<8;j++)if(bytes[i]&(1<<j))locked.add(first+i*8+j);
   }
   storage.read(world.global6658d0,KEEP_DEFAULTS,keep,1,3,1);
   keepDefaults=!!keep[0];
   starters=new Set((NATIVE_CASE_DEFAULT_TOYS[world.getShlGlobals().field278]??[]).map(path=>path.toLowerCase()));
   // An older save can have starter locks but no preference. Apply the default before the first Case draw.
   if(keepDefaults&&locked.size)unlockStarters();
   owner=world.global6658d0;
  }
  return locked;
 }
 world.nativeCaseToyLocks=locks;
 function saveLocks(){
  const storage=createNativeOptionWriting(world);
  for(const [name,first,count] of LOCKS){
   const bytes=new Uint8Array(count/8);
   for(const id of locked)if(id>=first&&id<first+count)bytes[(id-first)>>3]|=1<<(id&7);
   storage.write(owner,name,bytes,bytes.length,3);
  }
 }
 function caseActor(){const value=world.global66ab54,heap=nativeRuntimeMemoryFor(value);if(nil(value)||!heap)return null;const actor=createNativeActorStorage(heap,heap.owner(value),'alpo');return isNativeCaseTable(actor.execution.field0)?actor:null;}
 function toys(){const result=[],seen=new Set();if(nil(world.global66a348))return result;const rows=nativeLoadInfoRows(world.global66a348);
  for(let i=0;i<(world.global66a34c|0);i++){const row=rows[i],path=key(row.field202),id=(row.field0<<16)>>16;
   // Case4e49f0 eligibility, restricted to implemented primary ToySprite exports.
   // The Case refuses the Hermit Crab (no away strip; petz/world/bugs/original/case-takes-a-hermit-crab-and-crashes.md), so it is never unlocked.
   if(!(row.field314&2)||id===0||id===-1||id>=15000||row.field308!==0||!(id>0&&supportedPaths.has(path)||world.localCaseToys?.has(id))||path==='\\resource\\toyz\\hermit crab.toy'||seen.has(path))continue;
   seen.add(path);result.push(row);
  }return result;
 }
 function known(actor){const result=new Set(),s=actor.execution;if(!nil(s.field3dc8))for(let i=0;i<s.field3dcc;i++)result.add(key(nativeLoadInfoRows(s.field3dc8)[i].field202));return result;}
 function snapshot(){
  const actor=caseActor(),ready=actor!==null&&!nil(world.global6658d0)&&Number.isInteger(world.global66a34c);
  const existing=ready?known(actor):new Set(),blocked=ready?locks():null;
  const items=(ready?toys():[]).map(row=>{
   const id=key(row.field202);
   return{id,name:toyName(row),starter:starters.has(id),unlocked:existing.has(id)&&!blocked.has(row.field0),off:!!world.nativeContentSwitch?.pathOff(row.field202)};
  }).sort((a,b)=>byName.compare(a.name,b.name));
  return{ready,keepDefaults:ready&&keepDefaults,...(!ready?browserCheatSaid('reason','cheats.refusal.caseNotReady'):{}),items,
   toys:{available:items.filter(item=>item.unlocked&&!item.off).length,total:items.length}};
 }
 function apply(request){
  const single=request?.action==='set-toy-lock',locking=single?request.locked:request?.action==='lock-toys';
  const defaults=request?.action==='set-default-toys'&&typeof request.enabled==='boolean';
  if(!single&&!locking&&!defaults&&request?.action!=='unlock-toys')throw Error('Unknown inventory cheat action.');
  const actor=caseActor(),blocked=locks();
  if(!actor||!blocked||!Number.isInteger(world.global66a34c))throw new BrowserCheatRefusal('cheats.refusal.caseNotReady');
  if(defaults){
   if(keepDefaults!==request.enabled){
    keepDefaults=request.enabled;
    if(keepDefaults)unlockStarters();
    saveLocks();
    createNativeOptionWriting(world).write(owner,KEEP_DEFAULTS,Uint8Array.of(keepDefaults),1,3);
    world.nativeCaseSearch?.invalidate?.();
   }
   return{...snapshot(),...browserCheatSaid('message',keepDefaults?'cheats.result.defaultsOn':'cheats.result.defaultsOff')};
  }
  const list=toys(),selected=single?list.find(row=>key(row.field202)===request.toyId):null;
  if(single&&(!selected||typeof request.locked!=='boolean'||world.nativeContentSwitch?.pathOff(selected.field202)))throw new BrowserCheatRefusal('cheats.refusal.toyChanged');
  if(single&&locking&&keepDefaults&&starters.has(request.toyId))throw new BrowserCheatRefusal('cheats.refusal.defaultToy');
  const existing=known(actor),api=createNativeCaseHostAdd(world);
  let added=0,changed=false;
  for(const row of single?[selected]:list){
   if(world.nativeContentSwitch?.pathOff(row.field202))continue;
   const id=key(row.field202),missing=!existing.has(id);
   if(locking){
    if(keepDefaults&&starters.has(id))continue;
    if(!missing&&!blocked.has(row.field0)){blocked.add(row.field0);changed=true;}
    continue;
   }
   if(missing)api.addLoadInfo(actor,row);
   const unlocked=blocked.delete(row.field0);
   if(unlocked)changed=true;
   if(missing||unlocked)added++;
  }
  if(changed)saveLocks();
  if(changed||added)world.nativeCaseSearch?.invalidate?.();
  if(single)return{...snapshot(),...browserCheatSaid('message',request.locked?'cheats.result.toyLocked':'cheats.result.toyUnlocked',{name:toyName(selected)})};
  if(locking)return{...snapshot(),...browserCheatSaid('message',keepDefaults?'cheats.result.extrasLocked':'cheats.result.toysLocked')};
  return{...snapshot(),...(added?browserCheatSaid('message','cheats.result.toysAdded',{count:added}):browserCheatSaid('message','cheats.result.toysUnlocked'))};
 }
 return Object.freeze({snapshot,apply});
}
