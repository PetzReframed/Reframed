import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetGoalSocialFilter} from '../../web/petz/native-pet-goal-social-filter.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=heap.hostServices.allocateNativePetConstruction,heads=new Map(),events=[];
 const make=()=>{const actor=createNativeActorStorage(heap,alloc(0x4be4),'pet');actor.execution.field0={address:0x5b88c0};actor.field130={field4:0};const head={};head.field4=head;head.field8=head;heads.set(actor,head);return actor;},owner=make(),peer=make();
 const ref=()=>{const c=createNativeHeapRecordViews(heap,alloc(16));for(const p of[0,4,8,12])c.pointers.add(p);return constructNativeSpriteReference(c.record(0,16));};const first=ref(),second=ref();
 const world={getShell:()=>({field30:1}),global66acf8:null,getNativePetGoalSocialFilterStackBytes:n=>new Uint8Array(n).fill(0xa5),resolveReferenceLinkHead:a=>heads.get(a),invokeNativeSocialGoalOwnerVirtual:(actor,table,slot,...args)=>{events.push(slot);if(slot===0x7e8||slot===0x26c||slot===0x920||slot===0x2b8)return 1;if(slot===0x7e0)return 0;if(slot===0x2ec)return {actor};if(slot===0x7f8)return 100;throw Error('unknown slot');},evaluateNativeSocialGoalRelationship530b00:(_p,value,target)=>{assert.equal(value.field4,100);assert.equal(value.field8,100);assert.equal(target.fieldc,peer);events.push('relationship');return 9;},evaluateNativeSocialGoalTrait530a80:(_p,value,trait)=>{assert.equal(value.field4,100);assert.equal(trait,2);events.push('trait');return 40;}};
 createNativeReferenceLink(world).assign(second,peer);const out={field0:7},v28={field0:8},v2c={field0:9},v30={field0:10},config=[0xa5,0xa5,1,0,0xa5,0xa5,1,0,2];
 const args=[0,owner,0,19,out,first,second,v28,v2c,v30,...config,-1];return{heap,owner,peer,heads,world,first,second,out,v28,v2c,v30,args,events,api:createNativePetGoalSocialFilter(world)};}
test('mode and shell gates use real source zero returns without any material predicate or scratch',()=>{const actor={execution:{field0:{address:0x5b88c0}}};assert.equal(createNativePetGoalSocialFilter({}).invoke(actor,actor.execution.field0,0x810,0,actor,1),0);assert.equal(createNativePetGoalSocialFilter({getShell:()=>({field30:0})}).invoke(actor,actor.execution.field0,0x810,0,actor,0),0);});
test('paired social filter retains peer references and sets only source outputs before weighted result',()=>{
 const f=fixture(),before=f.heads.get(f.peer).field4;assert.equal(f.api.invoke(f.owner,f.owner.execution.field0,0x810,...f.args),430);
 assert.equal(f.first.fieldc,null);assert.equal(f.second.fieldc,f.peer);assert.equal(f.heads.get(f.peer).field4,before);assert.equal(f.heap.stackDiagnostics().frames,0);assert.deepEqual([f.out.field0,f.v28.field0,f.v2c.field0,f.v30.field0],[98,1,9,10]);assert.deepEqual(f.events,[0x7e8,0x26c,0x7e0,0x920,0x2ec,'relationship',0x7f8,0x2b8,0x2ec,'trait']);
});
test('pair rule rejects nonpaired candidates before temporary reference allocation',()=>{const f=fixture();const original=f.world.invokeNativeSocialGoalOwnerVirtual;f.world.invokeNativeSocialGoalOwnerVirtual=(a,t,s,...args)=>s===0x920?0:original(a,t,s,...args);delete f.world.getNativePetGoalSocialFilterStackBytes;assert.equal(f.api.invoke(f.owner,f.owner.execution.field0,0x810,...f.args),0);assert.equal(f.out.field0,7);});
test('native relationship exception retires both temporary reference links and scratch',()=>{const f=fixture(),before=f.heads.get(f.peer).field4;f.world.evaluateNativeSocialGoalRelationship530b00=()=>{throw Object.assign(Error('native comparison'),{nativeCode:2});};assert.throws(()=>f.api.invoke(f.owner,f.owner.execution.field0,0x810,...f.args),/native comparison/);assert.equal(f.heads.get(f.peer).field4,before);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.out.field0,7);});

test('second target reload precedes self table capture for7e0',()=>{
 const f=fixture(),foreign={address:0x1234};let reads=0;f.args[6]={get fieldc(){if(++reads===2)f.owner.execution.field0=foreign;return f.peer;}};
 const original=f.world.invokeNativeSocialGoalOwnerVirtual;f.world.invokeNativeSocialGoalOwnerVirtual=(actor,table,slot,...args)=>{if(slot===0x7e0){assert.equal(table,foreign);assert.equal(args[0],f.peer);return 1;}return original(actor,table,slot,...args);};
 const captured=f.owner.execution.field0;assert.equal(f.api.invoke(f.owner,captured,0x810,...f.args),0);assert.equal(reads,2);
});
