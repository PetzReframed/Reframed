import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativePetStateLocomotion} from '../../web/petz/native-pet-state-locomotion.js';
import {createNativeFamilyRoomBackground} from '../../web/petz/native-family-room-background.js';
import {createNativeFamilyRoomBackgroundPhases} from '../../web/petz/native-family-room-background-phases.js';
import {createNativeFamilyRoomBackgroundDestruction} from '../../web/petz/native-family-room-background-destruction.js';
import {nativeFamilyRoomTables,NATIVE_FAMILY_ROOM_MODULE_SHA256} from '../../web/petz/native-family-room-construction.js';
import {createNativeFilmstripLoading,initializeNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';
import {createNativePetEventInsertion,nativePetEventRow} from '../../web/petz/native-pet-event-insertion.js';
import {authoredNativeFilmstripGroups} from './authored-native-filmstrip.js';
function fixture(kind='background',size=0x3c9c){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,mapNativeLoadInfoId:n=>n},module={container:'Area/Family Room.env',sha256:NATIVE_FAMILY_ROOM_MODULE_SHA256};
 const target=createNativeFamilyRoomBackground(world).construct(world.allocateNativePetConstruction(size),module,kind);
 return{heap,world,target,api:createNativePetStateLocomotion(world)};
}
for(const[kind,size]of[['background',0x3c9c],['foreground',0x3c74],['weather',0x3c94],['fire',0x3c6c]])test(`canonical Family Room ${kind} locomotion GetSpeed reads the live native double`,()=>{
 const f=fixture(kind,size),b=f.heap.bytes(f.target),d=new DataView(b.buffer,b.byteOffset,b.byteLength);
 for(const value of[0,-0,-2.5,13.75,Infinity,-Infinity,NaN]){d.setFloat64(0x3bd0,value,true);assert.equal(f.api.invoke(f.target,f.target.execution.field0,0x27c),value);}
 assert.throws(()=>f.api.invoke(f.target,{...f.target.execution.field0},0x27c),/invokeUnknownNativePetLocomotionVirtual/);
 assert.throws(()=>f.api.invoke(f.target,f.target.execution.field0,0x950),/invokeUnknownNativePetLocomotionVirtual/);
});
test('actual locomotion continuation reads fireplace target speed then takes its normal early completion',()=>{
 const f=fixture(),pet=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x4be4),'pet'),s=pet.execution,calls=[];
 Object.assign(s,{field0:{address:0x5b88c0},field3dd4:f.target,field3d50:{field0:{address:0x5bf1ec},field14:[{field44:91,field78:1}]},field3d90:10,field3d94:20,flag3d71:1,field3db0:-1});
 f.world.getShell=()=>({flag2b:1,field2ac:{left:0,top:0,right:100,bottom:100}});f.world.nextRandom=()=>396;f.world.getNativePetLocomotionStackBytes=n=>new Uint8Array(n);
 f.world.invokeNativePetLocomotionStateVirtual=(a,t,slot,...args)=>{calls.push(slot);
  if(slot===0x27c){assert.equal(a,f.target);return f.api.invoke(a,t,slot,...args);}
  if(slot===0x318)return Object.assign(args[0],{field0:30,field4:40});
  if(slot===0x4a0){args[0].field0=1;return 0;}
  if(slot===0x328)return Object.assign(args[0],{field0:20,field4:20,field8:50,fieldc:50});
  if(slot===0x550)return 1;
  return 0;
 };
 f.api.execute(pet,1,0);assert.equal(calls.filter(s=>s===0x27c).length,1);assert.equal(calls.at(-1),0x550);assert.equal(s.field3dd4,f.target);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('authored Family Room fireplace switch queues native pet events from the decoded knob bounds',()=>{
 const {heap,world,target}=fixture(),s=target.execution,module=s.field0.module;
 const sprite=authoredNativeFilmstripGroups([
  ['FireA',[{left:-8,top:-8,width:24,height:24}]],
  ['KnobA',[{left:4,top:6,width:5,height:3}]],
  ['BurnA',[{left:-8,top:-8,width:24,height:24}]],
 ]);
 const shell={flag18:0,flag2d:1,field38:'',field518:module,field528:[],field52c:0,field51c:[],field520:0,field368:100};
 const pet=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');
 Object.assign(pet.execution,{field0:{address:0x5b88c0},field3b64:{field0:nativeFamilyRoomTables(module).root}});
 const events=pet.execution.field4b48;
 Object.assign(events,{field0:world.allocateNativePetConstruction(1),field4:0,field8:0});
 Object.assign(world,{
  global66a088:{fieldc:null},global66a098:{fieldc:null},global66acf8:null,
  global66a85c:[target,pet],global66a860:2,global66a094:null,global66a810:{field4c:null,field50:0},
  getShlGlobals:()=>shell,nextRandom:()=>0,updateInitGasGuage(){},
  getNativeFilmstripStackBytes:n=>new Uint8Array(n),
  getNativeFamilyRoomBackgroundStackBytes:(_a,n)=>new Uint8Array(n),
  getNativeFamilyRoomPhaseStackBytes:(_a,n)=>new Uint8Array(n),
  getNativeFamilyRoomDestructionStackBytes:(_a,n)=>new Uint8Array(n),
  inputNativeFamilyRoomBase(){},writeNativeFamilyRoomBackgroundOption(){},
  resolveReferenceLinkHead:(actor,offset)=>actor.execution[`field${offset.toString(16)}`],
  findResource:(owner,name,type)=>{
   assert.equal(owner,module);assert.equal(name.toUpperCase(),'FAMILYROOM_FIRE');assert.equal(type.toUpperCase(),'SPR');
   return sprite;
  },
  sizeofResource:(_owner,bytes)=>bytes.length,loadResource:(_owner,bytes)=>bytes,lockResource:bytes=>bytes,freeResource(){},
 });
 initializeNativeFilmstripCache(world,heap);
 const loader=createNativeFilmstripLoading(world),film=loader.construct(world.allocateNativePetConstruction(0x150),null);
 assert.equal(loader.load(film,'\\Art\\Sprites\\Area\\FamilyRoom\\FamilyRoom_Fire.spr'),true);
 createNativeFilmstripFrames(world).select(film,0);
 Object.assign(s,{field3c24:film,field140:80,field144:140,field148:104,field14c:164,field3c38:null,flag18:0});
 createNativeFamilyRoomBackground(world).updateFireGeometry(target,1);
 assert.deepEqual([s.field3c60,s.field3c64,s.field3c68,s.field3c6c],[92,154,97,157]);

 // Observe the renderer endpoint while the default broadcaster and film selection run.
 const dirty=[];
 world.invokeNativeFamilyRoomBackgroundVirtual=(_actor,_table,slot,...args)=>{
  if(slot===0x21c)return null;
  if(slot===0x2a4||slot===0x2b8)return 0;
  assert.equal(slot,0x48);
  dirty.push(args[1]);
 };
 const phase=createNativeFamilyRoomBackgroundPhases(world);
 function update(x,y,down,previous){
  Object.assign(shell,{field2f8:x,field2fc:y,flag2da:down,flag2db:previous});
  phase.invokeHost(target,s.field3430.field0,0);
 }
 update(97,154,1,0); // The right edge lies outside the switch.
 assert.equal(events.field4,0);
 update(92,154,1,0);
 assert.equal(s.flag3c70,1);
 assert.equal(film.field114.field90,1);
 assert.equal(film.field114.words[0],2);
 assert.equal(events.field4,1);
 update(92,154,1,1);
 assert.equal(s.flag3c70,1);
 assert.equal(events.field4,1);
 update(92,154,0,1);
 update(92,154,1,0);
 assert.equal(s.flag3c70,0);
 assert.equal(shell.field514,10);
 assert.deepEqual(dirty,[1,1]);
 assert.equal(events.field4,2);
 const rows=Array.from({length:events.field4},(_,index)=>nativePetEventRow(events.field0,index));
 assert.deepEqual(rows.map(row=>[row.field4,heap.token(row.field8.fieldc),row.field18.fieldc]),
  [[17,heap.token(target),null],[18,heap.token(target),null]]);

 const insertion=createNativePetEventInsertion(world);
 for(const row of rows)insertion.destroy(row);
 const head=s.field3c90;
 assert.equal(head.field4,head);assert.equal(head.field8,head);
 world.freeNativePetConstruction(events.field0);
 world.freeNativePetConstruction(pet);
 world.global66a85c=[];world.global66a860=0;
 createNativeFamilyRoomBackgroundDestruction(world).deleteActor(target,1);
 assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});
});
