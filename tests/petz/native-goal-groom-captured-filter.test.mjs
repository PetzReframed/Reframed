import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeGoalGroomCapturedFilter} from '../../web/petz/native-goal-groom-captured-filter.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=heap.hostServices.allocateNativePetConstruction,heads=new Map(),events=[];
 const make=id=>{const actor=createNativeActorStorage(heap,alloc(0x4be4),'pet');actor.execution.field0={address:0x5b88c0};actor.execution.field4900=-1;actor.execution.field3694=id;actor.field130={field4:0};const head={};head.field4=head;head.field8=head;heads.set(actor,head);return actor;};
 const owner=make(1),target=make(0x8012),other=make(3);owner.execution.field4900=0x8012;
 const ref=()=>{const views=createNativeHeapRecordViews(heap,alloc(16));for(const n of[0,4,8,12])views.pointers.add(n);return constructNativeSpriteReference(views.record(0,16));},first=ref(),second=ref(),raw=alloc(12);[other,owner,target].forEach((p,i)=>heap.writePointer(raw,i*4,p));
 const world={global66a85c:raw,global66a860:3,global66acf8:null,getShell:()=>({field30:1}),getNativeGoalGroomCapturedFilterStackBytes:n=>new Uint8Array(n).fill(0xa5),resolveReferenceLinkHead:a=>heads.get(a),invokeNativeGoalCandidateOwnerVirtual(a,t,s){events.push([a,s]);return Number(a===target&&s===0x47c);}};
 const out={field0:-7},descriptor={flag19:1,flag1a:1,flag1b:1},links=createNativeReferenceLink(world);
 return{heap,world,owner,target,other,first,second,out,events,heads,links,run:(mode=3)=>createNativeGoalGroomCapturedFilter(world).filter(descriptor,owner,mode,0,out,first,second,{}, {}, {})};
}
test('captured WORD partner lookup publishes real owning secondary reference and retains one ring link',()=>{
 const f=fixture();assert.equal(f.run(),100);assert.equal(f.first.fieldc,null);assert.equal(f.second.fieldc,f.target);assert.equal(f.out.field0,98);assert.equal(f.heads.get(f.target).field4,f.second);assert.equal(f.second.field4,f.heads.get(f.target));assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('mode1 stops after age gates without registry access or scratch',()=>{
 const f=fixture();delete f.world.getNativeGoalGroomCapturedFilterStackBytes;delete f.world.global66a860;assert.equal(f.run(1),0);assert.deepEqual(f.events.map(x=>x[1]),[0x47c,0x480]);assert.equal(f.out.field0,-7);
});
test('different borrowed secondary target rejects after lookup while preserving both caller references',()=>{
 const f=fixture();f.links.assign(f.second,f.other);assert.equal(f.run(),0);assert.equal(f.second.fieldc,f.other);assert.equal(f.first.fieldc,null);assert.equal(f.heads.get(f.target).field4,f.heads.get(f.target));assert.equal(f.out.field0,-7);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('native partner-age failure unwinds temporary ownership after first output was cleared',()=>{
 const f=fixture(),original=f.world.invokeNativeGoalCandidateOwnerVirtual;f.world.invokeNativeGoalCandidateOwnerVirtual=(a,t,s)=>{if(a===f.target)throw Object.assign(Error('native age'),{nativeCode:2});return original(a,t,s);};assert.throws(()=>f.run(),/native age/);assert.equal(f.first.fieldc,null);assert.equal(f.heads.get(f.target).field4,f.heads.get(f.target));assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.out.field0,-7);
});
test('secondary target is captured before the null singleton callback changes its reference',()=>{
 const f=fixture();f.links.assign(f.second,f.target);delete f.world.global66acf8;let count=0;f.world.getNativeNullSprite=()=>{if(++count===2)f.links.assign(f.second,f.other);return null;};assert.equal(f.run(),100);assert.equal(f.second.fieldc,f.other);assert.equal(f.out.field0,98);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('registry count precedes actor ID and pointer reads; zero count never reads the vector',()=>{
 const f=fixture(),raw=f.world.global66a85c,events=[];
 Object.defineProperty(f.world,'global66a860',{get(){events.push('count');return 3;}});
 Object.defineProperty(f.world,'global66a85c',{get(){events.push('pointer');assert.deepEqual(events,['count','pointer']);return raw;}});
 assert.equal(f.run(),100);assert.deepEqual(events,['count','pointer']);
 const g=fixture();g.world.global66a860=0;Object.defineProperty(g.world,'global66a85c',{get(){throw Error('unexpected vector read');}});
 assert.throws(()=>g.run(),TypeError);assert.equal(g.first.fieldc,null);assert.equal(g.out.field0,-7);
});
