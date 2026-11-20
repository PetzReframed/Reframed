import {nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeGoalNaughtyFilter} from '../../web/petz/native-goal-naughty-filter.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=heap.hostServices.allocateNativePetConstruction,heads=new Map(),events=[];
 const make=()=>{const a=createNativeActorStorage(heap,alloc(0x4be4),'pet');a.execution.field0={address:0x5b88c0};a.execution.field4900=-1;a.field130={field4:0};const h={};h.field4=h;h.field8=h;heads.set(a,h);return a;},owner=make(),cursor=make();
 const descriptor=createNativeHeapRecordViews(heap,alloc(44)).record(0,44);descriptor.flag19=0;descriptor.flag1a=1;descriptor.flag1b=1;
 const world={global66acf8:null,global66a338:cursor,getNativeGoalNaughtyFilterStackBytes:n=>new Uint8Array(n).fill(0xa5),getShlGlobals:()=>{events.push('shell');return{field30:owner,flag2b:0};},resolveReferenceLinkHead:a=>heads.get(a),invokeNativeGoalCandidateOwnerVirtual:(a,t,s,...args)=>{events.push(s);if(s===0x47c||s===0x480||s===0x7f4)return 0;if(s===0x18c)return 0;if(s===0x324)return 10;if(s===0x26c||s===0x260||s===0x35c)return 0;if(s===0x7e8||s===0x7f0)return 1;if(s===0x2ec)return owner;throw Error('unknown');},evaluateNativeSocialGoalTrait530a80:(p,data,index)=>{events.push(['trait',index,data.field4,data.field8]);return 51;}};
 world.nextRandom=()=>0;world.readNativeHoardAttitude5303e0=(p,index,out)=>{assert.equal(index,28);out.field4=0;};world.evaluateNativeSocialGoalRelationship530b00=(_p,d,r)=>{assert.equal(r.fieldc,cursor);return -8;};
 const first=constructNativeSpriteReference({}),second=constructNativeSpriteReference({}),out={field0:-1},a={field0:-1},b={field0:-1},c={field0:-1};owner.execution.field3e04=17;const api=createNativeGoalNaughtyFilter(world);return{alloc,make,heap,owner,cursor,descriptor,world,heads,events,first,second,out,a,b,c,run:(mode=2,priority=9)=>api.filter(descriptor,owner,mode,priority,out,first,second,a,b,c)};}




test('mode1 rejects after age gates and before shell reads',()=>{const f=fixture();assert.equal(f.run(1),0);assert.deepEqual(f.events,[0x47c,0x480]);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('modes2 and3 read shell once, publish priority98 and score original trait4',()=>{const f=fixture();assert.equal(f.run(),51);assert.deepEqual(f.events.filter(x=>x==='shell'),['shell']);assert.deepEqual(f.events.filter(Array.isArray),[['trait',4,100,50]]);assert.equal(f.out.field0,98);assert.equal(f.first.fieldc,null);assert.equal(f.second.fieldc,null);assert.deepEqual([f.a.field0,f.b.field0,f.c.field0],[-1,-1,-1]);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('null sprite getter mutation is visible before comparing the first reference',()=>{const f=fixture();delete f.world.global66acf8;createNativeReferenceLink(f.world).assign(f.first,f.cursor);let reads=0;f.world.getNativeNullSprite=()=>{reads++;if(reads===1)createNativeReferenceLink(f.world).assign(f.first,null);return null;};assert.equal(f.run(),51);assert.equal(reads,3);assert.equal(f.heads.get(f.cursor).field4,f.heads.get(f.cursor));});
test('second nonnull reference rejects after first reset without altering priority',()=>{const f=fixture();createNativeReferenceLink(f.world).assign(f.second,f.cursor);assert.equal(f.run(),0);assert.equal(f.first.fieldc,null);assert.equal(f.second.fieldc,f.cursor);assert.equal(f.out.field0,-1);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('native scoring error retains published priority and releases automatic storage',()=>{const f=fixture();f.world.evaluateNativeSocialGoalTrait530a80=()=>{throw Object.assign(Error('score'),{nativeCode:1});};assert.throws(()=>f.run(),/score/);assert.equal(f.out.field0,98);assert.equal(f.heap.stackDiagnostics().frames,0);});

test('mode3 is accepted and shell UI flag2b does not veto this descriptor',()=>{const f=fixture();f.world.getShlGlobals=()=>({field30:f.owner,flag2b:1});assert.equal(f.run(3),51);assert.equal(f.out.field0,98);});
