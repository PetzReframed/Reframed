import test from 'node:test';import assert from 'node:assert/strict';
import {observePlayerInteraction as observe} from './native-player-interaction-fixture.js';
import {verifyNativeLivePetSave} from './native-live-pet-save-fixture.js';
import {inspectPetState} from '../../Petz5OnlineEditor/web/pet-save.js';
import {nativeFamilyRoomToyKind} from '../web/native-family-room-toy-construction.js';
import {nativePetEventRow} from '../web/native-pet-event-insertion.js';
import {createNativeFamilyRoomToyResourcesFromPayload} from '../web/native-family-room-toy-resources.js';
import {createNativeFamilyRoomToyFactory} from '../web/native-family-room-toy-factory.js';
import {createNativeFamilyRoomToyModulePlatform} from '../web/native-starter-toy-module-platform.js';
import {createNativeDownloadRegistry} from '../web/native-download-registry.js';
import {createBorrowedNativeResourceLibrary} from '../web/native-resource-library.js';
import {NATIVE_CASE_TABLES} from '../web/native-case-construction.js';
import {nativeLoadInfoRows} from '../web/native-breed-load-info.js';
import {createNativeHostToyInitialization} from '../web/native-host-toy-initialization.js';
import {createNativePetLocomotionVirtuals} from '../web/native-pet-locomotion-virtuals.js';
import {createNativePetPeerRelationshipUpdate} from '../web/native-pet-peer-relationship-update.js';
import {isNativeBreedVtable} from '../web/native-breed-startup-values.js';

// The Flea Spray, Perfume Spray and Love Potion bottles, observed through real
// mouse input on the saved test pets. Each bottle module's LoadInfo is
// registered as a downloaded toy; the bottle is placed in the Family Room by
// name (Host toy initialization), picked up with a press and released over the
// open Case, whose Host +14 (4e2560) remembers it as a new row. Pressing that
// row takes a fresh bottle out; it is carried to the pet's right, held still
// and released, so its mist (Sprite_Mist 4a31f0, or the Love Potion's own
// update 100012f0) pushes Event 14 (bottle, cursor) on the pet. Biorhythms
// follow save-formats.md: 3 sickness, 5 fleas, 6 breeding drive, 8 age.
const text=bytes=>String.fromCharCode(...bytes.subarray(0,bytes.indexOf(0)));
const ansi=value=>Uint8Array.from([...value].map(c=>c.charCodeAt(0)).concat(0));
const tag=t=>[...t].reduce((v,c)=>(v<<8)|c.charCodeAt(0),0);
// The session launches one day after the saved one, so native launch-day aging
// matures the saved test male cat (age 27 -> 33); Pet+48c requires 30.
const LAUNCH_DAY={currentMilliseconds:new Date(2026,9,26,12).getTime(),previousMilliseconds:new Date(2026,9,25,12).getTime()};

async function sprayRig(owners,name){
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
 // (the 40% and 35% rolls) and Pet+59c's automatic frame request are recorded there.
 const events=[],romance=[],draws=[],dispatch=world.dispatchWorldSpriteUpdateTask,frame=world.getNativePetPeerRelationshipUpdateStackBytes,rand=world.nextRandom;let inMist=null;
 world.getNativePetPeerRelationshipUpdateStackBytes=function(pet,...rest){if(inMist)inMist.updates.push(pet);return frame.call(this,pet,...rest);};
 world.nextRandom=function(...rest){const value=rand.apply(this,rest);if(inMist)draws.push((value>>2)%100);return value;};
 const pets=()=>scene().filter(a=>isNativeBreedVtable(a?.execution?.field0));
 world.dispatchWorldSpriteUpdateTask=function*(a,receiver,phase,...rest){
  if(ours(a)&&nativeFamilyRoomToyKind(a.execution.field0)==='mist'){
   const outer=inMist;inMist={updates:[],before:new Map(pets().map(p=>[p,brains(p)]))};
   try{return yield* dispatch.call(this,a,receiver,phase,...rest);}
   finally{if(inMist.updates.length)romance.push({...inMist,after:new Map(pets().map(p=>[p,brains(p)]))});inMist=outer;}
  }
  let seen=null;
  if(phase===8&&isNativeBreedVtable(a?.execution?.field0)){const q=a.execution.field4b48;for(let i=0;i<q.field4;i++){const row=nativePetEventRow(q.field0,i);if((row.field4===14||row.field4===13)&&ours(row.field8.fieldc))seen={pet:a,id:row.field4,first:row.field8.fieldc,second:row.field18.fieldc,before:brains(a)};}}
  const result=yield* dispatch.call(this,a,receiver,phase,...rest);
  if(seen){seen.after=brains(a);seen.goals=a.execution.field3d50.field14.filter(g=>g.field4>0).map(g=>[g.field4,g.field38]);events.push(seen);}
  return result;};
 const restore=()=>{world.dispatchWorldSpriteUpdateTask=dispatch;world.getNativePetPeerRelationshipUpdateStackBytes=frame;world.nextRandom=rand;};
 assert.equal(kase.field3c60,1,'the Case inventory is open');assert.ok(!rows().includes(path),`${name} starts outside the Case`);
 // Placement: the bottle in the room by name, picked up with a press and released over the Case.
 const placed=createNativeHostToyInitialization(world).initialize(area,ansi(name),0,{field0:480,field4:380});
 assert.equal(nativeFamilyRoomToyKind(placed.execution.field0),'spra');assert.ok(scene().includes(placed),`${name} is placed in the Family Room`);
 for(let i=0;i<20;i++)step(`land${i}`,{x:100,y:100},false);
 const count=kase.field3dcc;let point=centre(placed);step('pick',point,true);
 assert.equal(placed.execution.field3c38,cursor,`${name} is picked up with a press`);
 const target=cell(0);for(let i=1;i<=8;i++){point={x:point.x+Math.trunc((target.x-point.x)/(9-i)),y:point.y+Math.trunc((target.y-point.y)/(9-i))};step(`toCase${i}`,point,true);}
 shell.flag2db=1;step('store',target,false);shell.flag2db=0;step('stored',target,false);
 assert.ok(!scene().includes(placed),`${name} goes into the Case`);assert.equal(kase.field3dcc,count+1);assert.equal(rows().at(-1),path,'Case Host +14 remembers the bottle as a new row');
 // Take a fresh bottle out of its new row.
 const visible=kase.field3dcc-1-Math.imul(kase.field3dfc,kase.field3de4);assert.ok(visible>=0&&visible<kase.field3e10,'the new row is visible');
 const present=new Set(scene());step('press',cell(visible),true);
 const bottle=scene().find(a=>!present.has(a)&&ours(a)),b=bottle?.execution;
 assert.ok(bottle,`pressing the row adds a ${name}`);assert.equal(b.field3c38,cursor,'the bottle is on the cursor');
 const mist=bottle.execution.field3c68;assert.equal(nativeFamilyRoomToyKind(mist.execution.field0),'mist');assert.equal(mist.execution.field3c68,bottle);
 const adjective=(t,i)=>t.execution['field'+(0x3ac4+i*4).toString(16)];
 // Carry it to the pet's right, clear of the Case (the mist spreads to the bottle's left),
 // hold still and release; pick it up again for further rounds until done() holds.
 function spray(label,done,limit=1){
  for(let round=0;round<limit;round++){
   if(b.field3c38!==cursor){const c=centre(bottle);step(`${label}${round}grab`,c,true);assert.equal(b.field3c38,cursor,'the bottle is picked up again');point=c;}
   for(let tick=0;tick<40;tick++){const r=rect(),want={x:Math.max(r.right+40,kase.field148+45),y:(r.top+r.bottom)>>1},c=centre(bottle);point={x:point.x+Math.max(-40,Math.min(40,want.x-c.x)),y:point.y+Math.max(-40,Math.min(40,want.y-c.y))};step(`${label}${round}carry${tick}`,point,true);}
   for(let tick=0;tick<4;tick++)step(`${label}${round}hold${tick}`,point,true);
   const already=events.length;shell.flag2db=1;step(`${label}${round}release`,point,false);shell.flag2db=0;
   assert.equal(b.field3c38,null,'releasing the button drops the bottle');
   for(let tick=0;tick<60&&!events.slice(already).some(e=>e.id===14&&e.pet===actor);tick++)step(`${label}${round}after${tick}`,{x:point.x+200,y:point.y},false);
   for(let tick=0;tick<10;tick++)step(`${label}${round}settle${tick}`,{x:point.x+200,y:point.y},false);
   if(done())return round;
  }
  return -1;
 }
 const hits=()=>events.filter(e=>e.id===14&&e.pet===actor&&e.first===bottle&&e.second===cursor);
 return{bottle,mist,adjective,events,hits,romance,draws,spray,restore,brain,brains};
}
// VeterinaryHistory (PetzInfo +5bb78): the values recorded under a tag.
function history(heap,info,name){
 const word=(p,o)=>{const b=heap.bytes(p,o,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);},h=heap.readPointer(info,0x5bb78),storage=heap.readPointer(h,0);
 for(let i=0;i<word(h,4);i++){const row=heap.readPointer(storage,i*4);if(word(row,0)===tag(name)){const values=heap.readPointer(row,20);return Array.from({length:word(row,24)},(_,j)=>word(values,j*4));}}
 return [];
}
// The live pet's biorhythms survive native save sync, framing and reload; the saved
// state prefix carries the same values.
function saved({world,heap,actor,descriptor,original},rig){
 let state=null;const live=rig.brains(actor);
 assert.equal(verifyNativeLivePetSave({world,heap,actor,descriptor,original,assert,inspectSavedBytes:bytes=>{state=inspectPetState(bytes).biorhythms.map(b=>b.value);}}).reloaded,true);
 assert.deepEqual(state,live,'the saved state prefix carries the live biorhythms');return state;
}
const report=(rig,actor,extra)=>JSON.stringify({...extra,events:rig.events.map(e=>({id:e.id,pet:e.pet===actor?'test':'other',before:e.before,after:e.after,goals:e.goals}))});

// Flea Spray: adjective 16 = 100 sends Event 14 to Pet+7c4 (502430); adjective 7 = 26
// records MFLE with the fleas value, clears fleas, raises sickness by 20 and adds goal
// 24 (Emotional) at priority 99. The cat is first given fleas through Pet+730, as a
// saved pet with fleas would have them.
test('original writable Pouncer is sprayed with the Flea Spray Bottle from the Case and keeps its cleared fleas',context=>observe(context,async owners=>{
 const {world,heap,actor,info}=owners,rig=await sprayRig(owners,'Flea Spray Bottle');
 try{
  assert.equal(rig.adjective(rig.bottle,16),100,'the bottle publishes adjective 16 = 100');assert.equal(rig.adjective(rig.bottle,7),26);assert.equal(rig.adjective(rig.bottle,18),40);
  assert.deepEqual([rig.mist.execution.field3c70,rig.mist.execution.field3c74],[-25,-25],'mist offsets from the module +2e4');
  createNativePetPeerRelationshipUpdate(world).child(actor,actor.execution.field0,0x730,actor,5,60);assert.equal(rig.brain(actor,5),60);
  const fleas=history(heap,info,'MFLE').length;
  rig.spray('flea',()=>rig.hits().length>0);
  const hit=rig.hits()[0];context.diagnostic(report(rig,actor,{mfle:history(heap,info,'MFLE')}));
  assert.ok(hit,'the mist pushes Event 14 (bottle, cursor) on the cat');
  assert.equal(hit.before[5],60);assert.equal(hit.after[5],0,'Pet+7c4 clears the fleas');
  assert.equal(hit.after[3],Math.min(100,hit.before[3]+20),'and raises sickness by 20');
  assert.deepEqual(history(heap,info,'MFLE').slice(fleas),[60],'VeterinaryHistory records MFLE with the fleas value');
  assert.ok(hit.goals.some(([id,priority])=>id===24&&priority===99),'goal 24 is added at priority 99');
  assert.ok(!hit.goals.some(([id])=>id===92),'no sprayed goal below sickness 80');
  const state=saved(owners,rig);assert.ok(state[5]<60,'the saved fleas stay below the sprayed value');
 }finally{rig.restore();}
}));

// Perfume Spray: adjective 17 = 50 sends Event 14 to Pet+7a0 (500a50). For a mature pet
// whose +4900 is -1, breeding drive becomes at least 50, then +84(2,5) and goal 24 at 99.
test('original writable Pouncer, matured by launch-day aging, is sprayed with the Perfume Spray Bottle and keeps the raised breeding drive',context=>observe(context,async owners=>{
 const {actor}=owners,rig=await sprayRig(owners,'Perfume Spray Bottle');
 try{
  assert.equal(rig.adjective(rig.bottle,17),50,'the bottle publishes adjective 17 = 50');assert.equal(rig.adjective(rig.bottle,16),-1);assert.equal(rig.adjective(rig.bottle,18),-1);
  assert.deepEqual([rig.mist.execution.field3c70,rig.mist.execution.field3c74],[-40,-20]);
  assert.ok(rig.brain(actor,8)>=30,'launch-day aging matures the cat');
  rig.spray('perfume',()=>rig.hits().length>0);
  const hit=rig.hits()[0];context.diagnostic(report(rig,actor,{}));
  assert.ok(hit,'the mist pushes Event 14 (bottle, cursor) on the cat');
  assert.equal(hit.after[6],Math.max(hit.before[6],50),'Pet+7a0 raises breeding drive to at least 50');
  assert.ok(hit.goals.some(([id,priority])=>id===24&&priority===99),'goal 24 is added at priority 99');
  const state=saved(owners,rig);assert.ok(state[6]>=50,'the saved breeding drive keeps the raise');
 }finally{rig.restore();}
},{launchDay:LAUNCH_DAY}));

// Love Potion: the bottle's adjective 17 (65..99) runs Pet+7a0 as the perfume does, on
// the cat and on the mature companion beside it. The mist's own update (100012f0) adds the
// romance step after each hit: a 40% roll on the mist, then learning the first other pet
// (+764) and a 35% roll for Pet+59c(peer, 1). Two sprays are observed.
test('original writable Pouncer is sprayed with the Love Potion beside Jeep and keeps the raised breeding drive',context=>observe(context,async owners=>{
 const {actor,companionActor}=owners,rig=await sprayRig(owners,'Love Potion Bottle');
 try{
  const bias=rig.adjective(rig.bottle,17);assert.ok(bias>=65&&bias<100,'the bottle publishes adjective 17 in 65..99');assert.equal(rig.adjective(rig.bottle,18),-1);
  assert.deepEqual([rig.mist.execution.field3c70,rig.mist.execution.field3c74],[-40,-20]);
  assert.ok(rig.brain(actor,8)>=30&&rig.brain(companionActor,8)>=30,'both cats are mature');
  rig.spray('love',()=>false,2);
  const name=p=>p===actor?'test':p===companionActor?'companion':'other';
  context.diagnostic(JSON.stringify({bias,draws:rig.draws,romance:rig.romance.map(r=>({updates:r.updates.map(name),before:[...r.before].map(([p,v])=>[name(p),v]),after:[...r.after].map(([p,v])=>[name(p),v])})),events:rig.events.map(e=>({id:e.id,pet:name(e.pet),before:e.before,after:e.after,goals:e.goals}))}));
  const hit=rig.hits()[0],mate=rig.events.find(e=>e.id===14&&e.pet===companionActor);
  assert.ok(hit,'the mist pushes Event 14 (bottle, cursor) on the cat');
  assert.equal(hit.after[6],Math.max(hit.before[6],bias),'Pet+7a0 raises breeding drive to at least the bottle adjective 17');
  assert.ok(hit.goals.some(([id,priority])=>id===24&&priority===99),'goal 24 is added at priority 99');
  if(mate)assert.equal(mate.after[6],Math.max(mate.before[6],bias),'the companion it also covers gets the same raise');
  // Each hit with another pet in the room rolls the mist's 40% chance inside the mist update.
  const pushed=rig.events.filter(e=>e.id===14).length;
  assert.ok(rig.draws.length>=pushed,'each hit rolls the romance chance');
  const state=saved(owners,rig);assert.ok(state[6]>=bias,'the saved breeding drive keeps the raise');
 }finally{rig.restore();}
},{launchDay:LAUNCH_DAY,familyMode:2,companionName:'Jeep'}));
