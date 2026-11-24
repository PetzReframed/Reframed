import {NATIVE_SOUTH_SEAS_THEMED_TOYS,NATIVE_SOUTH_SEAS_HOST_GIFTS,createNativeSouthSeasLifecycle} from './native-south-seas-lifecycle.js';
import {NATIVE_ARABIA_THEMED_TOYS,NATIVE_ARABIA_HOST_GIFTS} from './native-arabia-lifecycle.js';
import {NATIVE_WILD_WEST_FOUND_TOYS,NATIVE_WILD_WEST_ENTRY_TOYS,createNativeWildWestRoomContents} from './native-wild-west-room-contents.js';
import {NATIVE_BEACH_THEMED_TOYS,NATIVE_BEACH_SHELLS,NATIVE_BEACH_CRAB,createNativeBeachLifecycle} from './native-beach-lifecycle.js';
import {NATIVE_FANTASY_CASTLE_THEMED_TOYS} from './native-fantasy-castle-lifecycle.js';
import {NATIVE_SNOW_SCENE_THEMED_TOY,createNativeSnowSceneLifecycle} from './native-snow-scene-lifecycle.js';
import {NATIVE_CIRCUS_HOST_GIFTS} from './native-circus-host.js';
import {createNativeBackYardLifecycle} from './native-back-yard-lifecycle.js';
import {createNativeSceneAreaVirtuals} from './native-scene-area-virtuals.js';
import {createNativeDownloadRegistry} from './native-download-registry.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
// Cheat Options > Rooms > Room items (port addition): the toys the current room itself brings in, by chance on a visit
// or with a visiting host, and one of them now through the room's own steps. The list is each room module's own
// tables; first-fill stock (RealFillOnce, in every game from the first visit), fixtures, mini-game prizes (MiniGame's
// own lists) and the Haunted Mansion's hourly toys (ordinary Case toys) are not room items.
// - South Seas: the host's gift table (the gems and the three doubloons) with a called host; InitTempAlpo's other
//   fifteen themed toys through its themed-toy steps (the toy link +c90, InitToy(1, 0), a fill point or the message
//   bottles' own rule, MoveAlpoToHere). The doubloons are in both tables and come with a host: the themed-toy steps
//   leave a doubloon with the empty rectangle it was constructed with, which nobody can see or take until something
//   drops it, in the original as here (its strip has no "RestingA"; petz/world/bugs/original/entry-doubloons-and-gifted-jewels-are-invisible.md, "South Seas entry doubloons cannot be
//   seen"), while a host carries it in and offers it.
// - Arabia: InitTempAlpo, which is the themed toy alone (its forced-selection hook names the toy; the link +c98);
//   the host's gems and scarabs with a called host.
// - Wild West: InitTemp's found toy (+c90), Desert Tortoise (+c98 at (600, 500); one at a time, since KillTemp deletes
//   the one in the slot) and Tumbleweedz (+c9c) through InitTemp's own three branches. The host's gifts are two of
//   the found toys.
// - Beach: InitTempAlpo's Hermit Crab (+ca4; one at a time, KillTempAlpo deletes the one in the slot), shell and
//   themed toy (the link +c6c) through its own three branches.
// - Fantasy Castle: InitTempAlpo (the themed toy alone; the link +c8c) for the toys the game's kind makes.
// - Snow Scene: InitTemp's Carrot Seeds. Circus: the host's two circus balls with a called host.
// - Back Yard: the butterfly's arrival (its own count and limit draw), while fewer than two are here.
// A gift comes as the room gives it: Hosts' Call (browser-cheat-hosts.js) brings the first host the game can make,
// and that visit's MakeHostCharacter makes its three gift draws with the two chances accepted and the asked gift taken
// (armBrowserCheatHostGift); the host arrives holding it, with the room's goal toward the player. It needs what Call
// needs.
// Bring replaces. The rooms' entry steps never meet an earlier toy of theirs (the leaving
// steps come first), so they do not say what becomes of one; the leaving steps do, and a Bring asks for them before it
// makes the new toy: the earlier toy of the same entry branch (made on entering, or by an earlier Bring) is deleted
// while it lies in the room, and left alone when a pet carries it or it is in the Case.
// - The themed toy of the South Seas, Arabia, the Beach and the Fantasy Castle: KillTempAlpo's own themed-toy step on
//   the room's link (Arabia's and the castle's KillTempAlpo is that step alone, slot +90).
// - The Wild West's found toy (+c90): KillTemp's own found-toy step. Tumbleweedz: the one in +c9c, which KillTemp
//   leaves; it is deleted (+6c) while the Area itself hosts it.
// - A Beach shell and the Snow Scene's Carrot have no slot: the one an earlier Bring made (kept here) is deleted
//   (+6c) while the Area itself hosts it; the one the room made on entering stays.
// Not replaced: the Desert Tortoise and the Hermit Crab (one at a time, refused while one is here), butterflies (their
// own limit) and gifts (one per host visit; a given gift is the player's).
// A refusal is thrown as its reason code (cheats.items.reason.*).
const TOYZ='\\Resource\\Toyz\\';
const nil=x=>x===null||x===0||x===undefined,low=x=>(Number(x)&255)!==0;
const base=entry=>{const text=String(entry),cut=text.lastIndexOf('\\');return(cut<0?text:text.slice(cut+1)).replace(/\.toy$/i,'');};
const row=(via,entry,more={})=>{const name=base(entry);return{id:name,name,via,path:TOYZ+name+'.toy',selector:0,entry,...more};};
// The room's items in list order: {id and name (the toy file's name; the game side shows the toy's own LoadInfo name
// instead), via, path and selector of its toy file, entry (the room table's own entry), single (one at a time)}.
// mode: Shell +278 (0 Catz, 1 Dogz, 2 both).
export function browserCheatRoomItemTable(key,mode=2){
 const rows=key==='southSeas'?[...NATIVE_SOUTH_SEAS_HOST_GIFTS.map(e=>row('gift',e)),...NATIVE_SOUTH_SEAS_THEMED_TOYS.map(e=>row('themed',e))]
  :key==='arabia'?[...NATIVE_ARABIA_THEMED_TOYS.map(e=>row('themed',e)),...NATIVE_ARABIA_HOST_GIFTS.map(e=>row('gift',e))]
  :key==='wildWest'?[...NATIVE_WILD_WEST_FOUND_TOYS.map(e=>row('entry',e)),...NATIVE_WILD_WEST_ENTRY_TOYS.map((e,i)=>row('entry',e,{single:i===0}))]
  :key==='beach'?[...NATIVE_BEACH_THEMED_TOYS.map(e=>row('entry',e)),...NATIVE_BEACH_SHELLS.map(e=>row('entry',e)),row('entry',NATIVE_BEACH_CRAB,{single:true})]
  :key==='fantasyCastle'?(NATIVE_FANTASY_CASTLE_THEMED_TOYS[mode]??[]).map(e=>row('themed',e))
  :key==='snowScene'?[row('entry',NATIVE_SNOW_SCENE_THEMED_TOY,{selector:1})]
  :key==='circus'?NATIVE_CIRCUS_HOST_GIFTS.map(e=>row('gift',e))
  :key==='backYard'?[{id:'Butterfly',name:'Butterfly',via:'butterfly',path:TOYZ+'Flowers.toy',selector:1,entry:null}]
  :[];
 const seen=new Set();return rows.filter(item=>!seen.has(item.id)&&seen.add(item.id));
}
// A called host's gift. MakeHostCharacter of Arabia, the South Seas and the Circus calls world.nativeHostGiftCall(its
// gift table) once its host is in, just before its three draws (the chance of the goal, the chance of a gift, which
// gift). armBrowserCheatHostGift sets that for one call: when the room's table holds the asked gift, the next three
// CRT draws (world.nextRandom, each still made) read 0, 0 (both chances accepted) and the gift's index (the rooms
// shift a draw right by two first); the draw function is the game's own again after the third. Returns the undo.
export function armBrowserCheatHostGift(world,gift){
 let undo=()=>{};
 world.nativeHostGiftCall=gifts=>{
  const index=gifts.indexOf(gift);if(index<0)return;
  const own=Object.prototype.hasOwnProperty.call(world,'nextRandom'),natural=world.nextRandom;let made=0;
  const forced=function(...args){const drawn=natural.apply(this,args),n=made++;if(n>=2)undo();return n<2?0:n===2?index<<2:drawn;};
  undo=()=>{undo=()=>{};if(world.nextRandom!==forced)return;if(own)world.nextRandom=natural;else delete world.nextRandom;};
  world.nextRandom=forced;
 };
 return()=>{undo();delete world.nativeHostGiftCall;};
}
export function createBrowserCheatRoomItems(world,{hosts}){
 const shell=()=>world.getShlGlobals();
 // The toy's s_DownloadedToyz row (FindLoadInfo, as the room's own load finds it), or null when it is not installed.
 const info=item=>{try{return createNativeDownloadRegistry(world).findPath(2,item.path,item.selector);}catch{return null;}};
 const text=bytes=>{const end=bytes.indexOf(0);return String.fromCharCode(...bytes.subarray(0,end<0?bytes.length:end));};
 // A mini-game controller (Area +9d4) whose +14 is set, as the host cheat reads it.
 function miniGame(area){const c=area.field9d4;if(nil(c))return false;const h=nativeRuntimeMemoryFor(c);return h?h.bytes(c,0x14,1)[0]!==0:low(c.flag14);}
 // A raw slot's toy that is still there (not freed, not marked for deletion).
 const live=actor=>{if(nil(actor))return false;try{return!low(actor.execution.flag1c8);}catch{return false;}};
 // The installed items, each under the name the game gives the toy (LoadInfo +102: Carrot, Butterfly).
 const rows=room=>browserCheatRoomItemTable(room.key,shell().field278).flatMap(item=>{const found=info(item);return nil(found)?[]:[{...item,name:text(found.field102)||item.name}];});
 // Why an item cannot come now (a code of cheats.items.reason.*; a gift's is host.<the Call reason>), or null. Read
 // when Bring is pressed, since what it reads changes while the panel is open (a host leaves, a toy is moved).
 function reason(room,item){
  const area=room.area;if(area!==world.global66a820)return'changing';if(miniGame(area))return'miniGame';
  if(item.via==='gift'){const call=hosts.status(room).call;return call.allowed?null:'host.'+call.reason;}
  if(item.single)return live(room.key==='beach'?area.fieldca4:area.fieldc98)?'present':null;
  if(item.via==='butterfly')return createNativeBackYardLifecycle(world).butterflyCount(area)>=2?'full':null;
  return null;
 }
 // status(room, the room's host status): {items: [{id, name, gift, allowed, reason}]}; no items: nothing to offer. The
 // list marks only what stays so while the panel is open: a gift whose room has no host to call (no hosts in this
 // game, Hosts Options, Local Files). Everything else is answered when Bring is pressed.
 const LASTING=new Set(['noHosts','policy','allOff','localFiles']);
 function status(room,hostStatus=hosts.status(room)){
  const call=hostStatus?.call,held=call&&!call.allowed&&LASTING.has(call.reason)?'host.'+call.reason:null;
  return{items:rows(room).map(item=>{const why=item.via==='gift'?held:null;return{id:item.id,name:item.name,gift:item.via==='gift',allowed:why===null,reason:why};})};
 }
 // Bring replaces. remove: +6c(1), the request the rooms' leaving steps make, for a toy the Area itself still hosts.
 // again: for a branch without a slot, the toy the last Bring of that branch made goes first; the new one is kept.
 const brought=new Map();
 const remove=(toy,area)=>{if(live(toy)&&toy.execution.field3b64===area)createNativeToyUpdateVirtuals(world)(toy,toy.execution.field0,0x6c,1);};
 const again=(branch,area,makeToy)=>{remove(brought.get(branch),area);brought.delete(branch);const toy=makeToy();if(!nil(toy))brought.set(branch,toy);return toy;};
 function make(room,item){
  const area=room.area,scene=createNativeSceneAreaVirtuals(world);
  // KillTempAlpo (+90: the earlier themed toy), then InitTempAlpo (+8c) with the room's forced-selection hook naming
  // the toy; its draws are made as on a visit.
  const forced=(hook,link)=>{scene.invoke(area,area.field0,0x90);const before=world[hook];world[hook]=item.id;try{scene.invoke(area,area.field0,0x8c);}finally{if(before===undefined)delete world[hook];else world[hook]=before;}return area[link].fieldc;};
  if(item.via==='gift'){const host=hosts.status(room).choices[0];if(!host)throw Error('host.noHosts');
   const disarm=armBrowserCheatHostGift(world,item.entry);
   try{hosts.call(room,host.id);}catch(error){const code=String(error?.message??error);throw /^[A-Za-z]+$/.test(code)?Error('host.'+code):error;}finally{disarm();}return true;}
  if(room.key==='southSeas'){const south=createNativeSouthSeasLifecycle(world);south.killThemedToy(area);return south.makeThemedToy(area,item.entry);}
  if(room.key==='arabia')return forced('forceNativeArabiaThemedToy','fieldc98');
  if(room.key==='fantasyCastle')return forced('forceNativeFantasyCastleThemedToy','fieldc8c');
  if(room.key==='wildWest'){const west=createNativeWildWestRoomContents(world);
   if(NATIVE_WILD_WEST_FOUND_TOYS.includes(item.path))west.killFound(area);else if(item.id===NATIVE_WILD_WEST_ENTRY_TOYS[1])remove(area.fieldc9c,area);
   return west.makeToy(area,item.id);}
  if(room.key==='beach'){const beach=createNativeBeachLifecycle(world);
   if(NATIVE_BEACH_THEMED_TOYS.includes(item.path)){beach.killThemedToy(area);return beach.makeToy(area,item.path);}
   return item.single?beach.makeToy(area,item.path):again('beach.shell',area,()=>beach.makeToy(area,item.path));}
  if(room.key==='snowScene')return again('snowScene.carrot',area,()=>createNativeSnowSceneLifecycle(world).makeCarrotSeeds(area));
  if(room.key==='backYard')return createNativeBackYardLifecycle(world).makeButterfly(area);
  return null;
 }
 // Bring the chosen item now; the reason code when the room would not, 'changed' when it is no item of this room now.
 function bring(room,itemId){
  const item=rows(room).find(entry=>entry.id===itemId);if(!item)throw Error('changed');
  const why=reason(room,item);if(why!==null)throw Error(why);
  if(nil(make(room,item)))throw Error('unavailable');
 }
 return Object.freeze({status,bring});
}
