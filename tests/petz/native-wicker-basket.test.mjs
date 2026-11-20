import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
register('./fixtures/wicker-basket-candidate/loader.mjs',import.meta.url);
const {createNativeRuntimeMemory}=await import('../../web/shared/native-runtime-memory.js');
const {createNativeFamilyRoomToyFactory}=await import('../../web/petz/native-family-room-toy-factory.js');
const {createNativeActorDeletion}=await import('../../web/petz/native-actor-deletion.js');
const {nativeLoadInfoStorage}=await import('../../web/petz/native-breed-load-info.js');
const {createNativeSpriteBask}=await import('../../web/petz/native-sprite-bask.js');
const {createNativeToyUpdateVirtuals}=await import('../../web/petz/native-toy-update-virtuals.js');
const {castNativeStartupArea}=await import('../../web/petz/native-pet-startup-world-references.js');
const {supportsNativeGoalTargetClassQuery,createNativeGoalTargetClassQueries}=await import('../../web/petz/native-goal-target-class-queries.js');
const {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY:inventory}=await import('../../web/petz/native-family-room-toy-resource-inventory.js');
const module=inventory.find(r=>r.container==='Toyz/Wicker Basket.toy');
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),buffers=[];
 const world={...heap.hostServices,global66a094:null,global66a810:{field4c:null,field50:0},getShlGlobals:()=>({flag2d:1}),getNativeSpriteBaskStackBytes:(_a,n)=>{const b=new Uint8Array(n);buffers.push(b);return b;}};
 const factory=createNativeFamilyRoomToyFactory(world,heap),info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));heap.bytes(info).fill(0);info.field0=1000;
 const actor=factory.getSprite(module,info,null);
 const close=()=>{createNativeActorDeletion(world).invoke(actor,actor.execution.field0,0,1);world.freeNativePetConstruction(info);assert.equal(heap.diagnostics().heapAllocations,0);assert.equal(heap.stackDiagnostics().frames,0);};
 return{heap,world,factory,info,actor,s:actor.execution,buffers,close};
}
test('Wicker Basket uses its own canonical tables, exact owner and four auxiliary selectors',()=>{
 const f=fixture(),s=f.s;
 assert.equal(f.heap.bytes(f.actor).length,0x3c84);
 assert.deepEqual([s.field0.rva,s.field3430.field0.rva,s.field364c.field0.rva,s.field3c78.field0.rva],[0x24ac,0x2478,0x2468,0x2458]);
 assert.equal(s.flag365d,1);assert.deepEqual([s.field3c68,s.field3c6c,s.field3c70,s.field3c74],[0,0,0,0]);
 for(let n=1;n<=4;n++){f.info.field308=n;const a=f.factory.getSprite(module,f.info,null);assert.equal(a.field0.rva,0x244c);assert.equal(f.heap.bytes(a).length,8);f.world.freeNativePetConstruction(a);}
 f.info.field308=5;assert.equal(f.factory.getSprite(module,f.info,null),null);f.close();
});
// Both Sprite_Bask modules' root tables import EXE 4cfdb0 (return true) at +240
// and 4b2670 (false) at +1e4, so StateDropped's basket query (predicate 5b63e4)
// and the basket goal filter find a Wicker Basket or Nest Bed built from its module.
test('module-built Wicker Basket and Nest Bed answer the +240 basket query true',()=>{
 const f=fixture(),nest=inventory.find(r=>r.container==='Toyz/Nest Bed.toy'),bed=f.factory.getSprite(nest,f.info,null),queries=createNativeGoalTargetClassQueries(f.world);
 for(const actor of[f.actor,bed]){const table=actor.execution.field0;assert.ok(supportsNativeGoalTargetClassQuery(table,0x240));assert.equal(queries.invoke(actor,table,0x240),1);assert.equal(queries.invoke(actor,table,0x1e4),0);}
 createNativeActorDeletion(f.world).invoke(bed,bed.execution.field0,0,1);f.close();
});
test('Wicker grab uses inherited hold geometry and marks physical movement, unlike Nest Bed centre-only override',()=>{
 const f=fixture(),s=f.s;Object.assign(s,{field3c24:null,field3b64:null,field3310:-1,flag3665:0,field140:10,field144:20,field148:30,field14c:40});
 const run=createNativeToyUpdateVirtuals(f.world),out={};run(f.actor,s.field0,0x40,out,100,200);
 assert.deepEqual([s.field140,s.field144,s.field148,s.field14c],[90,190,110,210]);assert.equal(s.flag3bcc,1);assert.deepEqual(out,{x:100,y:200});
 assert.throws(()=>run(f.actor,{...s.field0},0x40,{},1,2),/invokeUnknown/);f.close();
});
test('contained toy input recognizes the canonical basket Host as a non-Area',()=>{
 const f=fixture();assert.equal(castNativeStartupArea(f.s.field3430,f.world),null);
 assert.throws(()=>castNativeStartupArea({field0:{...f.s.field3430.field0}},f.world),/unknown Host RTTI/);
 f.close();
});
test('basket foley captures the root before RNG and preserves distinct original automatic result slots',()=>{
 for(const event of[0,1,4]){const f=fixture(),original=f.s.field0,replacement={changed:true};let seen;
  f.world.nextRandom=()=>{f.s.field0=replacement;return 20;};
  const api=createNativeSpriteBask(f.world,(a,t,slot,...args)=>{if(slot===0x2ac){assert.equal(t,original);return;}assert.equal(t,original);assert.equal(slot,0x2a4);const bytes=f.heap.bytes(args[0]);seen={offset:bytes.byteOffset-f.buffers.at(-1).byteOffset,index:args[1],frames:f.heap.stackDiagnostics().frames};});
  api.foley(f.actor,event,-1);assert.deepEqual(seen,{offset:event===0?20:0,index:event===0?4:2,frames:1});assert.equal(f.heap.stackDiagnostics().frames,0);f.s.field0=original;f.close();
 }
});
test('shared basket sound dispatch reaches inherited PlaySoundIndex and retains the caller frame for inherited Foley',()=>{
 const f=fixture(),nested=[];f.s.flag18=0;f.world.nextRandom=()=>4;
 f.world.getNativeFamilyRoomPhaseStackBytes=(_a,n)=>{nested.push([n,f.heap.stackDiagnostics().bytes]);return new Uint8Array(n);};
 createNativeToyUpdateVirtuals(f.world)(f.actor,f.s.field0,0x2a8,0,-1);
 assert.deepEqual(nested,[[16,40]]);assert.equal(f.heap.stackDiagnostics().frames,0);
 f.world.global66a0c0=1;
 f.world.getNativeAlpoEventSoundStackBytes=(_a,n)=>{assert.equal(n,640);assert.equal(f.heap.stackDiagnostics().bytes,40);return new Uint8Array(n);};
 createNativeSpriteBask(f.world,(_a,_t,slot,index)=>{assert.equal(slot,0x18c);assert.equal(index,7);return 12;}).foley(f.actor,99,-1);
 assert.equal(f.heap.stackDiagnostics().frames,0);f.close();
});
