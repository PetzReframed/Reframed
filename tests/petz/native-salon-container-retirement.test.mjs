import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeSalonConstruction,NATIVE_SALON_MODULE_SHA256} from '../../web/petz/native-salon-construction.js';
import {createNativeAreaConstruction} from '../../web/petz/native-area-construction.js';
import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativeSalonToys} from '../../web/petz/native-salon-toys.js';
import {createNativeCaseConstruction} from '../../web/petz/native-case-construction.js';
import {createNativeCaseHostAdd} from '../../web/petz/native-case-host-add.js';
import {createNativeSceneMembership} from '../../web/petz/native-scene-membership.js';
import {createNativeSpriteBask} from '../../web/petz/native-sprite-bask.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';

// Public nested placement is established by check_browser_native_salon_mixed_basket.py.
// This component follows Case +14, native removal, parent ~Host and child deletion;
// graphics publication and option persistence are outside this ownership fixture.
function fixture(name){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),shell={flag2c:0,flag2d:0,field4fc:0,field278:2},events=[];
 const world={...heap.hostServices,getShlGlobals:()=>shell,getScriptCallbackGlobals:()=>shell,getNativeAreaConstructionScratch:()=>new Uint8Array(52),getNativeHostSaveStackBytes:n=>new Uint8Array(n),
  nextRandom:()=>0,readNativeHostOption(){},writeNativeHostOption(){},global66a094:null,resolveReferenceLinkHead:(a,o)=>a.execution['field'+o.toString(16)],
  removeNativeSceneActorGraphics(){},notifyNativeAlpoDestruction4cefd0(){},removeNativeAlpoHostOption477fd0:key=>events.push(['remove-option',key])};
 const area=createNativeSalonConstruction(world).construct(world.allocateNativePetConstruction(0xca0),{container:'Area/Salon.env',sha256:NATIVE_SALON_MODULE_SHA256});
 const crib=createNativeAreaConstruction(world).construct(world.allocateNativePetConstruction(0xaf4),1);
 world.global66a810={field34:[{fieldc:area},{fieldc:crib}],field38:2,field4:{fieldc:area},field4c:null,field50:0};world.global66a820=area;
 world.findNativeArea4ced30=(_m,n)=>{assert.equal(n,'Crib');return crib;};
 const construct=createNativeFamilyRoomToyConstruction(world),make=(n,size)=>construct.construct(world.allocateNativePetConstruction(size),inventory.find(m=>m.container==='Toyz/'+n+'.toy'));
 const basket=make('Wicker Basket',0x3c84),tool=make(name,0x3c74),caseActor=createNativeCaseConstruction(world).construct(world.allocateNativePetConstruction(0x43bc));world.global66ab54=caseActor;
 for(const a of[basket,tool]){a.execution.flag3665=0;a.execution.flag3b68=1;}
 basket.execution.field3694=16001;basket.execution.field39a8=3;
 createNativeSpriteBask(world).invoke(basket,basket.execution.field0,0x2e8);
 createNativeSalonToys(world).properties(tool,tool.execution.field0,0);assert.equal(tool.execution.flag365d,0);
 const membership=createNativeSceneMembership(world);membership.moveToArea(world.global66a810,basket,area,-1);
 membership.moveToArea(world.global66a810,tool,basket.execution.field3430,-1);
 const slot=name==='Sponge'?'fieldc6c':'fieldc70';area[slot]=tool;
 return{heap,world,area,crib,basket,tool,caseActor,slot,events,make};
}

for(const name of['Sponge','Towel'])test(`Case return of a basket containing the Salon ${name} leaves no freed room owner`,()=>{
 const f=fixture(name),{heap,world,area,crib,basket,tool,caseActor,slot}=f;
 assert.equal(tool.execution.field3b64,basket.execution.field3430);
 assert.equal(createNativeCaseHostAdd(world).add(caseActor.execution.field3430,basket,0),1);
 assert.equal(basket.execution.flag1c8,1);assert.equal(basket.execution.field3b64,crib);
 assert.equal(tool.execution.field3b64,basket.execution.field3430,'Case return does not invoke the cabinet-only PutStuffInShelf callback');
 createNativeActorDeletion(world).invoke(basket,basket.execution.field0,0,1);
 assert.throws(()=>heap.bytes(basket),/freed|live|released/);
 assert.equal(tool.execution.flag1c8,1);assert.equal(tool.execution.field3b64,crib,'parent Host queues the child through ordinary Crib removal');
 createNativeActorDeletion(world).invoke(tool,tool.execution.field0,0,1);
 assert.throws(()=>heap.bytes(tool),/freed|live|released/);
 assert.equal(area[slot],null,'checkpoint and room KillTemp must not dereference the freed tool');
 assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});
});
for(const name of['Sponge','Towel'])test(`retiring an older Salon ${name} preserves its replacement and the other tool slot`,()=>{
 const f=fixture(name),{heap,world,area,tool,slot,make}=f,otherName=name==='Sponge'?'Towel':'Sponge',otherSlot=name==='Sponge'?'fieldc70':'fieldc6c';
 const replacement=make(name,0x3c74),other=make(otherName,0x3c74);area[slot]=replacement;area[otherSlot]=other;
 createNativeActorDeletion(world).invoke(tool,tool.execution.field0,0,1);
 assert.throws(()=>heap.bytes(tool),/freed|live|released/);assert.equal(area[slot],replacement);assert.equal(area[otherSlot],other);
 createNativeActorDeletion(world).invoke(replacement,replacement.execution.field0,0,1);
 assert.throws(()=>heap.bytes(replacement),/freed|live|released/);assert.equal(area[slot],null);assert.equal(area[otherSlot],other);
 assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});
});