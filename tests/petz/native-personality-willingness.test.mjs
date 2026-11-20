import {createNativeRelationshipManager} from '../../web/petz/native-relationship-manager.js';
import {constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePersonalityWillingness} from '../../web/petz/native-personality-willingness.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {NATIVE_HART_TABLES} from '../../web/petz/native-hart-construction.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),alloc=heap.hostServices.allocateNativePetConstruction,events=[];
 const personality=alloc(24),attitudes=alloc(16),values=alloc(22*32),manager=alloc(0x48);manager.fill(0);const actor={execution:{field4b64:{field5bb84:attitudes,field5bb7c:manager}}};heap.writePointer(personality,20,actor);heap.writePointer(attitudes,4,values);new DataView(attitudes.buffer).setInt32(8,22,true);
 for(let i=0;i<22;i++){const row=createNativeHeapRecordViews(heap,values).record(i*32,32);row.field4=40;row.fieldc=100;}
 const world={...heap.hostServices,global66acf8:null,nextUnixTime:()=>{events.push('time');return 1234;},getNativePersonalityWillingnessStackBytes:n=>new Uint8Array(n).fill(0xa5),freeNativePetConstruction:raw=>{events.push('free');heap.hostServices.freeNativePetConstruction(raw);}};
 return{heap,alloc,personality,actor,manager,world,events,api:createNativePersonalityWillingness(world)};}
test('willingness constructs and frees actual22 wildcard rows before relationship result',()=>{
 const f=fixture();let freed=false;
 f.world.freeNativePetConstruction=raw=>{const bytes=f.heap.bytes(raw),v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);assert.equal(bytes.length,22*32);
  for(let i=0;i<22;i++){const p=i*32;assert.equal(v.getUint32(p,true),0x5b6888);assert.equal(v.getInt32(p+4,true),-1);assert.equal(v.getInt32(p+8,true),0);assert.equal(v.getInt32(p+12,true),100);assert.equal(v.getUint32(p+16,true),1);assert.equal(v.getInt32(p+20,true),0);assert.equal(v.getInt32(p+24,true),60);assert.equal(v.getInt32(p+28,true),0);}
  freed=true;f.events.push('free');f.heap.hostServices.freeNativePetConstruction(raw);
 };
 assert.equal(f.api.evaluate(f.personality,{field4:-1,field14:null}),50);assert.equal(freed,true);assert.deepEqual(f.events,['time','free']);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('null-target category averages signed entries and updates maximum timestamp after temporary destruction',()=>{
 const f=fixture(),categories=f.alloc(20),indices=f.alloc(8),values=f.alloc(8),times=f.alloc(8);categories.fill(0);f.heap.writePointer(f.manager,24,categories);new DataView(f.manager.buffer).setInt32(28,1,true);f.heap.writePointer(categories,4,indices);new DataView(categories.buffer).setInt32(8,2,true);new DataView(categories.buffer).setUint16(16,20000,true);
 new Int32Array(indices.buffer).set([0,1]);new Int32Array(values.buffer).set([-41,20]);new Int32Array(times.buffer).set([5,12]);f.heap.writePointer(f.manager,36,values);f.heap.writePointer(f.manager,48,times);
 const time={field0:999};assert.equal(f.api.evaluateAt(f.personality,{field4:-1,field14:null},time),40);assert.equal(time.field0,12);assert.deepEqual(f.events,['free']);
});
test('invalid goal lookup occurs after attitude cleanup and releases native stack on AV',()=>{const f=fixture();f.world.getNativeGoalRegistry=()=>{assert.deepEqual(f.events,['time','free']);return{field4:0,field0:[]};};assert.throws(()=>f.api.evaluate(f.personality,{field4:4,field14:null}),e=>e.nativeCode===0xc0000005);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('manually malformed matched zero-length category retains original signed divide fault',()=>{const f=fixture(),rows=f.alloc(20);rows.fill(0);new DataView(rows.buffer).setUint16(16,20000,true);f.heap.writePointer(f.manager,24,rows);new DataView(f.manager.buffer).setInt32(28,1,true);assert.throws(()=>f.api.evaluate(f.personality,{field4:-1,field14:null}),e=>e.nativeCode===0xc0000094);assert.equal(f.heap.stackDiagnostics().frames,0);});

for(const nonpet of [false,true])test(`nonnull ${nonpet?'Hart':'pet'} relationship matches GUID and WORD id without timestamp update`,()=>{
 const f=fixture(),identities=f.alloc(36),categories=f.alloc(20),firstIndices=f.alloc(4),secondIndices=f.alloc(4),values=f.alloc(4);identities.fill(0);categories.fill(0);new Int32Array(firstIndices.buffer)[0]=0;new Int32Array(secondIndices.buffer)[0]=0;new Int32Array(values.buffer)[0]=37;
 f.heap.writePointer(f.manager,12,identities);new DataView(f.manager.buffer).setInt32(16,1,true);f.heap.writePointer(f.manager,24,categories);new DataView(f.manager.buffer).setInt32(28,1,true);f.heap.writePointer(f.manager,36,values);
 f.heap.writePointer(identities,4,firstIndices);new DataView(identities.buffer).setInt32(8,1,true);new DataView(identities.buffer).setUint16(32,nonpet?206:42,true);identities.fill(nonpet?0:7,16,32);
 f.heap.writePointer(categories,4,secondIndices);new DataView(categories.buffer).setInt32(8,1,true);new DataView(categories.buffer).setUint16(16,20000,true);
 const target={execution:{field0:nonpet?NATIVE_HART_TABLES.root:{address:0x5b88c0},field3692:42,get field39b4(){assert.equal(nonpet,false,'Nonpet identities use a zero GUID');return new Uint8Array(16).fill(7);}}};f.world.uuidEqual=(a,b)=>{assert.deepEqual([...a],[...b]);return 1;};
 const time={field0:999};assert.equal(f.api.adjustment(f.manager,{field4:-1,field14:target},time),37);assert.equal(time.field0,0);
});


test('comparison reloads opposite allocation after its wildcard read before comparison',()=>{
 const events=[], old={get field4(){events.push('wildcard');return 3;}},live={field4:4},own={field4:2,fieldc:100,flag10:1};let reads=0;
 const other={get field4(){events.push('other');return ++reads===1?[old]:[live];}},attitudes={field8:1,get field4(){events.push('own');return[own];}};
 const api=createNativePersonalityWillingness({compareNativePersonalityDataValue4be290(a,b){events.push('compare');assert.equal(a,own);assert.equal(b,live);return 40;}});
 assert.equal(api.compare(attitudes,other),40);assert.deepEqual(events,['own','other','wildcard','other','own','compare','own']);
});

test('relationship return captures identity indices before values and reads captured index afterward',()=>{
 const events=[],old={field0:0},replacement={field0:1};let reads=0;
 const identity={field8:1,field10:new Uint8Array(16),field20:7,get field4(){events.push('indices');reads++;return reads===1?old:replacement;}};
 const category={field8:1,field10:20000,field4:{field0:0}};
 const manager={field10:1,fieldc:[identity],field1c:1,field18:[category],get field24(){events.push('values');replacement.field0=2;return{field0:10,field4:20,field8:30};}};
 const target={execution:{field0:{address:0x5b88c0},field3692:7,field39b4:new Uint8Array(16)}};
 const api=createNativePersonalityWillingness({global66acf8:null,uuidEqual:()=>1});
 assert.equal(api.adjustment(manager,{field14:target,field4:-1},{field0:99}),30);
 assert.deepEqual(events,['indices','indices','values']);
});


test('legitimate empty manager and a zero-valued native relationship never divide by zero',()=>{
 const f=fixture(),time={field0:999};
 assert.equal(f.api.adjustment(f.manager,{field4:-1,field14:null},time),0);assert.equal(time.field0,0);
 createNativeRelationshipManager(f.world).add(f.manager,constructNativeSpriteReference({}),20000,0,{});
 const categories=f.heap.readPointer(f.manager,0x18),data=new DataView(f.heap.bytes(categories).buffer,f.heap.bytes(categories).byteOffset);
 assert.equal(data.getInt32(8,true),1); // a neutral value still owns one relationship index.
 assert.equal(f.api.adjustment(f.manager,{field4:-1,field14:null},time),0);assert.equal(time.field0,1234);
 assert.equal(f.api.evaluate(f.personality,{field4:-1,field14:null}),50);
});
