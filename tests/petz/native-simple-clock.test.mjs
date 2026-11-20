import {withNativeSavedToyReadIdentity} from '../../web/petz/native-saved-toy-read-identity.js';
import {createBrowserOptionPlatform} from '../../web/petz/browser-option-platform.js';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
import {createNativeOptionWriting} from '../../web/petz/native-option-writing.js';
import {createNativeFamilyRoomToyInitialization} from '../../web/petz/native-family-room-toy-initialization.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeSimpleClock} from '../../web/petz/native-simple-clock.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),raw=heap.hostServices.allocateNativePetConstruction(0x3c8c),actor=createNativeActorStorage(heap,raw,'alpo'),s=actor.execution,views=createNativeHeapRecordViews(heap,raw),tail=views.record(0x3c68,24),events=[],frames=[];
 for(let o=0;o<24;o+=4)Object.defineProperty(s,`field${(0x3c68+o).toString(16)}`,{configurable:true,get:()=>tail[`field${o.toString(16)}`],set:v=>{tail[`field${o.toString(16)}`]=v;}});
 s.field0={name:'original'};s.field3c78=-1;
 const tm={field0:0,field4:12,field8:3,fieldc:4,field10:5,field14:126,field18:2,field1c:100,field20:1};
 const world={...heap.hostServices,getNativeSimpleClockStackBytes:(_a,n)=>{const b=new Uint8Array(n).fill(0xa5);frames.push(b);return b;},nextUnixTime:()=>123,localtime:()=>tm,nextRandom:()=>0};
 const virtual=(a,t,slot,...args)=>{events.push([slot,t,...args]);if(world.dispatch)return world.dispatch(a,t,slot,...args);if(slot===0x21c)return null;};
 return{heap,raw,actor,s,events,frames,tm,world,api:createNativeSimpleClock(world,virtual)};
}
test('minute sound copies all nine tm fields, deduplicates second zero, and never uses Cuckoo tail',()=>{
 const f=fixture();f.api.runUpdate(f.actor,()=>f.events.push(['base']));
 assert.deepEqual(f.events.map(e=>e[0]),['base',0x48,0x1f8,0x21c,0x2a4]);
 assert.equal(f.s.field3c78,12);assert.deepEqual(f.events.at(-1).slice(3),[3,0,100,0,0]);
 const d=new DataView(f.frames[0].buffer);assert.deepEqual(Array.from({length:9},(_,i)=>d.getInt32(4+i*4,true)),Object.values(f.tm));
 f.events.length=0;f.api.runUpdate(f.actor,()=>{});assert.ok(!f.events.some(e=>e[0]===0x2a4));
 f.tm.field4=13;f.tm.field0=1;f.api.runUpdate(f.actor,()=>{});assert.equal(f.s.field3c78,12);
 f.tm.field0=0;f.api.runUpdate(f.actor,()=>{});assert.equal(f.s.field3c78,13);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('Host automatic bytes survive inherited suspension and read live root on resume; held gate skips time',()=>{
 const f=fixture(),replacement={name:'changed'},task=f.api.runUpdateTask(f.actor,function*(){yield 'pending';f.s.field0=replacement;});
 assert.equal(task.next().value,'pending');assert.equal(f.heap.stackDiagnostics().bytes,40);assert.equal(f.events.length,0);
 f.world.dispatch=(_a,t,slot)=>{assert.equal(t,replacement);if(slot===0x21c)return{holder:true};};f.world.nextUnixTime=()=>{throw Error('held must skip time');};
 assert.equal(task.next().done,true);assert.equal(f.s.field3c78,-1);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('tm copy is complete before callbacks; sound reuses copied seconds/minute automatic storage',()=>{
 const f=fixture(),tm=f.tm;Object.defineProperty(tm,'field20',{get(){tm.field0=59;tm.field4=59;return 7;},enumerable:true});
 f.world.dispatch=(_a,_t,slot,out)=>{if(slot===0x21c)return null;if(slot===0x2a4){assert.equal(out.field0,0);assert.equal(out.field4,12);out.field0=55;}};
 f.api.runUpdate(f.actor,()=>{});assert.equal(f.s.field3c78,12);assert.equal(new DataView(f.frames[0].buffer).getInt32(4,true),55);
});
test('foley5 retains pre-rand table, selects indices0..2 and other events call inherited body with frame live',()=>{
 for(const n of[0,4,8]){const f=fixture(),old=f.s.field0;f.world.nextRandom=()=>{f.s.field0={new:true};return n;};f.api.foley(f.actor,5,-1);assert.equal(f.events[0][1],old);assert.equal(f.events[0][3],n/4);assert.equal(f.frames[0].length,20);}
 const f=fixture();f.world.playNativeSimpleClockBaseFoley=(a,event,flavor)=>{assert.equal(f.heap.stackDiagnostics().bytes,20);assert.deepEqual([a,event,flavor],[f.actor,7,4]);return 19;};assert.equal(f.api.foley(f.actor,7,4),19);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('drawing calls inherited Alpo then the live face table without touching film or Cuckoo overlay',()=>{
 const f=fixture(),replacement={face:true},destination={};f.world.drawNativeSimpleClockBase=(...args)=>{assert.deepEqual(args,[f.actor,1,2,destination,3]);f.s.field0=replacement;};
 f.api.draw(f.actor,1,2,destination,3);assert.deepEqual(f.events,[[0x2ec,replacement,destination]]);
});
test('inherited face draws both actual clock hands in palette244 from the small face rectangle',()=>{
 const f=fixture(),lines=[];Object.assign(f.s,{field3c68:100,field3c6c:200,field3c70:140,field3c74:240});
 f.world.getNativeClockHandsStackBytes=(_a,n)=>new Uint8Array(n);
 f.world.drawNativeClockHand=(destination,start,end,color)=>lines.push([destination,start.field0,start.field4,end.field0,end.field4,color]);
 f.tm.field4=0;f.tm.field8=3;const destination={};f.api.hands(f.actor,destination);
 assert.deepEqual(lines,[[destination,120,220,120,202,244],[destination,120,220,132,220,244]]);assert.equal(f.heap.stackDiagnostics().frames,0);
});
function dropFixture(){
 const f=fixture(),rect={field0:100,field4:100,field8:140,fieldc:120},region={field0:f.world.allocateNativePetConstruction(32),field4:2,field1c:90,field20:90,field24:150,field28:130,field2c:null};
 const d=new DataView(region.field0.buffer,region.field0.byteOffset,region.field0.length);[100,100,120,120,120,100,140,120].forEach((n,i)=>d.setInt32(i*4,n,true));
 new DataView(f.raw.buffer,f.raw.byteOffset).setFloat64(0x3bd0,1,true);f.s.field3b64={};
 Object.assign(f.world,{global66a338:null,enumerateNativeSimpleClockDrop(){},castNativeSimpleClockArea:()=>({field0:{}}),getNativeSimpleClockRegion:(_a,_t,n)=>{assert.equal(n,3);return region;},releaseNativeSimpleClock:(_a,x,y)=>f.events.push(['release',x,y]),dispatch:(a,t,slot,...args)=>{if(slot===0x28)return rect;if(slot===0x174)a.execution.flag3669=args[0];}});
 return{...f,rect,region};
}
test('clock drop sums original region coverage then mounts with exact groups; rejected drops preserve caller groups',()=>{
 for(const reject of[false,true]){const f=dropFixture(),baseline=f.heap.diagnostics().heapAllocations;if(reject)f.region.field4=1;f.api.dropped(f.actor,'fall','rest');assert.equal(f.s.flag3669,reject?1:0);assert.equal(f.s.field3b6c,reject?0:-50000);assert.deepEqual(f.events.at(-1),reject?['release','fall','rest']:['release','MountedA','HangingA']);assert.equal(f.heap.diagnostics().heapAllocations,baseline);assert.equal(f.heap.stackDiagnostics().frames,0);}
});
test('clock drop query uses captured row storage then reloads target after own rectangle callback',()=>{
 const f=dropFixture(),one={execution:{field0:{one:true}}},two={execution:{field0:{two:true}}};let vector;
 f.world.enumerateNativeSimpleClockDrop=(_a,out)=>{vector=out;f.world.freeNativePetConstruction(out.field0);out.field0=f.world.allocateNativePetConstruction(4);f.heap.writePointer(out.field0,0,one);out.field4=1;out.field8=1;};
 f.world.dispatch=(a,t,slot,...args)=>{if(slot===0x214)return 1;if(slot===0x28){if(a===f.actor){f.heap.writePointer(vector.field0,0,two);return f.rect;}assert.equal(a,two);return f.rect;}if(slot===0x174)a.execution.flag3669=args[0];};
 f.api.dropped(f.actor,'fall','rest');assert.equal(f.s.flag3669,1);assert.deepEqual(f.events.at(-1),['release','fall','rest']);
});
test('native query and release exceptions unwind vectors and frames; successful inline free retains token',()=>{
 for(const where of['query','release','normal']){const f=dropFixture(),baseline=f.heap.diagnostics().heapAllocations;if(where==='query')f.world.enumerateNativeSimpleClockDrop=()=>{throw{nativeCode:7};};if(where==='release')f.world.releaseNativeSimpleClock=()=>{throw{nativeCode:7};};
 if(where==='normal')f.api.dropped(f.actor,'fall','rest');else assert.throws(()=>f.api.dropped(f.actor,'fall','rest'),e=>e.nativeCode===7);
 assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.heap.diagnostics().heapAllocations,baseline);assert.equal(new DataView(f.frames[0].buffer).getUint32(12,true)===0,where!=='normal');}
});
test('failed initial calloc reports original size0 before predicate construction and releases only automatic storage',()=>{
 const f=dropFixture(),baseline=f.heap.diagnostics().heapAllocations,state={},diagnostics=[];f.world.allocateNativePetConstruction=()=>null;f.world.getRawMemoryErrorState=()=>state;f.world.reportRawMemoryDiagnostic=(...args)=>diagnostics.push(args);
 assert.throws(()=>f.api.dropped(f.actor,'fall','rest'),e=>e.nativeCode===1);assert.deepEqual(state,{parameter:'0',code:1});assert.deepEqual(diagnostics,[[0x63ac58,0x640a98,0x16f,1]]);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.heap.diagnostics().heapAllocations,baseline);
});


test('clock Physical reads the saved identity only during collision restoration',()=>{const f=fixture(),saved=new Map(),platform=createBrowserOptionPlatform({storage:{getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,String(v)),removeItem:k=>saved.delete(k)},namespace:'clock-collision'});Object.assign(f.world,platform.hostServices);f.world.global6658d0=createNativeOptionStorage(f.world).initialize(f.heap.registerStaticStorage(new Uint8Array(0x3000)));f.world.getNativeClockPropertyStackBytes=(_a,n)=>new Uint8Array(n);f.s.field3694=133;f.heap.bytes(f.actor,0x3696).set(Buffer.from('Live Clock\0'));createNativeOptionWriting(f.world).write(f.world.global6658d0,"Saved Clock 131's Physical",new Uint8Array([1]),1,3);createNativeOptionWriting(f.world).write(f.world.global6658d0,"Live Clock 133's Physical",new Uint8Array([2]),1,3);const api=createNativeFamilyRoomToyInitialization(f.world);withNativeSavedToyReadIdentity(f.actor,{name:'Saved Clock',id:131},()=>api.clockProperties(f.actor,0,null));assert.equal(f.s.flag3669,1);assert.equal(f.s.field3694,133);api.clockProperties(f.actor,0,null);assert.equal(f.s.flag3669,2);assert.equal(f.heap.stackDiagnostics().frames,0);f.world.freeNativePetConstruction(f.raw);assert.equal(f.heap.diagnostics().heapAllocations,0);});
