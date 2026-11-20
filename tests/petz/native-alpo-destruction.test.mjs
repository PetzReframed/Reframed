import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAdoptionBackgroundConstruction} from '../../web/petz/native-adoption-background-construction.js';
import {createNativeAlpoDestruction} from '../../web/petz/native-alpo-destruction.js';
import {createNativeHeapRecordViews,nativeActorRetainedView} from '../../web/petz/native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
const module={container:'Area/Adoption Center.env',sha256:'45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6'};
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,global66a094:null,global66a810:{field4c:null,field50:0},getShlGlobals:()=>({flag2d:1})},raw=world.allocateNativePetConstruction(0x3c84),actor=createNativeAdoptionBackgroundConstruction(world).construct(raw,module),freed=[];const free=world.freeNativePetConstruction;world.freeNativePetConstruction=p=>{freed.push(p);free(p);};return{heap,world,actor,freed,api:createNativeAlpoDestruction(world)};}
test('fresh Alpo base releases owned vectors, poses and regions without deleting derived receiver or virtual head',()=>{
 const f=fixture(),s=f.actor.execution,owned=[s.field3c18,s.field3ba0,s.field364c.field4,s.field3430.field110,s.field3168,s.field329c,s.field160,s.field194],derived=s.field3c60;
 f.api.destroy(f.actor);for(const p of owned)assert.ok(f.freed.includes(p));assert.equal(s.field0.address,0x5aa31c);assert.equal(s.field3168,null);assert.equal(s.field329c,null);assert.equal(f.heap.bytes(f.actor).length,0x3c84);assert.equal(f.heap.bytes(derived).length,1);assert.equal(s.field3c78.field4,s.field3c78);
});

test('native final constructor allocation failure unwinds every completed base owner and leaves outer receiver for caller',()=>{
 function attempt(failAt){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),live=new Set(),world={...heap.hostServices,global66a094:null,global66a810:{field4c:null,field50:0},getShlGlobals:()=>({flag2d:1}),getRawMemoryErrorState:()=>({}),reportRawMemoryDiagnostic:()=>{}};let calls=0;
  const alloc=world.allocateNativePetConstruction,free=world.freeNativePetConstruction;
  world.allocateNativePetConstruction=n=>{if(++calls===failAt)return null;const p=alloc(n);live.add(heap.owner(p));return p;};
  world.freeNativePetConstruction=p=>{assert.ok(live.delete(heap.owner(p)),'each owned allocation released exactly once');free(p);};
  const raw=world.allocateNativePetConstruction(0x3c84);let error;
  try{createNativeAdoptionBackgroundConstruction(world).construct(raw,module);}catch(e){error=e;}
  return{heap,raw,live,calls,error};
 }
 const baseline=attempt(-1),failed=attempt(baseline.calls);
 assert.equal(failed.error?.nativeCode,1);assert.equal(failed.error?.parameter,'0');assert.equal(failed.live.size,1);assert.ok(failed.live.has(failed.heap.owner(failed.raw)));
});
test('native event error runs member unwind and preserves original failure without deleting actor',()=>{
 const f=fixture(),error=Object.assign(new Error('native event delivery'),{nativeCode:7});f.world.getShlGlobals=()=>({flag2d:0});f.world.notifyNativeAlpoDestruction4cefd0=(code,...actors)=>{assert.equal(code,11);assert.deepEqual(actors,[f.actor,f.actor,f.actor]);throw error;};
 assert.throws(()=>f.api.destroy(f.actor),e=>e===error);assert.equal(f.actor.execution.field0.address,0x5aa31c);assert.equal(f.actor.execution.field3ba0,null);assert.equal(f.heap.bytes(f.actor).length,0x3c84);
});

test('base reference cleanup unlinks actual shared rings while retaining dead payload and external owners',async()=>{
 const {createNativeReferenceLink}=await import('../../web/petz/native-reference-link.js');const f=fixture(),other=createNativeAdoptionBackgroundConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x3c84),module),head=other.execution.field3c78,links=createNativeReferenceLink(f.world),refs=[f.actor.execution.field3c4c,f.actor.execution.field3b7c,f.actor.execution.field3324];
 for(const ref of refs){ref.fieldc=other;links.link(ref,head);}assert.notEqual(head.field4,head);
 f.api.destroy(f.actor);assert.equal(head.field4,head);assert.equal(head.field8,head);for(const ref of refs){assert.equal(ref.field4,ref);assert.equal(ref.field8,ref);assert.equal(ref.fieldc,other,'base destructor does not clear dead payload');}assert.equal(f.heap.bytes(other).length,0x3c84);
});
test('unregistered actor removal retains native forward duplicate-skip and final dead pointer slot',()=>{
 const f=fixture(),other={};const raw=f.world.allocateNativePetConstruction(16),rows=f.heap.pointerWords(raw);for(const [i,value]of [f.actor,f.actor,other,f.actor].entries())rows[i]=value;f.world.global66a810={field4c:raw,field50:4};
 f.api.unregister(f.actor);assert.equal(f.world.global66a810.field50,2);assert.deepEqual(rows.slice(0,4),[f.actor,other,f.actor,f.actor]);
});

test('event11 uses two registry snapshots, excludes source and reloads registry after first delivery',()=>{
 const f=fixture(),a={execution:{field0:{address:123},flag1c8:0}},b={execution:{field0:{address:456},flag1c8:0}},excluded=f.actor,events=[];
 f.world.global66a85c=[a,excluded];f.world.global66a860=2;
 f.world.invokeNativeSceneCandidateActorVirtual=(actor,table,slot)=>slot===0x68?0:1;
 f.world.invokeNativeAlpoDestructionVirtual=(actor,table,slot,...args)=>{events.push([actor,table,slot,...args]);if(slot===0x460)f.world.global66a85c=[b,excluded];};
 f.api.notify(11,a,b,excluded);assert.deepEqual(events,[[a,a.execution.field0,0x460,a],[b,b.execution.field0,0x790,11,a,b]]);
 assert.ok(f.freed.length>=2,'initial vector and grown snapshot freed');
});
test('ordinary shutdown-disabled constructor unwind completes real event enumeration with empty registry',()=>{
 const f=fixture();f.world.getShlGlobals=()=>({flag2d:0});f.world.global66a85c=null;f.world.global66a860=0;f.api.destroy(f.actor);assert.equal(f.actor.execution.field0.address,0x5aa31c);
});
test('event delivery native exception releases snapshot while host failure retains it',()=>{
 for(const native of [true,false]){const f=fixture(),pet={execution:{field0:{address:0x5b7e28},flag1c8:0}};f.world.global66a85c=[pet];f.world.global66a860=1;const error=native?Object.assign(new Error('native delivery'),{nativeCode:9}):new Error('host boundary');f.world.invokeNativeAlpoDestructionVirtual=()=>{throw error;};const before=f.freed.length;assert.throws(()=>f.api.notify(11,pet,pet,null),e=>e===error);assert.equal(f.freed.length-before,native?2:1);}
});
test('active shutdown Host nulls captured child cells then frees live replaced vector',()=>{
 const f=fixture(),host=f.actor.execution.field3430,first={execution:{field0:{address:111}}},last={execution:{field0:{address:222}}},old=host.field110,replacement=f.world.allocateNativePetConstruction(8);f.world.freeNativePetConstruction(old);
 const original=f.world.allocateNativePetConstruction(8);host.field110=original;host.field114=2;host.flag8=1;f.heap.pointerWords(original)[0]=first;f.heap.pointerWords(original)[1]=null;f.heap.pointerWords(replacement)[0]=first;f.heap.pointerWords(replacement)[1]=last;
 const calls=[];f.world.saveNativeAlpoHost4c18d0=(h,value)=>{assert.equal(h,host);assert.equal(value,1);};
 f.world.invokeNativeAlpoDestructionVirtual=(child,table,slot,value)=>{calls.push([child,table,slot,value]);if(child===first)host.field110=replacement;};
 f.api.destroyHost(f.actor,host);assert.deepEqual(calls,[[first,first.execution.field0,0,1],[last,last.execution.field0,0,1]]);assert.equal(f.heap.pointerWords(original)[0],null);assert.equal(f.freed.at(-1),replacement);assert.equal(host.field110,null);assert.equal(f.heap.bytes(original).length,8,'old backing replacement is not spuriously freed');
});
test('active ordinary Host removes OnceOnly before unavailable callbacks and rereads live child count',()=>{
 const f=fixture(),host=f.actor.execution.field3430,first={execution:{field0:{address:111}}},second={execution:{field0:{address:222}}},raw=f.world.allocateNativePetConstruction(8),calls=[];f.world.freeNativePetConstruction(host.field110);host.field110=raw;host.field114=2;host.flag8=1;host.flag10a=0;host.field9.set([65,0]);f.heap.pointerWords(raw)[0]=first;f.heap.pointerWords(raw)[1]=second;
 f.world.getShlGlobals=()=>({flag2d:0});f.world.saveNativeAlpoHost4c18d0=(h,value)=>calls.push(['save',value]);f.world.removeNativeAlpoHostOption477fd0=key=>calls.push(['remove',key]);f.world.invokeNativeAlpoDestructionVirtual=(child,table,slot,value)=>{calls.push([child,slot,value]);host.field114=1;};
 f.api.destroyHost(f.actor,host);assert.deepEqual(calls,[['save',0],['remove',"Host A's OnceOnly"],[first,0x6c,1]]);assert.equal(host.field110,null);
});


test('event snapshot reads actual global backing and reloads it after predicate mutation',()=>{
 const f=fixture(),a={execution:{field0:{address:123},flag1c8:0}},b={execution:{field0:{address:456},flag1c8:0}},old=f.world.allocateNativePetConstruction(8),next=f.world.allocateNativePetConstruction(4),events=[];
 f.heap.pointerWords(old)[0]=a;f.heap.pointerWords(old)[1]=a;f.heap.pointerWords(next)[0]=b;f.world.global66a85c=old;f.world.global66a860=2;
 f.world.invokeNativeSceneCandidateActorVirtual=(actor,table,slot)=>{if(slot===0x68)return 0;assert.equal(actor,a);f.world.global66a85c=next;f.world.global66a860=1;return 1;};
 f.world.invokeNativeAlpoDestructionVirtual=(actor,table,slot,...args)=>events.push([actor,slot,...args]);
 f.api.notify(2,a,null,null);assert.deepEqual(events,[[b,0x790,2,a,null]]);
});

test('shared Host destruction stores base root before resolving the live displaced head',()=>{const f=fixture(),host=f.actor.execution.field3430,first={field0:null},second={field0:null},events=[];let selected=first;Object.defineProperty(host,'field0',{configurable:true,get:()=>({address:0x5b6930}),set:table=>{events.push(table.address);selected=second;}});host.flag8=0;f.api.destroyHost(null,host,()=>{events.push('head');return selected;});assert.deepEqual(events,[0x5b6930,'head']);assert.equal(first.field0,null);assert.equal(second.field0.address,0x5b6920);});

test('Alpo retires its actual Case-style boundary owner and observers through canonical Ledge deletion',async()=>{
 const {createNativeSpriteBoundary}=await import('../../web/petz/native-sprite-boundary.js'),{createNativeReferenceLink,constructNativeSpriteReference}=await import('../../web/petz/native-reference-link.js');
 const f=fixture(),b=createNativeSpriteBoundary(f.world).construct(f.world.allocateNativePetConstruction(48),{field0:1,field4:2,field8:3,fieldc:4},1,0),vector=b.field1c,ref=constructNativeSpriteReference({});ref.fieldc=b;createNativeReferenceLink(f.world).link(ref,b);f.actor.execution.field3678=b;
 f.api.destroy(f.actor);assert.equal(f.actor.execution.field3678,null);assert.equal(ref.fieldc,null);assert.ok(f.freed.includes(vector));assert.ok(f.freed.includes(b));assert.equal(f.heap.diagnostics().heapAllocations,2,'only outer actor and derived allocation remain');
});
test('Alpo boundary override retains captured table and only clears ownership after successful deletion',async()=>{
 const {createNativeSpriteBoundary}=await import('../../web/petz/native-sprite-boundary.js');const f=fixture(),b=createNativeSpriteBoundary(f.world).construct(f.world.allocateNativePetConstruction(48),{field0:0,field4:0,field8:0,fieldc:0},0,0),table=b.field0,error=Error('platform unavailable');f.actor.execution.field3678=b;
 f.world.invokeNativeAlpoDestructionVirtual=(owner,t,slot,flags)=>{assert.equal(owner,b);assert.equal(t,table);assert.equal(slot,8);assert.equal(flags,1);throw error;};assert.throws(()=>f.api.destroy(f.actor),e=>e===error);assert.equal(f.actor.execution.field3678,b);assert.ok(f.heap.bytes(b).length>0);
});

 test('unregister compares actual native addresses when registry published raw before typed construction',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,global66a810:{field4c:null,field50:0}},raw=world.allocateNativePetConstruction(0x3c84),registry=world.allocateNativePetConstruction(12);heap.writePointer(registry,0,raw);const actor=createNativeAdoptionBackgroundConstruction(world).construct(raw,module),other=world.allocateNativePetConstruction(4);heap.writePointer(registry,4,other);heap.writePointer(registry,8,raw);world.global66a810.field4c=registry;world.global66a810.field50=3;assert.notEqual(heap.readPointer(registry,0),actor);assert.equal(heap.token(raw),heap.token(actor));createNativeAlpoDestruction(world).unregister(actor);assert.equal(world.global66a810.field50,1);assert.equal(heap.readPointer(registry,0),other);world.freeNativePetConstruction(actor);assert.equal(heap.readPointer(registry,0),other,'live registry contains no retired actor pointer');
 });
// A pose's retained list (+3168): its published row vector's row 0 reads back as the raw
// allocation. Row destruction keeps every ring write in the bytes.
test('pose list rows are destroyed through the canonical row, never as plain properties of the raw vector',()=>{
 const f=fixture(),s=f.actor.execution,list=nativeActorRetainedView(s.field3168);if(list.field0!==null&&list.field0!==0)f.world.freeNativePetConstruction(list.field0);
 const rows=f.world.allocateNativePetConstruction(32);list.field0=rows;list.field4=2;list.field8=2;
 const v=createNativeHeapRecordViews(f.heap,rows);for(let o=0;o<32;o+=4)v.pointers.add(o);constructNativeSpriteReference(v.record(0,16));const second=constructNativeSpriteReference(v.record(16,16)),target=constructNativeSpriteReference({});createNativeReferenceLink(f.world).link(second,target);
 f.api.destroy(f.actor);assert.ok(f.freed.includes(rows));
 for(const name of ['field4','field8'])assert.equal(Object.getOwnPropertyDescriptor(rows,name)?.value,undefined,name);assert.equal(target.field4,target);assert.equal(target.field8,target);
});
