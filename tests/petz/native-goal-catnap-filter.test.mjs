import {nativeGenomeValues} from '../../web/petz/native-genome-startup.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeGoalCatnapFilter} from '../../web/petz/native-goal-catnap-filter.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=heap.hostServices.allocateNativePetConstruction,heads=new Map(),events=[];
 const make=()=>{const a=createNativeActorStorage(heap,alloc(0x4be4),'pet');a.execution.field0={address:0x5b88c0};a.execution.field4900=-1;a.field130={field4:0};const h={};h.field4=h;h.field8=h;heads.set(a,h);return a;},owner=make(),cursor=make();
 const descriptor=createNativeHeapRecordViews(heap,alloc(44)).record(0,44);descriptor.flag19=0;descriptor.flag1a=1;descriptor.flag1b=1;
 const world={global66acf8:null,global66a338:cursor,getNativeGoalCatnapFilterStackBytes:n=>new Uint8Array(n).fill(0xa5),getShlGlobals:()=>{events.push('shell');return{field30:owner,flag2b:0};},resolveReferenceLinkHead:a=>heads.get(a),invokeNativeGoalCandidateOwnerVirtual:(a,t,s,...args)=>{events.push(s);if(s===0x47c||s===0x480||s===0x7f4||s===0x18c)return 0;if(s===0x72c){assert.equal(args[0],owner);assert.equal(args[1],0);return 80;}if(s===0x7e8||s===0x7f0)return 1;if(s===0x2ec)return owner;throw Error('unknown');},evaluateNativeSocialGoalTrait530a80:(p,data,index)=>{events.push(['trait',index,data.field4,data.field8]);return({0:-13,7:6,2:10})[index];}};
 const first=constructNativeSpriteReference({}),second=constructNativeSpriteReference({}),out={field0:-1};const api=createNativeGoalCatnapFilter(world);return{heap,owner,cursor,descriptor,world,heads,events,first,second,out,run:(mode=2)=>api.filter(descriptor,owner,mode,9,out,first,second,{field0:-1},{field0:-1},{field0:-1})};}

test('only modes2 and3 proceed after captured age gates',()=>{for(const mode of[0,1,4]){const f=fixture();assert.equal(f.run(mode),0);assert.deepEqual(f.events,[0x47c,0x480]);assert.equal(f.out.field0,-1);assert.equal(f.heap.stackDiagnostics().frames,0);}});

test('canonical species queries reject dogs and admit cats through actual age and need gates',()=>{
 for(const species of[0,1])for(const mode of[2,3]){
  const f=fixture();delete f.world.invokeNativeGoalCandidateOwnerVirtual;
  f.owner.execution.field0={address:species===1?0x5b92d8:0x5b88c0};
  f.owner.execution.field3ac8=species;
  f.owner.execution.field4b64={field9b0:{field0:Array.from({length:9},()=>({field0:{address:0x5a95bc},field4:12}))}};
  assert.equal(f.run(mode),0);assert.equal(f.out.field0,species===1?-1:75);
  assert.equal(f.events.filter(Array.isArray).length,species===1?0:3);
  assert.equal(f.first.fieldc,null);assert.equal(f.second.fieldc,null);
  assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('full score reuses byte-backed reference scratch as scalar DataValue and preserves truncation',()=>{for(const mode of[2,3]){const f=fixture();assert.equal(f.run(mode),0);assert.equal(f.out.field0,75);assert.equal(f.first.fieldc,null);assert.equal(f.second.fieldc,null);assert.deepEqual(f.events.filter(Array.isArray),[['trait',0,0,50],['trait',7,100,50],['trait',2,0,50]]);assert.equal(f.heap.stackDiagnostics().frames,0);}});
test('nonnull foreign target rejects before later physiology and scoring',()=>{const f=fixture();createNativeReferenceLink(f.world).assign(f.second,f.cursor);assert.equal(f.run(),0);assert.equal(f.second.fieldc,f.cursor);assert.equal(f.heads.get(f.cursor).field4,f.second);assert.ok(!f.events.includes(0x72c));assert.equal(f.out.field0,-1);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('threshold80 is inclusive while81 rejects before priority publication',()=>{const f=fixture(),original=f.world.invokeNativeGoalCandidateOwnerVirtual;f.world.invokeNativeGoalCandidateOwnerVirtual=(a,t,s,...args)=>s===0x72c?81:original(a,t,s,...args);assert.equal(f.run(),0);assert.equal(f.out.field0,-1);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('native scoring failure releases automatic storage after reached priority store',()=>{const f=fixture();f.world.evaluateNativeSocialGoalTrait530a80=()=>{throw Object.assign(Error('score'),{nativeCode:9});};assert.throws(()=>f.run(),/score/);assert.equal(f.out.field0,75);assert.equal(f.heap.stackDiagnostics().frames,0);});

test('shared-heap CatNap composes real Personality and DataValue scoring without scoring callbacks',()=>{
 const f=fixture(),alloc=f.heap.hostServices.allocateNativePetConstruction,personality=alloc(24),attitudes=alloc(16),raw=alloc(8*32),rows=nativeGenomeValues(raw,32);
 f.heap.writePointer(personality,20,f.owner);f.heap.writePointer(attitudes,4,raw);new DataView(attitudes.buffer).setInt32(8,8,true);f.owner.execution.field4b64={field5bb84:attitudes};
 for(const [index,base] of[[0,0],[7,100],[2,0]])Object.assign(rows[index],{field0:0x5b68a0,field4:base,field8:0,fieldc:100,flag10:1,flag11:0,flag12:0,field14:27,field18:120,field1c:99});
 const before=raw.slice(),original=f.world.invokeNativeGoalCandidateOwnerVirtual;
 f.world.invokeNativeGoalCandidateOwnerVirtual=(a,t,s,...args)=>s===0x2ec?personality:original(a,t,s,...args);
 delete f.world.evaluateNativeSocialGoalTrait530a80;
 f.world.getNativePersonalityTraitScoringStackBytes=n=>new Uint8Array(n).fill(0xa5);
 assert.equal(f.run(2),133);assert.equal(f.out.field0,75);assert.deepEqual(raw,before);assert.equal(f.heap.stackDiagnostics().frames,0);
});
