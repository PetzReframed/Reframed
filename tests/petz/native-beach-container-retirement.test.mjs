import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeBeachConstruction,NATIVE_BEACH_MODULE_SHA256} from '../../web/petz/native-beach-construction.js';
import {createNativeAreaConstruction} from '../../web/petz/native-area-construction.js';
import {createNativeAdoptionBallConstruction} from '../../web/petz/native-adoption-ball-construction.js';
import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativeCaseConstruction} from '../../web/petz/native-case-construction.js';
import {createNativeCaseHostAdd} from '../../web/petz/native-case-host-add.js';
import {createNativeSceneMembership} from '../../web/petz/native-scene-membership.js';
import {createNativeSpriteBask} from '../../web/petz/native-sprite-bask.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as familyInventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {NATIVE_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-toy-resource-inventory.js';

// Sprite_Crab retains GetBaskable (+365c) although Case +14 explicitly refuses it.
// Returning its basket reaches parent ~Host and child +6c without consulting that
// refusal. Graphics publication and option persistence are outside this fixture.
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),shell={flag2c:0,flag2d:0,field4fc:0,field278:2};
 const world={...heap.hostServices,getShlGlobals:()=>shell,getScriptCallbackGlobals:()=>shell,getNativeAreaConstructionScratch:()=>new Uint8Array(52),getNativeHostSaveStackBytes:n=>new Uint8Array(n),
  nextRandom:()=>0,readNativeHostOption(){},writeNativeHostOption(){},global66a094:null,resolveReferenceLinkHead:(a,o)=>a.execution['field'+o.toString(16)],
  removeNativeSceneActorGraphics(){},notifyNativeAlpoDestruction4cefd0(){},removeNativeAlpoHostOption477fd0(){}};
 const area=createNativeBeachConstruction(world).construct(world.allocateNativePetConstruction(0xcb4),{container:'Area/Beach.env',sha256:NATIVE_BEACH_MODULE_SHA256});
 const crib=createNativeAreaConstruction(world).construct(world.allocateNativePetConstruction(0xaf4),1);
 world.global66a810={field34:[{fieldc:area},{fieldc:crib}],field38:2,field4:{fieldc:area},field4c:null,field50:0};world.global66a820=area;
 world.findNativeArea4ced30=(_m,n)=>{assert.equal(n,'Crib');return crib;};
 const makeCrab=()=>createNativeAdoptionBallConstruction(world).construct(world.allocateNativePetConstruction(0x3c8c),'crab',inventory.find(m=>m.container==='Toyz/Hermit Crab.toy'));
 const basket=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c84),familyInventory.find(m=>m.container==='Toyz/Wicker Basket.toy'));
 const crab=makeCrab(),caseActor=createNativeCaseConstruction(world).construct(world.allocateNativePetConstruction(0x43bc));world.global66ab54=caseActor;
 for(const a of[basket,crab]){a.execution.flag3665=0;a.execution.flag3b68=1;}
 basket.execution.field3694=16001;basket.execution.field39a8=3;
 const bask=createNativeSpriteBask(world,(...args)=>bask.invoke(...args));bask.invoke(basket,basket.execution.field0,0x2e8);
 const membership=createNativeSceneMembership(world);membership.moveToArea(world.global66a810,basket,area,-1);
 membership.moveToArea(world.global66a810,crab,area,-1);area.fieldca4=crab;
 // The native drop-test accepts the Crab at the centre of the basket's rectangle.
 Object.assign(basket.execution,{field3c68:-10,field3c6c:-10,field3c70:10,field3c74:10});
 Object.assign(crab.execution,{field140:-2,field144:-2,field148:2,field14c:2});
 assert.equal(crab.execution.flag365c,1);assert.equal(bask.dropTest(basket,crab),2);
 return{heap,world,area,crib,basket,crab,caseActor,membership,makeCrab};
}

test('Case still refuses a directly returned Hermit Crab',()=>{
 const{heap,world,area,crab,caseActor}=fixture();
 assert.equal(createNativeCaseHostAdd(world).add(caseActor.execution.field3430,crab,0),0);
 assert.equal(crab.execution.flag1c8,0);assert.equal(crab.execution.field3b64,area);assert.equal(area.fieldca4,crab);
 assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('Case return of a basket containing the Beach Crab leaves no freed room owner',()=>{
 const{heap,world,area,crib,basket,crab,caseActor,membership}=fixture();
 membership.moveToArea(world.global66a810,crab,basket.execution.field3430,-1);
 assert.equal(createNativeCaseHostAdd(world).add(caseActor.execution.field3430,basket,0),1);
 assert.equal(basket.execution.flag1c8,1);assert.equal(basket.execution.field3b64,crib);
 assert.equal(crab.execution.field3b64,basket.execution.field3430);
 createNativeActorDeletion(world).invoke(basket,basket.execution.field0,0,1);
 assert.throws(()=>heap.bytes(basket),/freed|live|released/);
 assert.equal(crab.execution.flag1c8,1);assert.equal(crab.execution.field3b64,crib);
 createNativeActorDeletion(world).invoke(crab,crab.execution.field0,0,1);
 assert.throws(()=>heap.bytes(crab),/freed|live|released/);
 assert.equal(area.fieldca4,null,'room-item Bring, checkpoint and KillTemp must not dereference the freed Crab');
 assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('retiring an older Beach Crab preserves its replacement and unrelated room sprite',()=>{
 const{heap,world,area,crab,basket,makeCrab}=fixture(),replacement=makeCrab();
 area.fieldca4=replacement;area.fieldca0=basket;
 createNativeActorDeletion(world).invoke(crab,crab.execution.field0,0,1);
 assert.throws(()=>heap.bytes(crab),/freed|live|released/);
 assert.equal(area.fieldca4,replacement);assert.equal(area.fieldca0,basket);
 createNativeActorDeletion(world).invoke(replacement,replacement.execution.field0,0,1);
 assert.throws(()=>heap.bytes(replacement),/freed|live|released/);
 assert.equal(area.fieldca4,null);assert.equal(area.fieldca0,basket);
 assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});
});
