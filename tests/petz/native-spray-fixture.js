import assert from 'node:assert/strict';
import {nativeFamilyRoomToyKind} from '../../web/petz/native-family-room-toy-construction.js';
import {nativePetEventRow} from '../../web/petz/native-pet-event-insertion.js';
import {createNativeFamilyRoomToyResourcesFromPayload} from '../../web/petz/native-family-room-toy-resources.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {createNativeFamilyRoomToyModulePlatform} from '../../web/petz/native-starter-toy-module-platform.js';
import {createNativeDownloadRegistry} from '../../web/petz/native-download-registry.js';
import {createBorrowedNativeResourceLibrary} from '../../web/petz/native-resource-library.js';
import {NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
import {nativeLoadInfoRows} from '../../web/petz/native-breed-load-info.js';
import {createNativeHostToyInitialization} from '../../web/petz/native-host-toy-initialization.js';
import {createNativePetLocomotionVirtuals} from '../../web/petz/native-pet-locomotion-virtuals.js';
import {isNativeBreedVtable} from '../../web/petz/native-breed-startup-values.js';

// Spray bottle rig shared by the spraying observations, over the
// player-interaction fixture. The bottle module's LoadInfo is registered as a
// downloaded toy. Unless the bottle is already a Case row (inCase, as the
// Water Spray Bottle is by default), it is placed in the Family Room by name
// (Host toy initialization), picked up with a press and released over the open
// Case, whose Host +14 (4e2560) remembers it as a new row. Pressing the row
// takes a fresh bottle out; spray() carries it to the pet's right, holds still
// and releases, so its mist (Sprite_Mist 4a31f0, or the Love Potion's own
// update 100012f0) pushes Event 14 (bottle, cursor) on the pet.
const text=bytes=>String.fromCharCode(...bytes.subarray(0,bytes.indexOf(0)));
const ansi=value=>Uint8Array.from([...value].map(c=>c.charCodeAt(0)).concat(0));
export async function sprayRig(owners,name,{inCase=false}={}){
 const {world,heap,provider,libraries,source,shell,area,actor,step,rect}=owners;
 world.getNativeHostToyInitializationScratch??=(_host,size)=>new Uint8Array(size);world.getNativeHostToyLimit??=()=>-1;
 const family=await createNativeFamilyRoomToyResourcesFromPayload({payload:source.toys,moduleRegistry:provider.moduleRegistry}),factory=createNativeFamilyRoomToyFactory(world,heap);
 const platform=createNativeFamilyRoomToyModulePlatform({provider:family,factory,resourceRoot:text(shell.field38)+'\\Resource'});
 for(const n of['loadLibraryA','loadLibraryExA']){const prior=world[n];world[n]=(path,...rest)=>platform.handlesPath(path)?platform.hostServices[n](path,...rest):prior.call(world,path,...rest);}
 for(const n of['freeLibrary','getProcAddress','invokeNativeDownloadExport']){const prior=world[n];world[n]=(module,...rest)=>platform.owns(module)?platform.hostServices[n](module,...rest):prior.call(world,module,...rest);}
 world.castNativeHostToyDownload=factory.castDownload;
 const container=`Toyz/${name}.toy`,path=`\\Resource\\Toyz\\${name}.toy`,registry=createNativeDownloadRegistry(world,heap);
 for(const module of family.modules.filter(m=>m.container===container))if(!registry.findPath(2,path,0))factory.invokeExport(module,factory.getProcAddress(module,'GetLoadInfo'),registry.toyVector,2,path,libraries.clone(createBorrowedNativeResourceLibrary([module])));
 const manager=world.global66a810,scene=()=>heap.pointerWords(manager.field4c).slice(0,manager.field50),cursor=world.global66a338;
 const kase=scene().find(a=>a?.execution?.field0===NATIVE_CASE_TABLES.root).execution;
 const rows=()=>Array.from({length:kase.field3dcc},(_,i)=>text(nativeLoadInfoRows(kase.field3dc8)[i].backing.subarray(0x202,0x202+260)));
 const cell=index=>{const b=heap.bytes(kase.field3e0c,index*16,16),d=new DataView(b.buffer,b.byteOffset,16);return{x:(d.getInt32(0,true)+d.getInt32(8,true))>>1,y:(d.getInt32(4,true)+d.getInt32(12,true))>>1};};
 const centre=t=>({x:(t.execution.field140+t.execution.field148)>>1,y:(t.execution.field144+t.execution.field14c)>>1});
 const ours=a=>a?.execution?.field0?.module?.container===container;
 const brain=(pet,i)=>createNativePetLocomotionVirtuals(world).invoke(pet,pet.execution.field0,0x72c,pet,i);
 const brains=pet=>Array.from({length:9},(_,i)=>brain(pet,i));
 // Mist events (14 hit, 13 miss) on every pet's queue, read before its phase-8 update
 // consumes them, with that pet's biorhythms and goals around that update.
 // The Love Potion's romance step runs inside the mist's own update: its MSVCRT draws
 // (the 40% and 35% rolls), +764's social pair frame and Pet+59c's automatic frame
 // request are recorded there.
 const events=[],romance=[],draws=[],dispatch=world.dispatchWorldSpriteUpdateTask,frame=world.getNativePetPeerRelationshipUpdateStackBytes,pairFrame=world.getNativePetSocialPairStackBytes,rand=world.nextRandom;let inMist=null;
 world.getNativePetPeerRelationshipUpdateStackBytes=function(pet,...rest){if(inMist)inMist.updates.push(pet);return frame.call(this,pet,...rest);};
 world.getNativePetSocialPairStackBytes=function(pet,...rest){if(inMist)inMist.learned.push(pet);return pairFrame.call(this,pet,...rest);};
 world.nextRandom=function(...rest){const value=rand.apply(this,rest);if(inMist){draws.push((value>>2)%100);inMist.draws.push((value>>2)%100);}return value;};
 const pets=()=>scene().filter(a=>isNativeBreedVtable(a?.execution?.field0));
 // The goal HandleDisciplined (57aa70) punishes for a hit, read as it reads it: GoalManager +c's goal, or the goal
 // that one displaced (+24) when its first target is the punishing sprite and it began at most five seconds ago
 // (+164). Read before the pet's update, whose first step (HandleEvents) makes the punishment.
 const punished=(pet,first)=>{const m=pet.execution.field3d50,goal=m.field14[0];if(goal?.field8?.fieldc===first&&Math.trunc(world.nextUnixTime(null)-m.field164)<=5)return m.field24?.field4;return goal?.field4;};
 world.dispatchWorldSpriteUpdateTask=function*(a,receiver,phase,...rest){
  if(ours(a)&&nativeFamilyRoomToyKind(a.execution.field0)==='mist'){
   const outer=inMist;inMist={updates:[],learned:[],draws:[],before:new Map(pets().map(p=>[p,brains(p)]))};
   try{return yield* dispatch.call(this,a,receiver,phase,...rest);}
   finally{if(inMist.updates.length||inMist.learned.length)romance.push({...inMist,after:new Map(pets().map(p=>[p,brains(p)]))});inMist=outer;}
  }
  let seen=null;
  if(phase===8&&isNativeBreedVtable(a?.execution?.field0)){const q=a.execution.field4b48;for(let i=0;i<q.field4;i++){const row=nativePetEventRow(q.field0,i);if((row.field4===14||row.field4===13)&&ours(row.field8.fieldc))seen={pet:a,id:row.field4,first:row.field8.fieldc,second:row.field18.fieldc,before:brains(a),goal:a.execution.field3d50.field14[0]?.field4,punished:punished(a,row.field8.fieldc),log:a.execution.field3e4c};}}
  const result=yield* dispatch.call(this,a,receiver,phase,...rest);
  if(seen){seen.after=brains(a);seen.goals=a.execution.field3d50.field14.filter(g=>g.field4>0).map(g=>[g.field4,g.field38]);events.push(seen);}
  return result;};
 const restore=()=>{world.dispatchWorldSpriteUpdateTask=dispatch;world.getNativePetPeerRelationshipUpdateStackBytes=frame;world.getNativePetSocialPairStackBytes=pairFrame;world.nextRandom=rand;};
 assert.equal(kase.field3c60,1,'the Case inventory is open');
 let point;
 if(inCase)assert.ok(rows().includes(path),`${name} is a Case row`);
 else{
 assert.ok(!rows().includes(path),`${name} starts outside the Case`);
 // Placement: the bottle in the room by name, picked up with a press and released over the Case.
 const placed=createNativeHostToyInitialization(world).initialize(area,ansi(name),0,{field0:480,field4:380});
 assert.equal(nativeFamilyRoomToyKind(placed.execution.field0),'spra');assert.ok(scene().includes(placed),`${name} is placed in the Family Room`);
 for(let i=0;i<20;i++)step(`land${i}`,{x:100,y:100},false);
 // A pet passing over the bottle can take the press; release and press again.
 const count=kase.field3dcc;point=centre(placed);step('pick',point,true);
 for(let i=0;i<40&&placed.execution.field3c38!==cursor;i++){step(`pickUp${i}`,point,false);step(`pick${i}`,point=centre(placed),true);}
 assert.equal(placed.execution.field3c38,cursor,`${name} is picked up with a press`);
 const target=cell(0);for(let i=1;i<=8;i++){point={x:point.x+Math.trunc((target.x-point.x)/(9-i)),y:point.y+Math.trunc((target.y-point.y)/(9-i))};step(`toCase${i}`,point,true);}
 shell.flag2db=1;step('store',target,false);shell.flag2db=0;step('stored',target,false);
 assert.ok(!scene().includes(placed),`${name} goes into the Case`);assert.equal(kase.field3dcc,count+1);assert.equal(rows().at(-1),path,'Case Host +14 remembers the bottle as a new row');
 }
 // Take a fresh bottle out of its row.
 const visible=rows().lastIndexOf(path)-Math.imul(kase.field3dfc,kase.field3de4);assert.ok(visible>=0&&visible<kase.field3e10,'the bottle row is visible');
 const bottles=new Set();let bottle,b;
 // A pet standing in front of the row takes the press (on the 2026-11-01 pin the saved
 // test male cat stops over the Case's last column and is petted instead), so the
 // mouse waits away from the Case until the pet's rectangle leaves the row's centre.
 const covered=at=>{const r=rect();return at.x>=r.left&&at.x<r.right&&at.y>=r.top&&at.y<r.bottom;};
 function takeOut(label){
  for(let i=0;i<300&&covered(cell(visible));i++)step(`${label}Clear${i}`,{x:100,y:100},false);
  const present=new Set(scene());step(label,cell(visible),true);point=cell(visible);
  bottle=scene().find(a=>!present.has(a)&&ours(a));b=bottle?.execution;bottles.add(bottle);
  assert.ok(bottle,`pressing the row adds a ${name}`);assert.equal(b.field3c38,cursor,'the bottle is on the cursor');
 }
 const start=point;takeOut('press');if(start!==undefined)point=start;
 const first=bottle,mist=bottle.execution.field3c68;assert.equal(nativeFamilyRoomToyKind(mist.execution.field0),'mist');assert.equal(mist.execution.field3c68,bottle);
 const adjective=(t,i)=>t.execution['field'+(0x3ac4+i*4).toString(16)];
 // Carry it to the pet's right, clear of the Case (the mist spreads to the bottle's left),
 // hold still and release; pick it up again for further rounds until done() holds.
 // carry and hold count updates; pace bounds each carrying move; carrying stops
 // early once release() holds.
 function spray(label,done,limit=1,{carry=40,pace=40,hold=4,release=null}={}){
  for(let round=0;round<limit;round++){
   // A bottle a pet has picked up is left to it; a fresh one comes from the Case row.
   if(b.field3c38!==cursor&&b.field3c38!==null&&b.field3c38!==0)takeOut(`${label}${round}fresh`);
   if(b.field3c38!==cursor){const c=centre(bottle);step(`${label}${round}grab`,c,true);point=c;
    // A pet can take the bottle in the same update; then a fresh one comes from the Case row.
    if(b.field3c38!==cursor){step(`${label}${round}up`,c,false);takeOut(`${label}${round}fresh`);}
    assert.equal(b.field3c38,cursor,'the bottle is picked up again');}
   for(let tick=0;tick<carry&&!release?.();tick++){const r=rect(),want={x:Math.max(r.right+40,kase.field148+45),y:(r.top+r.bottom)>>1},c=centre(bottle);point={x:point.x+Math.max(-pace,Math.min(pace,want.x-c.x)),y:point.y+Math.max(-pace,Math.min(pace,want.y-c.y))};step(`${label}${round}carry${tick}`,point,true);}
   for(let tick=0;tick<hold;tick++)step(`${label}${round}hold${tick}`,point,true);
   const already=events.length;shell.flag2db=1;step(`${label}${round}release`,point,false);shell.flag2db=0;
   assert.equal(b.field3c38,null,'releasing the button drops the bottle');
   for(let tick=0;tick<60&&!events.slice(already).some(e=>e.id===14&&e.pet===actor);tick++)step(`${label}${round}after${tick}`,{x:point.x+200,y:point.y},false);
   for(let tick=0;tick<10;tick++)step(`${label}${round}settle${tick}`,{x:point.x+200,y:point.y},false);
   if(done())return round;
  }
  return -1;
 }
 const hits=()=>events.filter(e=>e.id===14&&e.pet===actor&&bottles.has(e.first)&&e.second===cursor);
 return{bottle:first,bottles,mist,adjective,events,hits,romance,draws,spray,restore,brain,brains};
}
