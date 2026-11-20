import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeGoalMotheringFilter} from '../../web/petz/native-goal-mothering-filter.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=heap.hostServices.allocateNativePetConstruction,heads=new Map(),events=[];
 const make=id=>{const actor=createNativeActorStorage(heap,alloc(0x4be4),'pet');actor.execution.field0={address:0x5b88c0};actor.execution.field4900=-1;actor.execution.field3694=id;actor.field130={field4:0};const head={};head.field4=head;head.field8=head;heads.set(actor,head);return actor;};
 const owner=make(1),target=make(0x8012),other=make(3);owner.execution.field4900=0x8012;
 const ref=()=>{const views=createNativeHeapRecordViews(heap,alloc(16));for(const n of[0,4,8,12])views.pointers.add(n);return constructNativeSpriteReference(views.record(0,16));},first=ref(),second=ref(),raw=alloc(12);[other,owner,target].forEach((p,i)=>heap.writePointer(raw,i*4,p));
 const world={global66a85c:raw,global66a860:3,global66acf8:null,getShell:()=>({field30:1}),getNativeGoalMotheringFilterStackBytes:n=>new Uint8Array(n).fill(0xa5),resolveReferenceLinkHead:a=>heads.get(a),invokeNativeGoalCandidateOwnerVirtual(a,t,s){events.push([a,s]);return Number(a===target&&s===0x47c);}};
 const out={field0:-7},descriptor={flag19:1,flag1a:1,flag1b:1},links=createNativeReferenceLink(world);
 return{heap,world,owner,target,other,first,second,out,events,heads,links,run:(mode=3)=>createNativeGoalMotheringFilter(world).filter(descriptor,owner,mode,0,out,first,second,{}, {}, {})};
}
test('captured WORD partner lookup publishes real owning secondary reference and retains one ring link',()=>{
 const f=fixture();assert.equal(f.run(),100);assert.equal(f.first.fieldc,null);assert.equal(f.second.fieldc,f.target);assert.equal(f.out.field0,98);assert.equal(f.heads.get(f.target).field4,f.second);assert.equal(f.second.field4,f.heads.get(f.target));assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('mode1 stops after age gates without registry access or scratch',()=>{
 const f=fixture();delete f.world.getNativeGoalMotheringFilterStackBytes;delete f.world.global66a860;assert.equal(f.run(1),0);assert.deepEqual(f.events.map(x=>x[1]),[0x47c,0x480]);assert.equal(f.out.field0,-7);
});
test('different borrowed secondary target rejects after lookup while preserving both caller references',()=>{
 const f=fixture();f.links.assign(f.second,f.other);assert.equal(f.run(),0);assert.equal(f.second.fieldc,f.other);assert.equal(f.first.fieldc,null);assert.equal(f.heads.get(f.target).field4,f.heads.get(f.target));assert.equal(f.out.field0,-7);assert.equal(f.heap.stackDiagnostics().frames,0);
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
 assert.equal(g.run(),100);assert.equal(g.first.fieldc,null);assert.equal(g.second.fieldc,null);assert.equal(g.out.field0,98);
});

test('selected partner has no age predicate; first type4 rejects without normalization',()=>{const f=fixture();assert.equal(f.run(),100);assert.ok(f.events.every(([a])=>a===f.owner));const g=fixture();g.links.assign(g.first,g.other);g.world.invokeNativeGoalCandidateOwnerVirtual=(a,t,s)=>s===0x18c?4:0;assert.equal(g.run(),0);assert.equal(g.first.fieldc,g.other);assert.equal(g.out.field0,-7);});
test('native link failure unwinds selected temporary after first normalization',()=>{const f=fixture(),original=f.world.resolveReferenceLinkHead;f.world.resolveReferenceLinkHead=a=>{if(a===f.target)throw Object.assign(Error('native link'),{nativeCode:7});return original(a);};assert.throws(()=>f.run(),/native link/);assert.equal(f.first.fieldc,null);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.out.field0,-7);});
test('embedded registry reloads matching pointer slot after WORD comparison',()=>{const f=fixture();delete f.world.global66a860;let reads=0;const rows=[f.other,f.owner];Object.defineProperty(rows,2,{get(){return ++reads===1?f.target:f.other;}});f.world.global66a85c={field0:rows,field4:3};assert.equal(f.run(),100);assert.equal(reads,2);assert.equal(f.second.fieldc,f.other);});
