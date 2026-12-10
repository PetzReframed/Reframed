import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
import {createNativePlushBehavior,nativePlushBehaviorTables} from '../../web/petz/native-plush-behavior.js';
import {createNativeBreedStartupValues} from '../../web/petz/native-breed-startup-values.js';
import {createNativePetGoalDispatch} from '../../web/petz/native-pet-goal-dispatch.js';

function fixture(species){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),events=[];
 const world={...heap.hostServices},pet=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet'),s=pet.execution;
 Object.assign(pet,{kind:'pet',id:1,guidHex:'a'.repeat(32)});s.field0={address:species?0x5b92d8:0x5b88c0};s.field3ac8=species;
 constructNativeSpriteReference(s.field4b10);constructNativeSpriteReference(s.field4b20);
 const first={field130:{field4:0}},second={field130:{field4:0}},heads=new Map();
 world.resolveReferenceLinkHead=a=>{if(!heads.has(a)){const h={};h.field4=h;h.field8=h;heads.set(a,h);}return heads.get(a);};
 world.resetStack=(a,...args)=>{assert.equal(a,pet);events.push(['reset',...args]);};
 world.invokeNativeLedgeEntryVirtual=(a,t,slot,id)=>{assert.equal(a,pet);events.push(['action',slot,id]);};
 world.petStateMachineNewState=(a,state)=>{assert.equal(a,pet);events.push(['state',state]);};
 return{world,pet,s,events,first,second};
}
function plan(phase,first,second){return{field4:111,field34:1,field38:phase,field14:first,field24:second};}
function execute(f,container,phase,task=false){
 const descriptor={field0:nativePlushBehaviorTables({container}).plan},p=plan(phase,f.first,f.second),api=createNativePlushBehavior(f.world);
 // Only the trait is controlled. Species lookup and action routing use the production chain.
 if(phase===12){f.world.getPetStartupPersonality=()=>({field14:{execution:{field4b64:{field5bb84:null}}}});f.world.nextRandom=()=>0;}
 return task?api.executePlanTask(descriptor,f.pet,p):api.executePlan(descriptor,f.pet,p);
}
for(const species of[0,1])for(const container of['Toyz/Catz Plush.toy','Toyz/Dogz Plush.toy','Toyz/Parrot Plush.toy'])test(`${container} starts the ${species?'dog':'cat'} action through production routing`,()=>{
 const f=fixture(species);execute(f,container,8);
 assert.deepEqual(f.events,[['reset',0,5],['action',species?0x8c4:0x8c0,species?0x461:0x47d],['state',1]]);
 assert.equal(f.s.field4b10.fieldc,f.first);assert.equal(f.s.field4b20.fieldc,f.second);assert.equal(f.s.field4b30,0);
});
for(const species of[0,1])test(`downloaded plush ${species?'dog':'cat'} action retains its caller across a state suspension`,()=>{
 const f=fixture(species),intent={kind:'test-state-intent'};
 f.world.petStateMachineNewStateTask=function*(a,state){f.events.push(['state',state]);assert.equal(yield intent,17);f.events.push(['resumed']);};
 const task=execute(f,'Toyz/Dogz Plush.toy',12,true);
 assert.deepEqual(task.next(),{done:false,value:intent});assert.equal(f.s.field4b10.fieldc,f.first);assert.equal(f.s.field4b20.fieldc,f.first);
 assert.deepEqual(task.next(17),{done:true,value:undefined});
 assert.deepEqual(f.events,[['reset',0,5],['action',species?0x8c4:0x8c0,100001],['state',1],['resumed']]);
});
for(const species of[0,1])test(`Metascript routes a downloaded ${species?'dog':'cat'} action without a world override`,()=>{
 const f=fixture(species),p={...plan(0,f.first,f.second),field28:100001,field2c:0x101};
 // The original species query uses adjective zero in this plan.
 f.s.field3ac4=species;
 createNativePetGoalDispatch(f.world).executeMetascriptPlan(f.pet,p);
 assert.deepEqual(f.events,[['reset',0,5],['action',species?0x8c4:0x8c0,100001],['state',1]]);assert.equal(f.s.flag4b88,1);
});
test('verified Scottie breed table reaches the plush action without the unknown-owner fallback',{skip:!process.env.PETZ_GAME_DIR?'PETZ_GAME_DIR is required for original breed evidence.':false},async()=>{
 const f=fixture(1),module={container:'Dogz/Scottie.dog'},bytes=new Uint8Array(readFileSync(join(process.env.PETZ_GAME_DIR,'Resource','Dogz','Scottie.dog')));
 f.s.field0=(await createNativeBreedStartupValues(module,bytes,f.world)).vtable;
 assert.equal(f.s.field0.rva,0x3b60);execute(f,'Toyz/Dogz Plush.toy',8);
 assert.deepEqual(f.events,[['reset',0,5],['action',0x8c4,0x461],['state',1]]);
});
