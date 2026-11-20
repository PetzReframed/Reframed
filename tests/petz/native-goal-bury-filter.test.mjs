import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeGoalBuryFilter} from '../../web/petz/native-goal-bury-filter.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=heap.hostServices.allocateNativePetConstruction,heads=new Map(),events=[];
 const make=()=>{const a=createNativeActorStorage(heap,alloc(0x4be4),'pet');a.execution.field0={address:0x5b88c0};a.execution.field4900=-1;a.field130={field4:0};const h={};h.field4=h;h.field8=h;heads.set(a,h);return a;},owner=make(),cursor=make();
 const descriptor=createNativeHeapRecordViews(heap,alloc(44)).record(0,44);descriptor.flag19=0;descriptor.flag1a=1;descriptor.flag1b=1;
 const world={global66acf8:null,global66a338:cursor,getNativeGoalBuryFilterStackBytes:n=>new Uint8Array(n).fill(0xa5),getShlGlobals:()=>{events.push('shell');return{field30:owner,flag2b:0};},resolveReferenceLinkHead:a=>heads.get(a),invokeNativeGoalCandidateOwnerVirtual:(a,t,s,...args)=>{events.push(s);if(s===0x47c||s===0x480||s===0x7f4)return 0;if(s===0x18c)return 1;if(s===0x844)return cursor;if(s===0x7e8||s===0x7f0)return 1;if(s===0x2ec)return owner;throw Error('unknown');},evaluateNativeSocialGoalTrait530a80:(p,data,index)=>{events.push(['trait',index,data.field4,data.field8]);return({1:30,0:51,4:-13})[index];}};
 world.global66a820={field0:{address:1}};world.invokeNativeGoalBuryWorldVirtual=()=>({field2c:null,field4:1});world.evaluateNativeSocialGoalRelationship530b00=(_p,d,r)=>{assert.equal(r.fieldc,cursor);return -8;};
 const first=constructNativeSpriteReference({}),second=constructNativeSpriteReference({}),out={field0:-1};const api=createNativeGoalBuryFilter(world);return{heap,owner,cursor,descriptor,world,heads,events,first,second,out,run:(mode=0,priority=9)=>api.filter(descriptor,owner,mode,priority,out,first,second,{field0:-1},{field0:-1},{field0:-1})};}

test('mode1 rejects only after real age gates with unchanged owning references',()=>{const f=fixture();assert.equal(f.run(1),0);assert.deepEqual(f.events,[0x47c,0x480]);assert.equal(f.out.field0,-1);assert.equal(f.heap.stackDiagnostics().frames,0);});

test('actual cat subtype rejects all eligible modes before scene or target selection',()=>{
 for(const mode of[0,2,3]){
  const f=fixture();delete f.world.invokeNativeGoalCandidateOwnerVirtual;
  f.owner.execution.field3ac8=0;
  f.owner.execution.field4b64={field9b0:{field0:Array.from({length:9},()=>({field0:{address:0x5a95bc},field4:12}))}};
  f.world.getShlGlobals=()=>assert.fail('cat must reject before scene lookup');
  assert.equal(f.run(mode),0);assert.equal(f.out.field0,-1);
  assert.equal(f.first.fieldc,null);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('selected object is published as owning first reference and weighted signed score follows all traits',()=>{const f=fixture();assert.equal(f.run(),34);assert.equal(f.first.fieldc,f.cursor);assert.equal(f.second.fieldc,null);assert.equal(f.heads.get(f.cursor).field4,f.first);assert.equal(f.out.field0,25);assert.deepEqual(f.events.filter(Array.isArray),[['trait',1,100,50],['trait',0,100,50],['trait',4,0,50]]);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('cursor secondary target is retired before quarter-weighted special priority score',()=>{const f=fixture();createNativeReferenceLink(f.world).assign(f.second,f.cursor);assert.equal(f.run(2,53),758);assert.equal(f.out.field0,99);assert.equal(f.second.fieldc,null);assert.equal(f.heads.get(f.cursor).field4,f.first);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('scene permission uses captured modifier and argument before selection',()=>{const f=fixture(),modifier={field0:{address:2}};f.world.invokeNativeGoalBuryWorldVirtual=(m,t,s,arg)=>{assert.equal(m,f.world.global66a820);assert.equal(s,0xb0);assert.equal(arg,0);return{field2c:modifier,field30:77};};f.world.invokeNativeGoalBuryPermissionVirtual=(m,t,s,arg)=>{assert.equal(m,modifier);assert.equal(s,8);assert.equal(arg,77);return 0;};assert.equal(f.run(),0);assert.equal(f.first.fieldc,null);assert.equal(f.out.field0,-1);assert.ok(!f.events.includes(0x844));});
test('native relationship failure unwinds temporary references but preserves selected output target',()=>{const f=fixture();f.world.evaluateNativeSocialGoalRelationship530b00=()=>{throw Object.assign(Error('relationship'),{nativeCode:1});};assert.throws(()=>f.run(),/relationship/);assert.equal(f.first.fieldc,f.cursor);assert.equal(f.heads.get(f.cursor).field4,f.first);assert.equal(f.out.field0,-1);assert.equal(f.heap.stackDiagnostics().frames,0);});
