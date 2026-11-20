import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeAdoptionBallConstruction,nativeAdoptionBallKind,nativeAdoptionBallHostKind,nativeAdoptionBallHeadOffset} from '../../web/petz/native-adoption-ball-construction.js';
import {createNativeAdoptionBallInitialization} from '../../web/petz/native-adoption-ball-initialization.js';
import {createNativeToyClassOverrides,isNativeToyClassOverride} from '../../web/petz/native-toy-class-overrides.js';
import {createNativeToyModuleEventSound,isNativeToyModuleEventSoundTable} from '../../web/petz/native-toy-module-event-sound.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-toy-resource-inventory.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {runAlley} from './native-lnz-heap.test.mjs';
import {createNativeToyResourcesFromPayload} from '../../web/petz/native-toy-resources.js';
import {createNativeStarterToyModulePlatform} from '../../web/petz/native-starter-toy-module-platform.js';
import {createNativeStarterToyFactory} from '../../web/petz/native-starter-toy-factory.js';
import {createNativeDownloadRegistry} from '../../web/petz/native-download-registry.js';
import {createBorrowedNativeResourceLibrary} from '../../web/petz/native-resource-library.js';
import {createNativeToySpawn} from '../../web/petz/native-toy-spawn.js';
import {createNativeModuleUnloading} from '../../web/petz/native-module-unloading.js';
import {isNativeRagdollFilmstripTable} from '../../web/petz/native-toy-ragdoll.js';
import {createNativeLightFrameHost} from '../../web/petz/native-light-frame-host.js';
import {createNativeToySceneMembership} from '../../web/petz/native-toy-scene-membership.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';

const MODULES={'Chewy Sneaker':['chew',0x3c74,0x3c68],'Leprechaun':['chew',0x3c74,0x3c68],'Wool Chew Doll':['chew',0x3c74,0x3c68],'Green Flying Disk':['toss',0x3ccc,0x3cc0],'Yellow Flying Disk':['toss',0x3ccc,0x3cc0],'Beach Ball':['beach',0x3c84,0x3c78],'Scarecrow Ragdoll':['ragdoll',0x3c74,0x3c68],'Unicorn':['ragdoll',0x3c74,0x3c68]};
const property=(actor,index)=>actor.execution[`field${(0x3ac4+index*4).toString(16)}`];
function construct(name){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},[kind,size]=MODULES[name];
 const module=NATIVE_TOY_RESOURCE_INVENTORY.find(row=>row.container===`Toyz/${name}.toy`);
 const actor=createNativeAdoptionBallConstruction(world).construct(world.allocateNativePetConstruction(size),kind,module);
 const data=()=>{const b=heap.bytes(actor);return new DataView(b.buffer,b.byteOffset,b.length);};
 return{heap,world,actor,s:actor.execution,module,data};
}

test('Sprite_Chew, Sprite_Toss and Beach Ball construct their own layouts and module tables',()=>{
 for(const [name,[kind,size,head]] of Object.entries(MODULES)){
  const {actor,s,module,heap,data}=construct(name);
  assert.equal(heap.bytes(actor).length,size,name);
  assert.equal(nativeAdoptionBallKind(s.field0),kind,name);assert.equal(nativeAdoptionBallHostKind(s.field3430.field0),kind,name);
  assert.equal(s.field0.module,module,name);assert.equal(nativeAdoptionBallHeadOffset(s.field0),head,name);
  assert.equal(s[`field${head.toString(16)}`].field0.module,module,name);
  for(const offset of [0x365c,0x365d,0x365e,0x3660])assert.equal(data().getUint8(offset),1,name);
  if(kind==='toss'){
   // 4a5060 leaves +366c and clears the flight fields and the +3c7d group name.
   assert.notEqual(s.field366c,5);assert.deepEqual([0x3c68,0x3c6c,0x3c70,0x3c74,0x3c78,0x3c7c,0x3c7d].map(o=>data().getUint8(o)),[0,0,0,0,0,0,0]);
  }else assert.equal(s.field366c,5,name);
  if(kind==='beach')assert.deepEqual([data().getUint8(0x3c68),s.field3c70,s.field3c74],[1,0,0]);
 }
 assert.throws(()=>createNativeAdoptionBallConstruction({}).construct(new Uint8Array(4),'chew',{container:'Toyz/Catz Plush.toy'}),/original module/);
});

test('module +2e4 rows: constants in order, one draw per random row, nothing when the first argument is false',()=>{
 const expected={
  'Chewy Sneaker':[[2,7,0],[6,3,0],[7,10,0],[8,35,11],[9,35,11],[10,50,5],[11,65,11],[19,90,11],[23,35,11],[24,35,11],[26,20,11]],
  'Leprechaun':[[2,7,0],[6,3,0],[7,9,0],[8,35,11],[9,35,11],[10,60,5],[11,65,11],[19,90,11],[23,15,11],[24,35,11],[26,30,11]],
  'Wool Chew Doll':[[2,7,0],[6,0,0],[7,10,0],[8,35,11],[9,35,11],[10,28,5],[11,65,11],[19,90,11],[23,15,11],[24,35,11],[26,15,11]],
  'Green Flying Disk':[[2,34,0],[6,3,0],[7,8,0],[8,40,11],[9,75,11],[10,18,5],[19,55,11],[25,90,11],[26,35,11],[34,90,11]],
  'Yellow Flying Disk':[[2,34,0],[6,4,0],[7,8,0],[8,40,11],[9,75,11],[10,18,5],[19,55,11],[25,90,11],[26,35,11],[34,90,11]],
  'Beach Ball':[[2,1,0],[6,0,0],[7,8,0],[8,100,0],[9,15,11],[10,10,0],[19,45,11],[23,45,11],[25,90,11],[26,90,11],[27,90,11],[35,90,11],[21,30,0]],
  'Scarecrow Ragdoll':[[2,7,0],[6,3,0],[7,9,0],[8,35,11],[9,35,11],[10,60,5],[11,65,11],[19,90,11],[23,15,11],[24,35,11],[26,30,11]],
  'Unicorn':[[2,7,0],[6,3,0],[7,9,0],[8,35,11],[9,35,11],[10,60,5],[11,65,11],[19,90,11],[23,15,11],[24,35,11],[26,30,11]]};
 for(const [name,rows] of Object.entries(expected)){
  const {world,actor,s}=construct(name),rolls=[];let next=1234;
  world.nextRandom=()=>{next=(next*1103515245+12345)&0x7fff;rolls.push(next);return next;};
  const api=createNativeAdoptionBallInitialization(world);
  const before=property(actor,2);api.invoke(actor,s.field0,0x2e4,0,0);assert.equal(rolls.length,0,name);assert.equal(property(actor,2),before,name);
  api.invoke(actor,s.field0,0x2e4,1,0);let draw=0;
  for(const [index,base,divisor] of rows)assert.equal(property(actor,index),divisor?(rolls[draw++]>>2)%divisor+base:base,`${name} adjective ${index}`);
  assert.equal(draw,rolls.length,name);
 }
});

// Stub receivers record each virtual; +2a4 records [frame offset, id, loop, volume, pan, frequency].
function soundFixture(container,{rolls=[],type=0}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),events=[],frames=[];
 const actor=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x3ccc),'alpo'),table=Object.freeze({module:{container},rva:0x24ac});actor.execution.field0=table;
 const area={field0:{address:0x7100}},queue=[...rolls];
 const world={...heap.hostServices,global66a820:area,
  getNativeAlpoEventSoundStackBytes:(_a,size)=>{const bytes=new Uint8Array(size);frames.push(bytes);events.push(['frame',size]);return bytes;},
  nextRandom:()=>{events.push(['rand']);return queue.shift()??0;},
  invokeNativeAlpoEventSoundAreaVirtual:(_a,_t,slot,point)=>{events.push(['area',slot,point.field0,point.field4]);return type;},
  invokeNativeFamilyRoomBackgroundSoundBase:()=>{}};
 const invoke=(a,t,slot,...args)=>{
  if(slot===0x2a4){const [out,...rest]=args,offset=heap.bytes(out).byteOffset-frames.at(-1).byteOffset;events.push(['sound',offset,...rest]);return out;}
  if(slot===0x34){args[0].field0=11;args[0].field4=22;events.push(['point']);return args[0];}
  events.push(['virtual',slot]);
 };
 return{heap,world,actor,table,events,api:createNativeToyModuleEventSound(world,invoke)};
}
test('chew and disk module +2a8 bodies; Beach Ball reuses the Soccer body',()=>{
 for(const name of ['Chewy Sneaker','Leprechaun','Wool Chew Doll','Green Flying Disk','Yellow Flying Disk','Beach Ball'])assert.equal(isNativeToyModuleEventSoundTable({module:{container:`Toyz/${name}.toy`}}),true);
 const run=(name,event,options)=>{const f=soundFixture(`Toyz/${name}.toy`,options);f.api.handle(f.actor,f.table,event,-1);assert.equal(f.heap.stackDiagnostics().frames,0);return f.events;};
 assert.deepEqual(run('Chewy Sneaker',0,{rolls:[4*3]}),[['frame',0x28],['rand'],['sound',0x14,3,0,100,0,0]]);
 assert.deepEqual(run('Chewy Sneaker',5,{rolls:[4*3]}),[['frame',0x28],['rand'],['sound',0,1,0,100,0,0]]);
 assert.deepEqual(run('Leprechaun',0,{rolls:[4*13]}),[['frame',0x14],['rand'],['sound',0,5,0,100,0,0]]);
 assert.deepEqual(run('Wool Chew Doll',5,{rolls:[4*13]}),[['frame',0x14],['rand'],['sound',0,1,0,100,0,0]]);
 // Disk: pick-up plays fixed id3; a throw plays 4 or 5; landing sounds only on area type3.
 assert.deepEqual(run('Green Flying Disk',0),[['frame',0x44],['sound',0x30,3,0,100,0,0]]);
 assert.deepEqual(run('Yellow Flying Disk',6,{rolls:[4*7]}),[['frame',0x44],['rand'],['sound',8,5,0,100,0,0]]);
 assert.deepEqual(run('Green Flying Disk',1,{type:3,rolls:[4*5]}),[['frame',0x44],['virtual',0x2ac],['point'],['area',0xb8,11,22],['rand'],['sound',0x10,2,0,100,0,0]]);
 assert.deepEqual(run('Green Flying Disk',1,{type:1}),[['frame',0x44],['virtual',0x2ac],['point'],['area',0xb8,11,22]]);
 assert.deepEqual(run('Beach Ball',2,{rolls:[4*3]}),[['frame',0x28],['rand'],['sound',0x14,1,0,100,0,0]]);
 // Scarecrow Ragdoll: fixed ids 0 (pick-up), 1 after the surface sound (1, 4) and 2 (2, 5); Unicorn rand%2+1 for 0 and 2.
 for(const name of ['Scarecrow Ragdoll','Unicorn'])assert.equal(isNativeToyModuleEventSoundTable({module:{container:`Toyz/${name}.toy`}}),true);
 assert.deepEqual(run('Scarecrow Ragdoll',0),[['frame',0x3c],['sound',0x14,0,0,100,0,0]]);
 assert.deepEqual(run('Scarecrow Ragdoll',4),[['frame',0x3c],['virtual',0x2ac],['sound',0,1,0,100,0,0]]);
 assert.deepEqual(run('Scarecrow Ragdoll',5),[['frame',0x3c],['sound',0x28,2,0,100,0,0]]);
 assert.deepEqual(run('Unicorn',2,{rolls:[4*3]}),[['frame',0x28],['rand'],['sound',0x14,2,0,100,0,0]]);
 assert.deepEqual(run('Unicorn',1),[['frame',0x28],['virtual',0x2ac],['sound',0,0,0,100,0,0]]);
});

// Behavior fixture: class bodies run for real; Alpo leaves (+38 draw point, +1f8 filmstrip
// refresh, +2a8 foley, +21c holder) are recorded through the host interception hook.
function behavior(name,{rolls=[],screen=[0,0,640,480],film={field90:0,field98:0}}={}){
 const f=construct(name),{world,actor,s}=f,events=[],queue=[...rolls];
 const api=createNativeToyClassOverrides(world,()=>{});
 const shell={field2ac:{field0:screen[0],field4:screen[1],field8:screen[2],fieldc:screen[3]},field2f8:0,field2fc:0,field300:0,field304:0};
 Object.assign(world,{getShlGlobals:()=>shell,global66a338:{cursor:true},
  nextRandom:()=>{events.push(['rand']);return queue.shift()??0;},
  releaseNativeToy4ebb50:(a,dropped,resting)=>{assert.equal(a,actor);events.push(['release',dropped,resting]);},
  runNativeToyAlpoUpdate:a=>{assert.equal(a,actor);events.push(['alpo']);},
  selectNativeToyFilmstrip4351a0:(_film,name)=>events.push(['select',name]),
  resetNativeToyFilmstrip435b00:(_film,value)=>events.push(['reset',value]),
  notifyNativeToyEvent4cefd0:(event,first,second,excluded)=>events.push(['notify',event,first===actor,second,excluded]),
  invokeNativeToyClassVirtual:(a,table,slot,...args)=>{
   if([0x2ec,0x2c8,0x164,0x170,0x174,0x190,0x18c,0x34,0x28].includes(slot))return api.virtual(a,table,slot,...args);
   if(slot===0x38){events.push(['draw',args[1],args[2]]);[s.field140,s.field144,s.field148,s.field14c]=[args[1]-5,args[2]-5,args[1]+5,args[2]+5];args[0].field0=args[1];args[0].field4=args[2];return args[0];}
   if(slot===0x21c)return null;
   events.push(['virtual',slot,...args]);
  }});
 s.field3c24={field114:film};
 return{...f,api,events,shell};
}
test('Sprite_Chew SetUsed495aa0 queues UsedA and foley5 only after the current sequence',()=>{
 const busy=behavior('Leprechaun',{film:{field90:3,field98:1}});
 assert.equal(isNativeToyClassOverride(busy.s.field0,0x274),true);busy.api.virtual(busy.actor,busy.s.field0,0x274,{});assert.deepEqual(busy.events,[]);
 const done=behavior('Leprechaun');done.api.virtual(done.actor,done.s.field0,0x274,{});
 assert.deepEqual(done.events,[['select','UsedA'],['virtual',0x2a8,5,-1]]);
});
test('Sprite_Toss SetFlyingLoop4a5890 and the slow drop',()=>{
 const f=behavior('Green Flying Disk',{rolls:[0,4*2]}),group=()=>Buffer.from(f.heap.bytes(f.actor,0x3c7d,6)).toString('latin1').split('\0')[0];
 f.api.setFlyingLoop(f.actor,1);assert.equal(group(),'UsedB');assert.deepEqual(f.events,[]);
 f.api.setFlyingLoop(f.actor,0);assert.equal(group(),'UsedA');f.api.setFlyingLoop(f.actor,0);assert.equal(group(),'UsedB');
 const slow=behavior('Yellow Flying Disk');slow.data().setFloat64(0x3bd0,29.5,true);
 slow.api.droppedToss(slow.actor,'D','R');assert.deepEqual(slow.events,[['release','D','R']]);
 assert.deepEqual([slow.data().getUint8(0x3665),slow.data().getUint8(0x3669)],[1,1]);
});
test('a fast Sprite_Toss release throws for 1..8 passes chosen by the last mouse step',()=>{
 for(const [step,passes] of [[0,0],[40,1],[30+25*3,4],[1000,8]]){
  const f=behavior('Green Flying Disk');f.data().setFloat64(0x3bd0,30,true);f.shell.field300=step;f.s.field3c68=7;
  f.api.droppedToss(f.actor,0,0);
  assert.deepEqual([f.s.field3c6c,f.s.field3c68,f.s.field3c70,f.s.field3c74,f.s.field3c78,f.data().getUint8(0x3c7c)],[passes,0,0,0,0,0],`step ${step}`);
  assert.equal(f.data().getFloat64(0x3bd0,true),passes*2+20);
  assert.deepEqual([f.data().getUint8(0x3665),f.data().getUint8(0x3669)],[0,0]);
  assert.deepEqual(f.events,[['reset',0],['select','UsedB'],['notify',5,true,f.s.field3c48,0]]);
 }
});
test('Sprite_Toss RunUpdate4a5240 flies, then re-enters from the side it left and lands on the last pass',()=>{
 const f=behavior('Green Flying Disk',{rolls:[4*1],film:{field90:1,field98:0}}),{s,data,actor,api}=f;
 [s.field140,s.field144,s.field148,s.field14c]=[95,95,105,105];data().setUint8(0x3669,0);s.field3c6c=1;s.field3c68=2;data().setFloat64(0x3bd8,0,true);
 api.runUpdate(actor,'toss');
 // speed (1*2+20) along direction0 moves +22 in x; rand%3+2-1 = 2 falls 2 pixels; first update plays throw foley6 and notifies.
 assert.deepEqual(f.events,[['alpo'],['draw',122,100],['rand'],['draw',122,102],['virtual',0x2a8,6,-1],['notify',5,true,f.world.global66a338,0],['virtual',0x1f8]]);
 assert.deepEqual([s.field3c74,s.field3c78,data().getFloat64(0x3bd0,true)],[1,1,22]);
 // Off the right edge: SetFlyingLoop(0) draws, the height draw lands in [h/4,3h/4]; the last pass sets landing.
 const off=behavior('Green Flying Disk',{rolls:[4*1,0,4*50,0],screen:[0,0,640,480],film:{field90:1,field98:0}});
 [off.s.field140,off.s.field144,off.s.field148,off.s.field14c]=[700,200,710,210];off.data().setUint8(0x3669,0);off.s.field3c6c=1;off.s.field3c78=1;off.data().setFloat64(0x3bd8,0,true);
 off.world.global66a820={field0:NATIVE_AREA_TABLES.root};
 off.api.runUpdate(off.actor,'toss');
 assert.equal(off.data().getFloat64(0x3bd8,true),Math.PI);
 assert.deepEqual([off.s.field3c6c,off.s.field3c70,off.s.field3c74,off.s.field3c78,off.data().getUint8(0x3c7c)],[0,14,10,0,1]);
 const draws=off.events.filter(e=>e[0]==='draw');assert.equal(draws.at(-1)[1],640+5+2);assert.ok(draws.at(-1)[2]>=120&&draws.at(-1)[2]<=360);
 assert.equal(off.heap.stackDiagnostics().frames,0);
});
test('Beach Ball release and RunUpdate: max(sector,3) leaves only the G/H rolling groups',()=>{
 const f=behavior('Beach Ball'),{s,data,actor,api}=f;
 assert.equal(isNativeToyClassOverride(s.field0,0x19c),true);
 for(const [direction,sector] of [[-Math.PI/2,3],[0,3],[Math.PI/2,3],[Math.PI,4]]){data().setFloat64(0x3bd8,direction,true);data().setFloat64(0x3bd0,0,true);
  api.droppedBeach(actor,0,0);assert.deepEqual([s.field3c70,s.field3c74,property(actor,10)],[0,sector,10]);}
 assert.deepEqual(f.events.filter(e=>e[0]!=='release'),[]);
 data().setFloat64(0x3bd0,25,true);api.droppedBeach(actor,0,0);assert.deepEqual([s.field3c70,property(actor,10)],[2,20]);
 const roll=behavior('Beach Ball');roll.data().setFloat64(0x3bd0,12,true);roll.data().setFloat64(0x3bd8,-2,true);
 roll.s.field3b64={field0:NATIVE_AREA_TABLES.root};roll.s.field3c74=3;roll.s.field3c70=1;
 roll.api.runUpdate(roll.actor,'beach');
 assert.deepEqual(roll.events,[['alpo'],['select','UsedH'],['virtual',0x1f8]]);assert.equal(property(roll.actor,10),10);assert.equal(roll.s.field3c70,2);
 const rest=behavior('Beach Ball',{film:{field90:2,field98:1}});rest.data().setUint8(0x3c68,0);rest.api.runUpdate(rest.actor,'beach');
 assert.deepEqual(rest.events,[['alpo'],['reset',0],['virtual',0x1f8]]);
});
test('a disk resting on the floor (physical) only runs the Alpo update and its filmstrip refresh',()=>{
 const f=behavior('Yellow Flying Disk');f.api.runUpdate(f.actor,'toss');
 assert.deepEqual(f.events,[['alpo'],['virtual',0x1f8]]);
 const chew=behavior('Wool Chew Doll');chew.api.runUpdate(chew.actor,'chew'); //ToySprite58bd00
 assert.deepEqual(chew.events,[['alpo'],['virtual',0x1f8]]);
});

// Ragdoll fixture: the pickup, release and removal bodies run for real against recorded leaves.
function ragdoll(name,options){
 const f=behavior(name,options),{world,events,s}=f;
 Object.assign(world,{notifyNativeToyPickup:(event,first,second)=>events.push(['notify',event,first===f.actor,second]),
  resetNativeToyPickupFilmstrip:(_film,value)=>events.push(['reset',value]),selectNativeToyPickupFilmstrip:(film,group)=>events.push(['select',group,film===s.field3c60?'away':'main']),
  selectNativeToyFilmstrip4351a0:(film,group)=>events.push(['select',group,film===s.field3c60?'away':'main']),
  dispatchNativeAlpoDrawPoint:(_a,_t,slot,...args)=>events.push(['draw-point',slot,...args])});
 s.flag3666=1;s.field3ad8=-1;s.field3ad4=-1;s.field3654=0;s.field3c60={away:true};
 return f;
}
test('Scarecrow Ragdoll and Unicorn +198/+19c play their own groups; the Unicorn picks a drop pair with rand2(0,1)',()=>{
 const scare=ragdoll('Scarecrow Ragdoll');
 for(const slot of [0x40,0x198,0x19c,0x200,0x274])assert.equal(isNativeToyClassOverride(scare.s.field0,slot),true);
 scare.api.virtual(scare.actor,scare.s.field0,0x198,0);
 assert.deepEqual(scare.events,[['virtual',0x2a8,0,-1],['notify',2,true,scare.s.field3c38],['reset',1],['select','ScarecrowGrabbedStill','main'],['virtual',0x1f8]]);
 scare.events.length=0;scare.api.virtual(scare.actor,scare.s.field0,0x19c,0,'Mine');
 assert.deepEqual(scare.events,[['virtual',0x2a8,1,-1],['notify',3,true,scare.s.field3c48],['reset',0],['select','ScarecrowDropAnim','main'],['select','Mine','main']]);
 for(const [roll,pair] of [[0,['unicornDropBanim','unicornRestBstill']],[4,['unicornDropanim','unicornReststill']]]){
  const uni=ragdoll('Unicorn',{rolls:[roll]});uni.api.virtual(uni.actor,uni.s.field0,0x19c,0,0);
  assert.deepEqual(uni.events,[['virtual',0x2a8,1,-1],['notify',3,true,uni.s.field3c48],['reset',0],['rand'],['select',pair[0],'main'],['select',pair[1],'main']]);
 }
 // Without animation (+18c(5) not -1) the release calls +208 and draws no rand.
 const still=ragdoll('Unicorn');still.s.field3ad8=0;still.api.virtual(still.actor,still.s.field0,0x19c,0,0);
 assert.deepEqual(still.events,[['virtual',0x2a8,1,-1],['notify',3,true,still.s.field3c48],['virtual',0x208]]);
});
test('ragdoll +40 recentres the draw rectangle on the point and returns the point unchanged',()=>{
 for(const name of ['Scarecrow Ragdoll','Unicorn']){
  const f=ragdoll(name),{s,api,actor}=f;[s.field140,s.field144,s.field148,s.field14c]=[10,20,30,40];s.flag3bcc=0;
  const out={};assert.equal(api.virtual(actor,s.field0,0x40,out,100,50),out);assert.deepEqual([out.field0,out.field4],[100,50]);
  assert.deepEqual([s.field140,s.field144,s.field148,s.field14c],[90,40,110,60]);
  // Scarecrow stores through +2c 4a8040 (moved flag, +4c, +208); Unicorn writes the fields itself.
  assert.deepEqual(f.events,name==='Unicorn'?[['virtual',0x4c,1]]:[['draw-point',0x4c,1],['draw-point',0x208],['virtual',0x4c,1]],name);
  assert.equal(s.flag3bcc,name==='Unicorn'?0:1,name);
 }
 // The shared toy update dispatcher routes the module +40 too.
 const routed=ragdoll('Scarecrow Ragdoll');[routed.s.field140,routed.s.field144,routed.s.field148,routed.s.field14c]=[0,0,10,10];
 createNativeToyUpdateVirtuals(routed.world)(routed.actor,routed.s.field0,0x40,{},5,15);assert.deepEqual([routed.s.field144,routed.s.field14c],[10,20]);
 // The Alpo grab path reaches the module +40 through the light frame host.
 const held=ragdoll('Scarecrow Ragdoll');[held.s.field140,held.s.field144,held.s.field148,held.s.field14c]=[0,0,10,10];
 held.world.invokeUnknownNativeLightFrameVirtual=()=>assert.fail('module +40 must not fall back');
 createNativeLightFrameHost(held.world).invoke(held.actor,held.s.field0,0x40,{},25,25);assert.deepEqual([held.s.field140,held.s.field148],[20,30]);
});
test('ragdoll +200: Scarecrow keeps its groups; the ungrabbed Unicorn retains AwayA and restores its world resting frame',()=>{
 const uni=ragdoll('Unicorn'),{s}=uni;uni.world.invokeNativeToyAlpoRemoved=()=>uni.events.push(['alpo-removed']);s.field3c2c={fieldc:{}};
 uni.api.virtual(uni.actor,s.field0,0x200,{},0,0);
 assert.deepEqual(uni.events,[['alpo-removed'],['reset',0],['select','AwayA','away'],['select','unicornReststill','main']]);
 // Scene removal reaches the same module body.
 uni.events.length=0;createNativeToySceneMembership(uni.world).removedBall(uni.actor,{},0,0);assert.deepEqual(uni.events.slice(-2),[['select','AwayA','away'],['select','unicornReststill','main']]);
 const grabbed=ragdoll('Unicorn');grabbed.world.invokeNativeToyAlpoRemoved=()=>{};grabbed.s.field3c2c={fieldc:{}};grabbed.s.field3320={pet:true};
 grabbed.world.invokeNativeToyClassVirtual=(a,table,slot,...args)=>slot===0x21c?grabbed.s.field3c2c.fieldc:slot===0x18c?grabbed.api.virtual(a,table,slot,...args):grabbed.events.push(['virtual',slot]);
 grabbed.api.virtual(grabbed.actor,grabbed.s.field0,0x200,{},0,0);
 assert.deepEqual(grabbed.events,[['reset',0],['select','unicornGrabstill','main']]);
 const scare=ragdoll('Scarecrow Ragdoll');scare.world.invokeNativeToyAlpoRemoved=()=>{};scare.s.field3c2c={fieldc:{}};
 scare.world.invokeNativeToySceneVirtual=(_a,_t,slot)=>slot===0x21c?null:assert.fail(`slot ${slot}`);
 scare.api.virtual(scare.actor,scare.s.field0,0x200,{},0,0);
 assert.deepEqual(scare.events,[['reset',0],['select','ScarecrowRestingStill','main']]);
});
test('spawned standard balls and Yarn Ball route +19c to ToySprite release4ebb50 instead of the unknown boundary',()=>{
 for(const [name,kind,size] of [['Rubber Star Ball','star',0x3c7c],['Tennis Ball','star',0x3c7c],['Yarn Ball','yarn',0x3cdc]]){
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),events=[];
  const world={...heap.hostServices,invokeUnknownNativeSpawnedToyVirtual:(_a,_t,slot)=>assert.fail(`unknown slot 0x${slot.toString(16)}`),
   notifyNativeToyPickup:event=>events.push(['notify',event]),resetNativeToyPickupFilmstrip:(_f,value)=>events.push(['reset',value]),selectNativeToyPickupFilmstrip:(_f,group)=>events.push(['select',group])};
  const module=NATIVE_TOY_RESOURCE_INVENTORY.find(row=>row.container===`Toyz/${name}.toy`),actor=createNativeAdoptionBallConstruction(world).construct(world.allocateNativePetConstruction(size),kind,module),s=actor.execution;
  const b=heap.bytes(actor);new DataView(b.buffer,b.byteOffset,b.length).setFloat64(0x3bd0,40,true); //a throw: event5 only, no foley
  s.flag3666=1;s.field3ad8=-1;s.field3c24={};
  createNativeToySpawn(world,heap).toyVirtual(actor,s.field0,0x19c,0,'Mine');
  assert.deepEqual(events,[['notify',5],['reset',0],['select','DroppedA'],['select','Mine']],name);
 }
});

test('Chewy Sneaker, Leprechaun, Wool Chew Doll, both Flying Disks, Beach Ball, Scarecrow Ragdoll and Unicorn spawn by \\Resource\\Toyz path, complete InitToy and balance module references',context=>runAlley(context,true,true,async({world,heap,provider,libraries,shell})=>{
 const root=fileURLToPath(new URL('../..',import.meta.url));
 const packet=spawnSync(`${root}/.venv/Scripts/python.exe`,['-c','import json;from server.petz.import_assets import load_project_assets;from server.petz.native_toy_resources import native_toy_resource_packet;print(json.dumps(native_toy_resource_packet(load_project_assets())))'],{cwd:root,encoding:'utf8',maxBuffer:32*1024*1024});assert.equal(packet.status,0,packet.stderr);
 const toys=await createNativeToyResourcesFromPayload({payload:JSON.parse(packet.stdout),moduleRegistry:provider.moduleRegistry});
 world.global66a348=null;world.global66a34c=0;world.global66a350=0;
 const factory=createNativeStarterToyFactory(world,heap),platform=createNativeStarterToyModulePlatform({provider:toys,factory,resourceRoot:Buffer.from(shell.field38.subarray(0,shell.field38.indexOf(0))).toString('latin1')+'\\Resource'});
 Object.assign(world,platform.hostServices,factory.hostServices);
 const automatic=[];const scratch=(_actor,size)=>{const raw=heap.registerStackStorage(new Uint8Array(size).fill(0xa5));automatic.push(raw);return raw;};
 world.getNativeStarterToyAssetsScratch=scratch;world.getNativeEdibleInitializationScratch=scratch;
 const registry=createNativeDownloadRegistry(world,heap),spawner=createNativeToySpawn(world,heap);
 for(const [name,[kind]] of Object.entries(MODULES)){
  const module=toys.modules.find(m=>m.container===`Toyz/${name}.toy`),path=`\\Resource\\Toyz\\${name}.toy`,library=libraries.clone(createBorrowedNativeResourceLibrary([module]));
  registry.getToyLoadInfo(module,path,library);
  const before=platform.diagnostics().outstandingModules,toy=spawner.spawn(path),s=toy.execution,table=s.field0;
  assert.equal(table.module,module);assert.equal(nativeAdoptionBallKind(table),kind);assert.equal(platform.diagnostics().outstandingModules,before+1);
  try{spawner.toyVirtual(toy,table,0x2d8,1,0);}finally{automatic.reverse().forEach(raw=>heap.releaseStackStorage(raw));automatic.length=0;}
  assert.equal(s.field3c60.field110,1,name);assert.equal(toys.diagnostics().outstandingLoads,0,name);
  assert.equal(isNativeRagdollFilmstripTable(s.field3c24.field0)&&isNativeRagdollFilmstripTable(s.field3c60.field0),kind==='ragdoll',name);
  assert.equal(spawner.toyVirtual(toy,table,0x18c,7),{chew:{'Leprechaun':9}[name]??10,toss:8,beach:8,ragdoll:9}[kind],name);
  const queue={field0:world.allocateNativePetConstruction(0),field4:0,field8:0};world.getNativeResourceLibraryModuleQueue=()=>queue;
  spawner.toyVirtual(toy,table,0,1);assert.equal(queue.field4,1,name);
  createNativeModuleUnloading(world).flush();
  assert.equal(platform.diagnostics().outstandingModules,before,`${name} retires its module library`);
 }
}));
