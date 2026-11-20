import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {observeState,observeApproach,recordCurrent} from './native-snow-sled-ride-fixture.mjs';
import {createNativeRuntimeMemory,nativeRuntimeMemoryFor} from '../../web/shared/native-runtime-memory.js';
function fixture(){
 const h=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),sled=h.hostServices.allocateNativePetConstruction(0x3c80),world={getShlGlobals:()=>({field368:4})};
 sled.execution={field3c24:{field112:2}};
 const pet={execution:{field3b7c:{fieldc:sled},field4b1c:sled,field3d50:{field14:[{field40:{}}]}}};
 const p={world,pet,sled,rows:[],approach:[],history:[],firstObservedLoss:null,selected:true,goalId:7,error:null,overflow:false};globalThis.__sledRideProbe=p;return p;
}
test('selected observer forwards arguments, suspension and exact return once',()=>{
 const p=fixture(),signal={},result={};let count=0;
 const g=observeState(p.world,p.pet,1,0,function*(...args){count++;assert.deepEqual(args,[p.pet,1,0]);assert.equal(yield signal,7);return result;});
 assert.deepEqual(g.next(),{value:signal,done:false});assert.equal(p.rows[0].completed,false);
 assert.deepEqual(g.next(7),{value:result,done:true});assert.equal(count,1);assert.equal(p.rows[0].completed,true);
 delete globalThis.__sledRideProbe;
});
test('original thrown identity and generator finally survive observation',()=>{
 const p=fixture(),error={nativeCode:9};let retired=0;
 const g=observeState(p.world,p.pet,0,1,function*(){try{yield 1;throw error;}finally{retired++;}});
 g.next();assert.throws(()=>g.next(),e=>e===error);assert.equal(retired,1);assert.equal(p.rows[0].completed,false);
 delete globalThis.__sledRideProbe;
});
test('metadata failure and overflow do not suppress native calls',()=>{
 const p=fixture();let calls=0;p.world.getShlGlobals=()=>{throw Error('metadata');};
 assert.equal(observeState(p.world,p.pet,0,0,function*(){calls++;return 8;}).next().value,8);assert.match(p.error,/metadata/);
 p.rows=Array(1500).fill({});assert.equal(observeState(p.world,p.pet,0,0,function*(){calls++;return 9;}).next().value,9);
 assert.equal(calls,2);assert.equal(p.overflow,true);delete globalThis.__sledRideProbe;
});
test('unselected actor bypasses all metadata and preserves continuation',()=>{
 const p=fixture();p.world.getShlGlobals=()=>assert.fail('must not sample');const other={};
 const g=observeState(p.world,other,0,0,function*(a){assert.equal(a,other);yield 3;return 4;});
 assert.equal(g.next().value,3);assert.equal(g.next().value,4);assert.equal(p.rows.length,0);delete globalThis.__sledRideProbe;
});


test('approach wrapper preserves throw/return/finally and immutable first observed goal loss',()=>{
 const p=fixture();p.pet.execution.field3d50.field14[0].field4=7;
 p.world.nextRandom=()=>assert.fail('observer must not draw RNG');
 const token={field4:9,field34:1,field38:0,field14:p.sled};let done=0;
 const g=observeApproach(p.world,p.pet,'plan',token,function*(){try{yield 1;return 42;}finally{done++;}});
 assert.equal(g.next().value,1);assert.deepEqual(g.return(8),{value:8,done:true});assert.equal(done,1);assert.equal(p.approach[0].completed,false);
 const error={nativeCode:5},q=observeApproach(p.world,p.pet,'goal',token,function*(){try{yield 2;}finally{done++;}});
 q.next();assert.throws(()=>q.throw(error),e=>e===error);assert.equal(done,2);
 p.pet.execution.field3d50.field14[0].field4=12;p.pet.execution.field3d50.field14[0].field14={execution:{field3694:77,field0:{module:{container:'Catz/Calico.cat'},rva:123}}};recordCurrent(p);const first=p.firstObservedLoss;assert.deepEqual(first.goalTargetInfo,{id:77,module:'Catz/Calico.cat',rva:123});assert.ok(Object.isFrozen(first.goalTargetInfo));
 p.pet.execution.field3d50.field14[0].field4=23;recordCurrent(p);
 assert.equal(p.firstObservedLoss,first);assert.equal(first.goal,12);assert.equal(p.history.at(-1).goal,23);assert.ok(Object.isFrozen(first));
 delete globalThis.__sledRideProbe;
});


test('approach observes actual allocation retirement without reading dead token fields',()=>{
 for(const kind of ['goal','plan']){
  const p=fixture(),h=nativeRuntimeMemoryFor(p.sled),raw=h.hostServices.allocateNativePetConstruction(kind==='goal'?0x140:0x70),token=createNativeHeapRecordViews(h,raw).record(0,raw.length);
  token.field4=3;token.field34=1;token.field38=0;
  const task=observeApproach(p.world,p.pet,kind,token,function*(){h.hostServices.freeNativePetConstruction(raw);return 73;});
  assert.deepEqual(task.next(),{value:73,done:true});assert.equal(p.error,null);
  assert.equal(p.approach[0].before.retired,false);assert.equal(p.approach[0].after.retired,true);
  assert.equal('retry' in p.approach[0].before,kind==='goal');assert.equal('attempts' in p.approach[0].before,kind==='plan');
  delete globalThis.__sledRideProbe;
 }
});


test('scoped world marker matches root while foreign worlds and other owners remain excluded',()=>{
 const p=fixture(),scope=root=>new Proxy(root,{get(t,k,r){return k===Symbol.for('petz.native.scopedWorldTarget')?t:Reflect.get(t,k,r);}}),token={};
 const scoped=scope(p.world);
 observeState(scoped,p.pet,0,0,function*(){return 1;}).next();assert.equal(p.rows.length,1);
 observeApproach(scoped,p.pet,'plan',token,function*(){return 2;}).next();assert.equal(p.approach.length,1);
 for(const [world,owner] of [[scope({}),p.pet],[scoped,{}]]){
  assert.equal(observeApproach(world,owner,'plan',token,function*(){return 3;}).next().value,3);
  assert.equal(observeState(world,owner,0,0,function*(){return 4;}).next().value,4);
 }
 assert.equal(p.approach.length,1);assert.equal(p.rows.length,1);delete globalThis.__sledRideProbe;
});
