import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createWideSouthSeasWaveContact} from '../../web/petz/native-wide-south-seas-wave-contact.js';
import {NATIVE_BEACH_MODULE_SHA256} from '../../web/petz/native-beach-construction.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
import {createNativePetEventInsertion,nativePetEventRow} from '../../web/petz/native-pet-event-insertion.js';
import {createNativePetEventDispatch} from '../../web/petz/native-pet-event-dispatch.js';
import {createNativePetSocialObjects} from '../../web/petz/native-pet-social-objects.js';
import {NATIVE_UTILITY_SPRITE_VTABLES,NATIVE_UTILITY_SPRITE_VBTABLE} from '../../web/petz/native-pet-utility-sprites.js';
import {nativeKitchenPropKind} from '../../web/petz/native-kitchen-prop-tables.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=heap.hostServices.allocateNativePetConstruction;
 const module={container:'Area/Beach.env',sha256:NATIVE_BEACH_MODULE_SHA256},shell={field368:20,flag2d:1,field30:null};
 const area={field0:NATIVE_AREA_TABLES.root,field110:alloc(20),field114:0},world={...heap.hostServices,
  global66a820:area,global66a810:{field50:0},global66a338:{},restoredRoomSet:{'South Seas Island':true},getShlGlobals:()=>shell,
  wideSouthSeasWaveModule:()=>module,getRawMemoryErrorState:()=>({code:0}),
  // These boundaries isolate the native source's Alpo/Prop allocation and
  // reference lifetime from script execution and host simulation.
  constructNativeScriptSprite(){},destroyNativeAlpoScriptSprite(){},destroyNativeAlpoHost(){},
  resolveReferenceLinkHead:(a,offset)=>a.execution['field'+offset.toString(16)],
  nextRandom:()=>assert.fail('wave contact must not consume randomness')};
 const empty=createNativeActorStorage(heap,alloc(0x3c6c),'utility'),es=empty.execution;
 es.field0=NATIVE_UTILITY_SPRITE_VTABLES.root;es.field130=NATIVE_UTILITY_SPRITE_VBTABLE;
 const emptyHead=es.field3c60;emptyHead.field0=NATIVE_UTILITY_SPRITE_VTABLES.head;emptyHead.field4=emptyHead;emptyHead.field8=emptyHead;
 world.global66acf8=empty;
 let geometry={bounds:{field0:-448,field4:700,field8:1472,fieldc:1080},
  intersects:r=>r.field8> -448&&r.field0<1472&&r.fieldc>(r.field0<512?700:900)&&r.field4<1080};
 world.wideSouthSeasWaveGeometry=()=>geometry;
 const pets=[];
 function pet(bounds,{unavailable=false,pet=true}={}){
  const raw=alloc(0x4be4),actor=createNativeActorStorage(heap,raw,'pet'),s=actor.execution;
  s.field0=pet?{address:0x5b88c0}:NATIVE_UTILITY_SPRITE_VTABLES.root;s.field3b64=area;s.flag1c8=Number(unavailable);s.field3ac8=1;
  [s.field140,s.field144,s.field148,s.field14c]=bounds;
  s.field3d50={field0:{address:0x5bf1ec}};s.field4b48.field0=alloc(1);s.field4b48.field4=0;s.field4b48.field8=0;
  heap.writePointer(area.field110,area.field114++*4,actor);pets.push(actor);return actor;
 }
 const events=createNativePetEventInsertion(world);
 function clear(actor){const v=actor.execution.field4b48;for(let i=0;i<v.field4;i++)events.destroy(nativePetEventRow(v.field0,i));v.field4=0;}
 return{heap,world,area,shell,pet,pets,clear,api:createWideSouthSeasWaveContact(world),setGeometry:value=>{geometry=value;},geometry:()=>geometry};
}
const row=pet=>nativePetEventRow(pet.execution.field4b48.field0);

test('South Seas contact uses projected water coverage and the native twentieth-tick cadence',()=>{
 const f=fixture(),left=f.pet([-420,740,-380,780]),right=f.pet([1300,930,1340,970]);
 const dry=f.pet([1300,740,1340,780]),gone=f.pet([20,740,60,780],{unavailable:true}),toy=f.pet([20,740,60,780],{pet:false});
 f.shell.field368=19;assert.equal(f.api.update(f.area),0);
 f.shell.field368=20;assert.equal(f.api.update(f.area),2);
 for(const pet of[left,right]){assert.equal(row(pet).field4,14);assert.equal(row(pet).field18.fieldc,f.world.global66acf8);}
 for(const pet of[dry,gone,toy])assert.equal(pet.execution.field4b48.field4,0);
 const sender=row(left).field8.fieldc;
 assert.equal(row(right).field8.fieldc,sender);assert.equal(nativeKitchenPropKind(sender.execution.field0),'bhwave');
 assert.equal(sender.execution.field3b3c,100);assert.equal(sender.execution.field3b64,null);assert.equal(sender.execution.field3c24,0);
 f.clear(left);f.clear(right);assert.equal(f.api.update(f.area),0,'one native tick cannot deliver twice after its queue was consumed');
 assert.equal(left.execution.field4b48.field4,0);f.api.retire();
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('dry intervals and lighting reinstalls retain one source while leaving retires its pending references',()=>{
 const f=fixture(),pet=f.pet([-420,740,-380,780]),geometry=f.geometry();
 f.api.update(f.area);const sender=row(pet).field8.fieldc;f.clear(pet);
 f.setGeometry(null);f.shell.field368=40;assert.equal(f.api.update(f.area),0);
 f.setGeometry({...geometry});f.shell.field368=60;assert.equal(f.api.update(f.area),1);assert.equal(row(pet).field8.fieldc,sender);
 assert.equal(createWideSouthSeasWaveContact(f.world),f.api);
 f.api.retire({});assert.equal(row(pet).field8.fieldc,sender,'another area cannot retire the current source');
 f.api.retire(f.area);assert.equal(row(pet).field8.fieldc,null,'native head destruction clears the queued reference');
 f.clear(pet);f.api.retire();
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('disabled geometry, missing module and a stale room cannot inject water events',()=>{
 const f=fixture(),pet=f.pet([-420,740,-380,780]);
 assert.equal(f.api.update({}),0);
 f.world.wideSouthSeasWaveModule=()=>null;assert.equal(f.api.update(f.area),0);
 f.world.restoredRoomSet={};assert.equal(f.api.update(f.area),0);
 assert.equal(pet.execution.field4b48.field4,0);f.api.retire();
});

test('a delivered wave event follows native wet reaction into GoalPainted and sets the pet wet byte',()=>{
 const f=fixture(),pet=f.pet([-420,740,-380,780]),goals=[];
 f.api.update(f.area);const sender=row(pet).field8.fieldc;
 const dispatch=createNativePetEventDispatch(f.world),social=createNativePetSocialObjects(f.world);
 f.world.getNativePetEventDispatchStackBytes=n=>new Uint8Array(n);
 f.world.getNativePetPaintReactionStackBytes=n=>new Uint8Array(n);
 f.world.invokeNativePetEventDispatchVirtual=(a,t,slot,...args)=>{
  if(slot===0x18c)return social.actorVirtual(a,t,slot,...args);
  if(slot===0x7cc)return dispatch.paintReactionTask(a,...args);
  if(slot===0x908)return null;
  if([0x47c,0x26c,0x270,0x798].includes(slot))return 0;
  assert.fail('unexpected pet event virtual '+slot.toString(16));
 };
 f.world.invokeNativePetUpdateGoalManagerVirtual=(a,m,t,slot,goal)=>{
  if(slot===0x10){assert.equal(goal.field14,sender);assert.equal(goal.field24,f.world.global66acf8);goals.push([goal.field4,goal.field38]);return;}
  assert.ok(slot===0x3c||slot===0x28);
 };
 dispatch.handle(pet);
 assert.equal(pet.execution.flag4912,1);assert.deepEqual(goals,[[67,99]]);
 assert.equal(pet.execution.field4b48.field4,0);assert.equal(sender.execution.field3cd0.field4,sender.execution.field3cd0);
 f.api.retire();assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
