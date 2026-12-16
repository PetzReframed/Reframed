import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,createNativeActorStorage,nativeHeapRecordDwordRuns,tryCopyNativeHeapRecordDwords} from '../../web/petz/native-actor-storage.js';
import {zeroNativeBallStateWords,copyNativeBallStateRaw,clearNativeBallStateRaw,createNativeFrameReference} from '../../web/petz/native-frame-reference.js';
import {createNativeScriptSpriteConstruction} from '../../web/petz/native-script-sprite-construction.js';
import {createNativeScriptAttachmentCore} from '../../web/petz/native-script-attachment-core.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from '../../web/petz/native-reference-link.js';

for(const trigger of ['flag2d48','field3168']){
 test(`frame advance observes a source getter installed by ${trigger} before the copy`,()=>{
  const {source,frame}=actors(),s=source.execution,retained=s.field3168;
  let reads=0;
  const install=()=>Object.defineProperty(s,'field31b8',{configurable:true,get(){reads++;return 123456;}});
  if(trigger==='flag2d48')Object.defineProperty(s,trigger,{configurable:true,set:install});
  else {
   let list=retained;
   Object.defineProperty(s,trigger,{configurable:true,get(){install();return list;},set(value){list=value;}});
  }
  frame.advanceToNextBallState(false);
  assert.equal(s.field3084,123456);assert.equal(reads,1);
  assert.equal(s.field3168,retained);
 });
}
test('BallState runs exclude live pointers only at DWORD starts within each view',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 for(const offset of [0,1,2,3,8,15]){
  const views=createNativeHeapRecordViews(heap,heap.hostServices.allocateNativePetConstruction(288));
  const state=views.record(offset,256),slots=views.pointers;
  for(const count of [1,3,4,19,57]){
   const begin=offset+4,end=begin+4*count;
   const eligible=()=>Boolean(nativeHeapRecordDwordRuns(state,4,state,4,count));
   slots.clear();
   slots.add(end-4);
   assert.equal(eligible(),false);
   slots.add(end);
   slots.delete(end-4);
   for(let slot=begin-4;slot<=end;slot++){
    slots.add(slot);
    assert.equal(eligible(),slot<begin||slot>=end||(slot-begin)%4!==0);
    slots.delete(slot);
   }
   assert.ok(eligible());
  }
 }
});
test('BallState runs stop converting the view offset at an own field override',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const views=createNativeHeapRecordViews(heap,heap.hostServices.allocateNativePetConstruction(32));
 let conversions=0;
 const state=views.record({valueOf(){conversions++;return 0;}},16);
 Object.defineProperty(state,'field4',{get(){throw Error('unexpected read');}});
 conversions=0;
 assert.equal(nativeHeapRecordDwordRuns(state,0,state,0,4),null);
 assert.equal(conversions,1);
});
test('a repeated BallState range check still inspects a different offset or actor',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const make=()=>createNativeHeapRecordViews(heap,heap.hostServices.allocateNativePetConstruction(16)).record(0,16);
 const a=make(),b=make();
 assert.ok(nativeHeapRecordDwordRuns(a,0,a,0,2));
 Object.defineProperty(a,'fieldc',{get(){throw Error('unexpected read');}});
 Object.defineProperty(b,'field4',{get(){throw Error('unexpected read');}});
 assert.equal(nativeHeapRecordDwordRuns(a,8,a,0,2),null);
 assert.equal(nativeHeapRecordDwordRuns(b,0,a,0,2),null);
 assert.equal(nativeHeapRecordDwordRuns(a,8,a,8,2),null);
 assert.ok(nativeHeapRecordDwordRuns(a,0,a,0,2));
});
test('a frame reset runs each setter in order before restoring a null retained list and failing',()=>{
 const writes=[],state=new Proxy({field3168:null},{set(target,key,value){
  writes.push([key,value]);
  return Reflect.set(target,key,value);
 }});
 assert.throws(()=>clearNativeBallStateRaw(state,0x3084,{}),/reference list/);
 const expected=Array.from({length:77},(_,i)=>['field'+(0x3084+i*4).toString(16),0]);
 assert.deepEqual(writes,[...expected,['field3168',null]]);
});
test('BallState resets keep live list and trailing setters in order for both actor slots',()=>{
 const {source,heap}=actors(),s=source.execution,raw=heap.bytes(source);
 for(const base of [0x3084,0x31b8]){
  const name=offset=>'field'+(base+offset).toString(16);
  const seen=[],prefix=raw.subarray(base,base+0xe4);
  prefix.fill(0x75);
  Object.defineProperty(s,name(0xe4),{set(value){
   assert.equal(value,0);
   assert.equal(prefix.some(Boolean),false);
   seen.push('list');
   Object.defineProperty(s,name(0xe8),{set(next){assert.equal(next,0);seen.push('tail');}});
  }});
  zeroNativeBallStateWords(s,base);
  assert.deepEqual(seen,['list','tail']);
  assert.equal(raw.subarray(base+0xec,base+0x134).some(Boolean),false);
 }
});
test('a reset clears exactly the 19 words after each retained list',()=>{
 for(const base of [0x3084,0x31b8]){
  const {source,heap}=actors(),s=source.execution,raw=heap.bytes(source);
  raw.fill(0x75,base+0xe8,base+0x134);
  const after=raw[base+0x134];
  zeroNativeBallStateWords(s,base);
  assert.equal(raw.subarray(base,base+0x134).some(Boolean),false);
  assert.equal(raw[base+0x134],after);
 }
});
test('a retained list setter can free a frame before any trailing store',()=>{
 const {source,heap,world}=actors(),s=source.execution,raw=heap.bytes(source);
 raw.fill(0x75,0x316c,0x31b8);
 Object.defineProperty(s,'field3168',{set(){world.freeNativePetConstruction(source);}});
 assert.throws(()=>zeroNativeBallStateWords(s,0x3084),/freed/);
 assert.ok(raw.subarray(0x316c,0x31b8).every(byte=>byte===0x75));
});
test('a throwing BallState setter leaves the following words untouched',()=>{
 const {source,heap}=actors(),s=source.execution,raw=heap.bytes(source);
 raw.fill(0x75,0x3084,0x31b8);
 Object.defineProperty(s,'field3104',{set(){throw Error('reset interrupted');}});
 assert.throws(()=>zeroNativeBallStateWords(s,0x3084),/reset interrupted/);
 assert.equal(raw.subarray(0x3084,0x3104).some(Boolean),false);
 assert.equal(raw.subarray(0x3104,0x31b8).every(byte=>byte===0x75),true);
});
function fixture(count){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),allocate=heap.hostServices.allocateNativePetConstruction;
 const row=()=>{const raw=allocate(Math.max(1,count*16)),views=createNativeHeapRecordViews(heap,raw);for(const n of [0,4,8,12])views.pointers.add(n);return {raw,ref:count?constructNativeSpriteReference(views.record(0,16)):null};};
 const make=()=>{const state={};for(let i=0;i<0x134;i+=4)state['field'+i.toString(16)]=0;const r=row();state.fielde4={field0:r.raw,field4:count,field8:count,fieldc:constructNativeSpriteReference({})};return {state,...r};};
 return {heap,source:make(),destination:make()};
}
test('empty shared malloc storage copies BallState without dereferencing absent rows',()=>{
 const f=fixture(0),retained=f.destination.state.fielde4;f.source.state.fielda0=73;
 copyNativeBallStateRaw(f.destination.state,0,f.source.state,0,{});
 assert.equal(f.destination.state.fielda0,73);assert.equal(f.destination.state.fielde4,retained);assert.equal(retained.field0,f.destination.raw);
});
test('nonempty shared rows retain actual target links and self-assignment preserves them',()=>{
 const f=fixture(1),head={};head.field4=head;head.field8=head;
 const target={field130:{field4:0}},world={resolveReferenceLinkHead:()=>head},links=createNativeReferenceLink(world);
 world.assignBallStateReference=(ref,resource)=>{assert.equal(resource,target);links.assign(ref,resource);};links.assign(f.source.ref,target);
 copyNativeBallStateRaw(f.destination.state,0,f.source.state,0,world);
 assert.equal(f.destination.ref.fieldc,target);assert.equal(f.heap.readPointer(f.destination.raw,12),target);
 assert.equal(head.field4.field4.field4,head);
 copyNativeBallStateRaw(f.destination.state,0,f.destination.state,0,world);
 assert.equal(head.field4.field4.field4,head);links.destroy(f.source.ref,0);links.destroy(f.destination.ref,0);assert.equal(head.field4,head);
});

function actors(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices},make=()=>{const actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x343c),'script');createNativeScriptSpriteConstruction(actor,world).construct(1);return actor;};
 const source=make(),target=make();return{heap,world,source,target,core:createNativeScriptAttachmentCore(world),frame:createNativeFrameReference(source,world)};
}
test('shared frame advance copies all eight real attachment rows and embedded reference, preserving capacity and ring ownership on clear',()=>{
 const f=actors(),s=f.source.execution,head=f.target.execution.field3430;
 f.core.ballAttach(f.source,f.target,0,7);f.core.ballAttach(f.source,f.target,1,0);const current=s.field329c,prior=s.field3168,currentRows=f.heap.owner(current.field0);
 assert.equal(f.heap.bytes(current.field0).length,16);f.frame.advanceToNextBallState(true);
 assert.equal(prior.field4,8);assert.equal(prior.field8,8);const priorRows=f.heap.owner(prior.field0);assert.notEqual(priorRows,currentRows);
 for(let i=0;i<8;i++)assert.equal(f.heap.readPointer(priorRows,i*16+12),i===7?f.target:null);
 assert.equal(prior.fieldc.fieldc,f.target);assert.equal(current.fieldc.fieldc,f.target);
 let links=0;for(let row=head.field4;row!==head;row=row.field4){links++;assert.ok(links<10);}assert.equal(links,4);
 f.core.clearBall(f.source);assert.equal(prior.field4,8);clearNativeBallStateRaw(s,0x3084,f.world);assert.equal(prior.field4,0);assert.equal(prior.field8,8);assert.equal(f.heap.owner(prior.field0),priorRows);assert.equal(head.field4,head);
});
test('shared frame advance grows an existing retained array and detaches its relocated references before shrinking',()=>{
 const f=actors(),s=f.source.execution;f.core.ballAttach(f.source,f.target,0,0);f.frame.advanceToNextBallState(false);const old=f.heap.owner(s.field3168.field0);
 f.core.ballAttach(f.source,f.target,0,7);f.frame.advanceToNextBallState(false);assert.throws(()=>f.heap.bytes(old),/freed/);assert.equal(s.field3168.field4,8);
 f.core.clearBall(f.source);f.frame.advanceToNextBallState(false);assert.equal(s.field3168.field4,0);assert.equal(s.field3168.field8,8);assert.equal(f.target.execution.field3430.field4,f.target.execution.field3430);
});
test('shared frame hooks remain live and retain the original world receiver',()=>{
 const f=actors();f.core.ballAttach(f.source,f.target,0,2);let calls=0;
 f.world.ballStateCapacity=function(list,count){assert.equal(this,f.world);assert.equal(count,3);calls++;return 5;};
 f.frame.advanceToNextBallState(false);assert.equal(calls,1);assert.equal(f.source.execution.field3168.field8,5);
});

test('cached field spelling preserves live aliases, pointer promotion and forward callback order',()=>{
 const f=actors(),s=f.source.execution,d=f.target.execution;
 copyNativeBallStateRaw(d,0x3084,s,0x31b8,f.world); // warm the spelling cache
 const opaque={identity:'promoted pointer'},trace=[];
 Object.defineProperty(s,'field31b8',{configurable:true,get(){trace.push('read first');s.field31bc=opaque;return 91;}});
 Object.defineProperty(d,'field3084',{configurable:true,set(v){trace.push(['write first',v]);}});
 Object.defineProperty(d,'field3088',{configurable:true,set(v){trace.push(['write next',v]);}});
 copyNativeBallStateRaw(d,0x3084,s,0x31b8,f.world);
 assert.deepEqual(trace,['read first',['write first',91],['write next',opaque]]);
 assert.equal(s.field31bc,opaque);
});

test('warm field-name cache never bypasses invalid words or shared allocation lifetime',()=>{
 const f=actors(),s=f.source.execution,d=f.target.execution;
 copyNativeBallStateRaw(d,0x3084,s,0x31b8,f.world);
 s.field31b8=123;Object.defineProperty(s,'field31bc',{configurable:true,get:()=>undefined});
 assert.throws(()=>copyNativeBallStateRaw(d,0x3084,s,0x31b8,f.world),/field31bc signed DWORD/);
 assert.equal(d.field3084,123);
 f.world.freeNativePetConstruction(f.source);
 assert.throws(()=>copyNativeBallStateRaw(d,0x3084,s,0x31b8,f.world),/freed/);
});

test('guarded raw copy agrees with the property path for real retained arrays and all scalar bit patterns',()=>{
 const f=actors(),slow=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x343c),'script');createNativeScriptSpriteConstruction(slow,f.world).construct(1);
 const s=f.source.execution,d=f.target.execution;let bits=0x12345678;
 for(let i=0;i<77;i++)if(i!==57){bits=(Math.imul(bits,1664525)+1013904223)|0;s['field'+(0x31b8+i*4).toString(16)]=bits;}
 f.core.ballAttach(f.source,f.target,0,7);f.core.ballAttach(f.source,f.target,1,0);
 const slowProperties=new Proxy(slow.execution,{});f.heap.bindView(slowProperties,f.heap.owner(slow));
 const retained=d.field3168;assert.equal(tryCopyNativeHeapRecordDwords(d,0x3084,s,0x31b8,57),true);
 copyNativeBallStateRaw(d,0x3084,s,0x31b8,f.world);copyNativeBallStateRaw(slowProperties,0x3084,s,0x31b8,f.world);
 for(let i=0;i<77;i++)if(i!==57)assert.equal(d['field'+(0x3084+i*4).toString(16)],slow.execution['field'+(0x3084+i*4).toString(16)]);
 assert.equal(d.field3168,retained);assert.equal(d.field3168.field4,8);assert.equal(slow.execution.field3168.field4,8);
 for(let i=0;i<8;i++)assert.equal(f.heap.readPointer(f.heap.owner(d.field3168.field0),i*16+12),f.heap.readPointer(f.heap.owner(slow.execution.field3168.field0),i*16+12));
 assert.equal(d.field3168.fieldc.fieldc,f.target);assert.equal(slow.execution.field3168.fieldc.fieldc,f.target);
 clearNativeBallStateRaw(d,0x3084,f.world);clearNativeBallStateRaw(slow.execution,0x3084,f.world);f.core.clearBall(f.source);
 assert.equal(f.target.execution.field3430.field4,f.target.execution.field3430);
});

test('invalid source pointer rejects fast eligibility then preserves original partial-write failure prefix',()=>{
 const f=actors(),s=f.source.execution,d=f.target.execution,retained=d.field3168;
 for(let i=0;i<77;i++)if(i!==57){s['field'+(0x31b8+i*4).toString(16)]=i+99;d['field'+(0x3084+i*4).toString(16)]=-1;}
 f.world.freeNativePetConstruction(f.heap.owner(s.field329c));
 assert.throws(()=>copyNativeBallStateRaw(d,0x3084,s,0x31b8,f.world),/freed/);
 for(let i=0;i<57;i++)assert.equal(d['field'+(0x3084+i*4).toString(16)],i+99);
 assert.equal(d.field3168,retained);assert.equal(d.field316c,-1);
});

test('retained-pointer callback observes copied prefix and can promote the trailing scalar range',()=>{
 const f=actors(),s=f.source.execution,d=f.target.execution,incoming=s.field329c,opaque={tail:'pointer'};let reads=0;
 s.field31b8=173;Object.defineProperty(s,'field329c',{configurable:true,get(){reads++;assert.equal(d.field3084,173);if(reads===1)s.field32a0=opaque;return incoming;}});
 copyNativeBallStateRaw(d,0x3084,s,0x31b8,f.world);
 assert.equal(reads,2);assert.equal(d.field316c,opaque);
});

test('shared shifted overlap retains forward propagation and failure after destination-pointer restore',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),raw=heap.hostServices.allocateNativePetConstruction(0x138),views=createNativeHeapRecordViews(heap,raw),memory=views.record(0,0x138);
 for(let i=0;i<=0x134;i+=4)memory['field'+i.toString(16)]=i;
 const retained={};memory.fielde4={};memory.fielde8=retained;
 assert.throws(()=>copyNativeBallStateRaw(memory,4,memory,0,{}),/source reference list/);
 assert.equal(memory.fielde8,retained);
 const data=new DataView(raw.buffer,raw.byteOffset,raw.length);for(let i=4;i<=0x134;i+=4)if(i!==0xe8)assert.equal(data.getUint32(i,true),0);
});

test('raw eligibility rejects decorators, widths, promoted pointers, foreign heaps and shifted overlap without writes',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),raw=heap.hostServices.allocateNativePetConstruction(64),v=createNativeHeapRecordViews(heap,raw),s=v.record(0,32),d=v.record(32,32);
 s.field0=17;d.field0=91;assert.equal(tryCopyNativeHeapRecordDwords(d,0,s,0,4),true);assert.equal(d.field0,17);
 let reads=0;Object.defineProperty(s,'field0',{configurable:true,get(){reads++;return 22;}});d.field0=91;
 assert.equal(tryCopyNativeHeapRecordDwords(d,0,s,0,4),false);assert.equal(reads,0);assert.equal(d.field0,91);delete s.field0;
 v.pointers.add(4);assert.equal(tryCopyNativeHeapRecordDwords(d,0,s,0,4),false);v.pointers.delete(4);
 assert.equal(tryCopyNativeHeapRecordDwords(s,4,s,0,4),false);assert.equal(tryCopyNativeHeapRecordDwords(d,24,s,0,4),false);
 for(const types of[{bytes:[4]},{words:[4]},{unsigned:[4]}]){const other=createNativeHeapRecordViews(heap,heap.hostServices.allocateNativePetConstruction(32)).record(0,32,types);assert.equal(tryCopyNativeHeapRecordDwords(d,0,other,0,4),false);}
 const foreign=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),other=createNativeHeapRecordViews(foreign,foreign.hostServices.allocateNativePetConstruction(32)).record(0,32);assert.equal(tryCopyNativeHeapRecordDwords(d,0,other,0,4),false);
 heap.hostServices.freeNativePetConstruction(raw);assert.equal(tryCopyNativeHeapRecordDwords(d,0,s,0,4),false);
});

test('a long DWORD range cannot reuse a shorter range at a different offset',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const raw=heap.hostServices.allocateNativePetConstruction(4100);
 const state=createNativeHeapRecordViews(heap,raw).record(0,4100);
 assert.equal(tryCopyNativeHeapRecordDwords(state,4,state,4,1),true);
 Object.defineProperty(state,'field1000',{value:1});
 assert.equal(tryCopyNativeHeapRecordDwords(state,0,state,0,1025),false);
 assert.equal(tryCopyNativeHeapRecordDwords(state,4,state,4,1),true);
});

function projectedStates(sourceMemory){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),memory=sourceMemory?.(heap)??heap;
 const sourceViews=createNativeHeapRecordViews(memory,heap.hostServices.allocateNativePetConstruction(0x134)),destinationViews=createNativeHeapRecordViews(heap,heap.hostServices.allocateNativePetConstruction(0x134));
 const source=sourceViews.record(0,0x134),destination=destinationViews.record(0,0x134);
 for(const state of[source,destination])state.fielde4={field0:null,field4:0,field8:0,fieldc:constructNativeSpriteReference({})};
 source.field0=17;destination.field0=91;
 return{heap,sourceViews,source,destination};
}

// Record fields resolve through the record's prototype, so the observer wraps it.
test('custom prototype traps preserve property-by-property observation rather than preflight reads',()=>{
 const f=projectedStates(),seen=[];
 Object.setPrototypeOf(f.source,new Proxy(Object.getPrototypeOf(f.source),{get(target,key,receiver){if(typeof key==='string')seen.push([key,f.destination.field0]);return Reflect.get(target,key,receiver);}}));
 assert.equal(tryCopyNativeHeapRecordDwords(f.destination,0,f.source,0,57),false);assert.deepEqual(seen,[]);
 copyNativeBallStateRaw(f.destination,0,f.source,0,{});
 assert.equal(seen.length,78);assert.deepEqual(seen.slice(0,2),[['field0',91],['field4',17]]);
});

test('custom pointer-set has accessors are not called by eligibility and retain mutation order',()=>{
 const f=projectedStates(),set=f.sourceViews.pointers,original=Set.prototype.has,seen=[];let getters=0;
 Object.defineProperty(set,'has',{get(){getters++;return offset=>{seen.push([offset,f.destination.field0]);return original.call(set,offset);};}});
 assert.equal(tryCopyNativeHeapRecordDwords(f.destination,0,f.source,0,57),false);assert.equal(getters,0);
 copyNativeBallStateRaw(f.destination,0,f.source,0,{});
 assert.equal(getters,78);assert.equal(seen.length,78);assert.deepEqual(seen.slice(0,2),[[0,91],[4,17]]);
});

test('foreign memory wrappers and wrapped base-access closures retain every live access callback',()=>{
 for(const foreign of[false,true]){
  let accesses=0;const f=projectedStates(heap=>{const original=heap.createByteAccess,provider=foreign?{...heap}:heap;provider.createByteAccess=raw=>{const access=original(raw);return()=>{accesses++;return access();};};return provider;});
  accesses=0;assert.equal(tryCopyNativeHeapRecordDwords(f.destination,0,f.source,0,57),false);assert.equal(accesses,0);
  copyNativeBallStateRaw(f.destination,0,f.source,0,{});
  // A real provider replacement also wraps destination construction/access.
  assert.equal(accesses,foreign?78:157);assert.equal(f.destination.field0,17);
 }
});


test('replaced DataView reads retain interleaved scalar writes and failure prefixes',()=>{
 const f=projectedStates(),original=DataView.prototype.getInt32,seen=[];
 DataView.prototype.getInt32=function(offset,little){
  if(this.buffer===f.sourceViews.backing.buffer){seen.push(offset);if(offset===4){assert.equal(f.destination.field0,17);throw Error('observable read');}}
  return original.call(this,offset,little);
 };
 try{
  assert.equal(tryCopyNativeHeapRecordDwords(f.destination,0,f.source,0,57),false);assert.deepEqual(seen,[]);
  assert.throws(()=>copyNativeBallStateRaw(f.destination,0,f.source,0,{}),/observable read/);
  assert.deepEqual(seen,[0,4]);assert.equal(f.destination.field0,17);assert.equal(f.destination.field4,0);
 }finally{DataView.prototype.getInt32=original;}
});

test('actual frame copy/clear ignores freed resource outside live retained count',async()=>{
 const {createNativeMouseSpriteConstruction}=await import('../../web/petz/native-mouse-sprite-construction.js');const {nativeReferenceRow,constructNativeSpriteReference,createNativeReferenceLink}=await import('../../web/petz/native-reference-link.js');
 const h=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),w={...h.hostServices,getNativeRegionAddStackBytes:n=>new Uint8Array(n)};w.resolveReferenceLinkHead=(a,o)=>(a.execution??a)['field'+o.toString(16)];const make=()=>createNativeMouseSpriteConstruction(w).construct(w.allocateNativePetConstruction(0x3dd4)),actor=make(),toy=make();
 const source=actor.execution.field329c,destination=actor.execution.field3168;
 for(const list of [source,destination]){w.freeNativePetConstruction(list.field0);list.field0=w.allocateNativePetConstruction(64);list.field4=0;list.field8=4;}
 const row=constructNativeSpriteReference(nativeReferenceRow(source.field0,0));createNativeReferenceLink(w).assign(row,toy);source.field4=1;
 const dead=w.allocateNativePetConstruction(16);h.writePointer(source.field0,44,dead);h.writePointer(destination.field0,44,dead);w.freeNativePetConstruction(dead);
 copyNativeBallStateRaw(actor.execution,0x3084,actor.execution,0x31b8,w);assert.equal(destination.field4,1);assert.ok(h.readPointer(h.owner(destination.field0),12)===toy);clearNativeBallStateRaw(actor.execution,0x3084,w);assert.equal(destination.field4,0);
});
