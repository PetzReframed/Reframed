import {createNativeApplicationConstruction,createNativeApplicationNoticeStorage} from '../web/native-application-construction.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createNativeCaseConstruction,NATIVE_CASE_TABLES} from '../web/native-case-construction.js';
import {createNativeCasePhases} from '../web/native-case-phases.js';
import {createNativeFamilyRoomToyConstruction} from '../web/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as toyInventory} from '../web/native-family-room-toy-resource-inventory.js';
import {createNativeAdoptionDoor} from '../web/native-adoption-door.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextRandom:()=>0,resolveReferenceLinkHead:(a,o)=>a.execution['field'+o.toString(16)],getNativeCaseHistoryStackBytes:n=>new Uint8Array(n).fill(0xa5)};const actor=createNativeCaseConstruction(world).construct(world.allocateNativePetConstruction(0x43bc)),s=actor.execution,calls=[];world.runNativeCaseBaseHistory=()=>calls.push('base');world.invokeNativeCasePhaseVirtual=(a,t,slot,...args)=>{calls.push(slot);};return{heap,world,actor,s,calls,api:createNativeCasePhases(world)};}
test('Case history reloads timer backing after sound, clamps signed decrements, dirties at end',()=>{const f=fixture();f.s.flag3de0=0;f.s.field3e28=2;const bytes=f.heap.bytes(f.s.field3e24);new DataView(bytes.buffer,bytes.byteOffset).setInt32(0,1,true);const alternate=f.world.allocateNativePetConstruction(8),d=new DataView(f.heap.bytes(alternate).buffer,f.heap.bytes(alternate).byteOffset);d.setInt32(0,7,true);d.setInt32(4,-2147483648,true);f.world.invokeNativeCasePhaseVirtual=(a,t,slot,...args)=>{f.calls.push(slot);if(slot===0x2a4){assert.equal(f.heap.bytes(args[0]).length,20);assert.equal(args[0].field0,-1515870811);f.s.field3e24=alternate;}};f.api.invokeHost(f.actor,NATIVE_CASE_TABLES.host,4);assert.deepEqual(f.calls,['base',0x2a4,0x4c,0x4c]);assert.equal(d.getInt32(0,true),6);assert.equal(d.getInt32(4,true),2147483647);});
test('Case history clears catalog rows before reload and zeroes captured countdown prefix',()=>{const f=fixture();const b=f.heap.bytes(f.s.field3e24);b.fill(9);f.s.field3dcc=3;let seen;f.world.reloadNativeCaseHistoryOptions=()=>{seen=[f.s.flag3de0,f.s.field3dcc,f.s.field3dd8,...b];f.s.field3e28=0;};f.api.history(f.actor);assert.equal(seen[0],0);assert.equal(seen[1],0);assert.equal(seen[2],0);assert.ok(seen.slice(3).every(x=>x===0));assert.deepEqual(f.calls,['base',0x4c,0x4c]);});
test('Case run reloads null reference state after Door phase and captures Door Host table',()=>{const f=fixture(),door=createNativeCaseConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x43bc));f.s.field3dc4=door;f.world.runNativeCaseBaseUpdate=()=>f.calls.push('base');f.world.invokeNativeCaseDoorHostPhase=(a,t,slot)=>{assert.equal(a,door);assert.equal(t,NATIVE_CASE_TABLES.host);assert.equal(slot,8);f.s.field3db8=77;f.calls.push('door');};f.api.run(f.actor);assert.equal(f.s.field3db8,-1);assert.equal(f.s.field3dbc,-1);assert.deepEqual(f.calls,['base','door',0x1ac]);});
test('Case input blocked by current interaction cancels pressed buttons with actual dirty ordering',()=>{const f=fixture();f.world.getNativeCaseInputStackBytes=n=>new Uint8Array(n);f.world.runNativeCaseBaseInput=()=>f.calls.push('base input');f.world.global66a094={};f.s.field3d14=1;f.s.field3d3c=2;f.s.flag3d64=0;f.s.field3d18=1;f.s.field3d40=2;f.s.flag3d65=1;f.api.input(f.actor);assert.equal(f.s.field3d14,0);assert.equal(f.s.field3d3c,1);assert.equal(f.s.field3d18,0);assert.equal(f.s.field3d40,2);assert.equal(f.s.flag3d65,0);assert.deepEqual(f.calls,['base input',0x48,0x48]);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('Case input button release queues exact command with untouched automatic padding',()=>{const f=fixture();f.world.getNativeCaseInputStackBytes=n=>new Uint8Array(n).fill(0xa5);f.world.runNativeCaseBaseInput=()=>{};f.world.global66a094=null;f.world.global66a0a4=null;const shell={field2f8:5,field2fc:5,flag2da:0,flag2db:1};f.world.getShlGlobals=()=>shell;const raw=f.heap.bytes(f.heap.owner(f.actor)),d=new DataView(raw.buffer,raw.byteOffset);for(const[o,x]of[[0x3c94,0],[0x3c98,0],[0x3c9c,10],[0x3ca0,10],[0x3d1c,1]])d.setInt32(o,x,true);const app=createNativeApplicationConstruction(f.world).construct(f.heap.registerStaticStorage(new Uint8Array(0x48)));const vector=createNativeApplicationNoticeStorage(app);f.world.global6587e0=vector;f.api.input(f.actor);const bytes=f.heap.bytes(app.field20),q=new DataView(bytes.buffer,bytes.byteOffset);assert.deepEqual([q.getInt32(0,true),q.getInt32(4,true),q.getInt32(8,true)],[5,-1515870811,-1515870811]);assert.equal(app.field24,1);assert.equal(f.s.field3d1c,0);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('Case scroll uses strict track edges and original wrapped integer interpolation',()=>{const f=fixture();f.world.getNativeCaseScrollStackBytes=n=>new Uint8Array(n);const mouse={field2f8:198,field2fc:25};f.world.getShlGlobals=()=>mouse;const b=new Uint8Array(24),d=new DataView(b.buffer);d.setUint16(8,100,true);d.setUint16(10,200,true);f.s.field3c24={fieldc:1,field112:0,field114:{},field148:{field88:1,field84:[{field10:'ToyzA',field14:0,field1c:1,field18:b}]}};f.s.field140=100;f.s.field144=0;f.s.field148=300;f.s.field14c=100;f.s.field3ce4=0;f.s.field3ce8=10;f.s.field3cec=20;f.s.field3cf0=30;f.s.field3e40=3;f.world.invokeNativeCasePhaseVirtual=(a,t,slot)=>{if(slot===0x28)return{field0:100,field4:0,field8:300,fieldc:100};f.calls.push(slot);};f.api.scroll(f.actor);assert.equal(f.s.field3de4,1);assert.equal(f.s.field3e44,98);assert.deepEqual([f.s.field3ce4,f.s.field3ce8,f.s.field3cec,f.s.field3cf0],[188,10,208,30]);assert.deepEqual(f.calls,[0x48,0x4c]);mouse.field2f8=108;f.calls.length=0;f.api.scroll(f.actor);assert.deepEqual(f.calls,[]);assert.equal(f.heap.stackDiagnostics().frames,0);});
// Port addition: the wheel over the open inventory. Track 108..288 (ToyzA 100..300), +3e40 = 3: a drag reaches rows 0..2.
function wheelFixture(x,y){const f=fixture();f.world.getNativeCaseScrollStackBytes=n=>new Uint8Array(n);const mouse={field2f8:x,field2fc:y};f.world.getShlGlobals=()=>mouse;const b=new Uint8Array(24),d=new DataView(b.buffer);d.setUint16(8,100,true);d.setUint16(10,200,true);f.s.field3c24={fieldc:1,field112:0,field114:{},field148:{field88:1,field84:[{field10:'ToyzA',field14:0,field1c:1,field18:b}]}};f.s.field140=100;f.s.field144=0;f.s.field148=300;f.s.field14c=100;f.s.field3ce4=0;f.s.field3ce8=110;f.s.field3cec=20;f.s.field3cf0=130;f.s.field3e40=3;f.s.field3c60=1;f.s.field3de4=0;f.s.field3de8=100;f.s.field3dec=0;f.s.field3df0=300;f.s.field3df4=100;f.world.invokeNativeCasePhaseVirtual=(a,t,slot,...args)=>{if(slot===0x28)return{field0:100,field4:0,field8:300,fieldc:100};f.calls.push([slot,...args.map(r=>r?.field0===undefined?r:[r.field0,r.field4,r.field8,r.fieldc])]);};return{...f,mouse};}
const scrollState=s=>[s.field3de4,s.field3e44,s.field3ce4,s.field3ce8,s.field3cec,s.field3cf0];
test('Case wheel steps one row a notch and leaves the state a slider drag to that row leaves',()=>{
 // Row 1 is drag x 168..227 and row 2 is 228..287; the wheel uses each band's middle.
 const w=wheelFixture(150,50),drag=wheelFixture(0,50);
 for(const [row,x] of [[1,197],[2,257]]){
  w.world.nativeMouseWheelDelta=-120;w.api.wheel(w.actor);drag.mouse.field2f8=x;drag.api.scroll(drag.actor);
  assert.equal(w.s.field3de4,row);assert.deepEqual(scrollState(w.s),scrollState(drag.s));assert.deepEqual(w.calls,drag.calls);assert.equal(w.world.nativeMouseWheelDelta,0);
 }
 assert.deepEqual(w.calls.map(c=>c[0]),[0x48,0x4c,0x48,0x4c]);assert.equal(w.heap.stackDiagnostics().frames,0);
});
test('Case wheel clamps to the dragged rows, carries partial notches and ignores other places',()=>{
 const f=wheelFixture(150,50),wheel=delta=>{f.world.nativeMouseWheelDelta=delta;f.api.wheel(f.actor);return f.s.field3de4;};
 assert.equal(wheel(120),0);assert.deepEqual(f.calls,[]);assert.equal(f.world.nativeMouseWheelDelta,0);
 assert.equal(wheel(-1200),2);assert.equal(wheel(-120),2);assert.equal(wheel(240),0);
 // Trackpad-sized deltas: 40 + 40 + 40 is one notch; a remainder stays only while over the inventory.
 assert.equal(wheel(-40),0);assert.equal(wheel(f.world.nativeMouseWheelDelta-40),0);assert.equal(wheel(f.world.nativeMouseWheelDelta-40),1);assert.equal(f.world.nativeMouseWheelDelta,0);
 assert.equal(wheel(-100),1);f.mouse.field2f8=50;assert.equal(wheel(f.world.nativeMouseWheelDelta-100),1);assert.equal(f.world.nativeMouseWheelDelta,0);
 // The knob's row of the track, below the cells, also scrolls; the track's strict ends do not.
 f.mouse.field2f8=200;f.mouse.field2fc=115;assert.equal(wheel(-120),2);f.mouse.field2f8=288;assert.equal(wheel(120),2);f.mouse.field2f8=200;f.mouse.field2fc=130;assert.equal(wheel(120),2);
 f.mouse.field2fc=50;for(const size of [0,2]){f.s.field3c60=size;assert.equal(wheel(120),2);assert.equal(f.world.nativeMouseWheelDelta,0);}
 // A centred row no drag gives (few rows): only a notch toward the drag rows moves it there.
 f.s.field3c60=1;f.s.field3e40=0;f.s.field3de4=-1;assert.equal(wheel(120),-1);assert.equal(wheel(-120),0);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('Case wheel marks a kept partial notch so the update keeps it (native-world-update.js)',()=>{
 const f=wheelFixture(150,50);f.world.nativeMouseWheelDelta=-40;f.api.wheel(f.actor);assert.equal(f.world.nativeMouseWheelDelta,-40);assert.equal(f.world.nativeMouseWheelKept,true);
 f.world.nativeMouseWheelKept=false;f.world.nativeMouseWheelDelta=-120;f.api.wheel(f.actor);assert.equal(f.world.nativeMouseWheelDelta,0);assert.equal(f.world.nativeMouseWheelKept,false);
 f.mouse.field2f8=50;f.world.nativeMouseWheelDelta=-40;f.api.wheel(f.actor);assert.equal(f.world.nativeMouseWheelDelta,0);assert.equal(f.world.nativeMouseWheelKept,false);
});
// Port addition: the Case search view (browser-case-search.js). With text, the slider and the
// wheel step through the filtered rows (range 5 here, against the Case's +3e40 = 3) and set
// the view's row and knob; the Case's +3de4 and +3e44 stay.
test('Case wheel and slider step through the search view, leaving the Case scroll row and knob',()=>{
 const view={rows:[1,4,6,7,9,10,12,13,15,16,18,19,21],count:13,row:0,range:5,knob:7},w=wheelFixture(150,50),drag=wheelFixture(0,50);
 for(const f of[w,drag])f.world.nativeCaseSearch={view:()=>f===w?view:dragView,input(){}};
 const dragView={...view};
 for(const row of[1,2,3,4]){
  w.world.nativeMouseWheelDelta=-120;w.api.wheel(w.actor);assert.equal(view.row,row);
  // The wheel runs 4e4880 at the middle of the track span a drag maps to that row.
  const span=[...Array(180).keys()].map(i=>108+i).filter(x=>x>108&&Math.trunc((x-108)*5/180)===row);drag.mouse.field2f8=(span[0]+span.at(-1))>>1;drag.api.scroll(drag.actor);
  assert.deepEqual([view.row,view.knob],[dragView.row,dragView.knob]);assert.deepEqual(scrollState(w.s).slice(2),scrollState(drag.s).slice(2));
 }
 w.world.nativeMouseWheelDelta=-1200;w.api.wheel(w.actor);assert.equal(view.row,4,'the wheel stops at the last filtered row');
 w.world.nativeMouseWheelDelta=1200;w.api.wheel(w.actor);assert.equal(view.row,0);
 assert.deepEqual([w.s.field3de4,w.s.field3e44,w.s.field3e40],[0,0,3],'the Case scroll row, knob and range are unchanged');
 drag.mouse.field2f8=287;drag.api.scroll(drag.actor);assert.equal(dragView.row,4);assert.equal(dragView.knob,187);assert.equal(drag.s.field3de4,0);
});
test('Case input applies the wheel while a toy is held, before the held-toy return',()=>{
 const f=wheelFixture(150,50);f.world.getNativeCaseInputStackBytes=n=>new Uint8Array(n);f.world.runNativeCaseBaseInput=()=>{};f.world.global66a094={};f.world.nativeMouseWheelDelta=-120;
 f.api.input(f.actor);assert.equal(f.s.field3de4,1);assert.equal(f.world.nativeMouseWheelDelta,0);assert.equal(f.heap.stackDiagnostics().frames,0);
 f.calls.length=0;f.api.input(f.actor);assert.equal(f.s.field3de4,1);assert.deepEqual(f.calls,[]);
});
test('Case integer velocity writes native doubles and rounds only Y for direction',()=>{const f=fixture(),out=f.world.allocateNativePetConstruction(16);f.api.velocity(f.actor,out,3,4);const bytes=f.heap.bytes(f.actor),d=new DataView(bytes.buffer,bytes.byteOffset),o=new DataView(f.heap.bytes(out).buffer,f.heap.bytes(out).byteOffset);assert.equal(d.getFloat64(0x3bd0,true),5);assert.equal(d.getFloat64(0x3bd8,true),Math.atan2(4,3));assert.deepEqual([o.getFloat64(0,true),o.getFloat64(8,true)],[3,4]);for(const offset of[0x3be0,0x3be8,0x3be4,0x3bec])assert.equal(d.getInt32(offset,true),0);f.api.velocity(f.actor,out,1,16777217);assert.equal(d.getFloat64(0x3bd8,true),Math.atan2(16777216,1));f.api.velocity(f.actor,out,0,0);assert.equal(d.getFloat64(0x3bd8,true),0);});
test('canonical Case holder default retains real cursor/global rings and restores depth on release',()=>{const f=fixture(),cursor=createNativeCaseConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x43bc));delete f.world.invokeNativeCasePhaseVirtual;f.world.global66a338=cursor;f.world.global66a088=f.s.field3d98;f.s.field3b6c=123;f.api.root(f.actor,NATIVE_CASE_TABLES.root,0x220,cursor,0);assert.equal(f.s.field3c38,cursor);assert.equal(f.s.field3d98.fieldc,f.actor);assert.equal(f.s.field3b6c,10000);assert.equal(f.s.field3b70,123);f.api.root(f.actor,NATIVE_CASE_TABLES.root,0x220,0,0);assert.equal(f.s.field3c38,null);assert.equal(f.s.field3d98.fieldc,null);assert.equal(f.s.field3b6c,123);assert.equal(cursor.execution.field43b0.field4,cursor.execution.field43b0);});

test('Case use captures RNG import and sound table, then uses the live root for its impulse',()=>{
 const f=fixture(),table=f.s.field0,foreign={},samples=[24,8,0],trace=[],before=f.heap.diagnostics();f.s.field3c60=0;
 f.world.nextRandom=function(){assert.equal(this,f.world);trace.push('rng');if(samples.length===3){f.s.field0=foreign;f.world.nextRandom=()=>{throw Error('reloaded import');};}return samples.shift();};
 f.world.invokeNativeCasePhaseVirtual=(a,t,slot,out,...args)=>{assert.equal(a,f.actor);assert.equal(f.heap.bytes(out).byteOffset-f.heap.owner(out).byteOffset,12);if(slot===0x2a4){assert.equal(t,table);assert.deepEqual(args,[11,0,100,0,0]);trace.push('sound');}else{assert.equal(slot,0x298);assert.equal(t,foreign);assert.deepEqual(args,[1,-1]);trace.push('impulse');}};
 f.api.used(f.actor);assert.deepEqual(trace,['rng','sound','rng','rng','impulse']);assert.equal(samples.length,0);assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('Case use reads its open state after sound and only consumes the ejection chance when open',()=>{
 for(const state of [0,1,2]){const f=fixture(),samples=[0,4,8,0],trace=[];f.s.field3c60=0;
  f.world.nextRandom=()=>{trace.push('rng');return samples.shift();};
  f.world.invokeNativeCasePhaseVirtual=(_a,_t,slot)=>{if(slot===0x2a4)f.s.field3c60=state;else assert.equal(slot,0x298);};
  f.api.used(f.actor);assert.equal(trace.length,state===1?4:3);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('open Case use queries actual toy children, excludes its Door and unavailable toys, then ejects before impulses',()=>{
 const f=fixture(),make=i=>createNativeFamilyRoomToyConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x3c74),toyInventory[i]),first=make(2),second=make(5),unavailable=make(3),door=createNativeAdoptionDoor(f.world).construct(f.world.allocateNativePetConstruction(0x3ca4));
 unavailable.execution.flag1c8=1;const children=[door,first,null,unavailable,second],rows=f.world.allocateNativePetConstruction(children.length*4);children.forEach((a,i)=>f.heap.writePointer(rows,i*4,a));f.s.field3430.field110=rows;f.s.field3430.field114=children.length;f.s.field3430.field118=children.length;f.s.field3c60=1;
 const samples=[0,0,4,40,0,4,8],trace=[],before=f.heap.diagnostics(),table=second.execution.field0,foreign={};
 f.world.nextRandom=()=>{trace.push('rng');return samples.shift();};
 f.world.moveNativeCaseUsedToy4cdec0=(_manager,toy,index)=>{assert.equal(toy,second);assert.equal(index,-1);second.execution.field0=foreign;trace.push('move');};
 f.world.invokeNativeCasePhaseVirtual=(a,t,slot,out,...args)=>{if(slot===0x2a4){assert.equal(a,f.actor);trace.push('sound');return;}assert.equal(slot,0x298);if(a===second){assert.equal(t,foreign);assert.notEqual(t,table);assert.deepEqual(args,[5,-5]);trace.push('toy');}else{assert.equal(a,f.actor);assert.deepEqual(args,[0,1]);trace.push('case');}};
 f.api.used(f.actor);assert.deepEqual(trace,['rng','sound','rng','rng','move','rng','rng','toy','rng','rng','case']);assert.equal(samples.length,0);assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('open empty Case completes predicate/vector ownership and skips selection and toy impulses',()=>{
 const f=fixture(),samples=[0,0,8,4],before=f.heap.diagnostics();f.s.field3c60=1;f.world.nextRandom=()=>samples.shift();f.world.invokeNativeCasePhaseVirtual=(a,_t,slot,_out,...args)=>{assert.equal(a,f.actor);if(slot===0x298)assert.deepEqual(args,[1,0]);else assert.equal(slot,0x2a4);};
 f.api.used(f.actor);assert.equal(samples.length,0);assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('Case use native failure while filtering retires predicate and owned vector without applying impulses',()=>{
 const f=fixture(),unknown={execution:{field0:{address:0x1234}}},rows=f.world.allocateNativePetConstruction(4),failure=Object.assign(Error('query'),{nativeCode:7});f.heap.writePointer(rows,0,unknown);f.s.field3430.field110=rows;f.s.field3430.field114=1;f.s.field3c60=1;
 f.world.invokeNativeSceneCandidateActorVirtual=()=>{throw failure;};f.world.invokeNativeCasePhaseVirtual=(_a,_t,slot)=>assert.equal(slot,0x2a4);const before=f.heap.diagnostics();
 assert.throws(()=>f.api.used(f.actor),e=>e===failure);assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('production supplies the 56-byte Case scroll frame (4e4880) the slider drag reaches',async()=>{
 const {readFileSync}=await import('node:fs');
 const names=[...readFileSync(new URL('../web/browser-native-application.js',import.meta.url),'utf8').matchAll(/for\(const name of \[([^\]]*)\]\)world\['getNative'\+name\+'StackBytes'\]=n=>automaticBytes\(n\)/g)].flatMap(m=>m[1].match(/'([^']+)'/g).map(x=>x.slice(1,-1)));
 assert.ok(names.includes('CaseScroll'));
});


test('Case pickup and release emit exact current/previous-holder events without Toy sound',()=>{
 const f=fixture(),holder=createNativeCaseConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x43bc)),events=[];
 delete f.world.invokeNativeCasePhaseVirtual;f.s.field3c38=holder;f.s.field3c48=holder;
 f.world.notifyNativeCasePickup4cefd0=(...args)=>events.push(args);
 f.api.root(f.actor,NATIVE_CASE_TABLES.root,0x198,123);
 assert.deepEqual(events.pop(),[2,f.actor,holder,0]);
 const bytes=f.heap.bytes(f.actor),d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 for(const [speed,event] of [[0,3],[29.999,3],[30,5],[Infinity,5],[NaN,3],[-Infinity,3]]){
  d.setFloat64(0x3bd0,speed,true);f.api.root(f.actor,NATIVE_CASE_TABLES.root,0x19c,7,8);assert.deepEqual(events.pop(),[event,f.actor,holder,0]);
 }
 delete f.world.notifyNativeCasePickup4cefd0;f.world.global66a85c=null;f.world.global66a860=0;
 const before=f.heap.diagnostics();f.api.root(f.actor,NATIVE_CASE_TABLES.root,0x198,0);f.api.root(f.actor,NATIVE_CASE_TABLES.root,0x19c,0,0);assert.deepEqual(f.heap.diagnostics(),before);
});
// State13/State26/Case::Used send +298 to the receiver they hold: a starter or ball toy root answers
// AlpoSprite::SetVelocity4a89e0 (no module overrides it). An unknown receiver names its slot and table.
test('Case phase router answers +298 for starter and ball toy roots and names unknown slots',async()=>{
 const {createNativeAdoptionBallConstruction}=await import('../web/native-adoption-ball-construction.js'),{NATIVE_TOY_RESOURCE_INVENTORY}=await import('../web/native-toy-resource-inventory.js');
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},api=createNativeCasePhases(world),module=NATIVE_TOY_RESOURCE_INVENTORY.find(m=>m.container==='Toyz/Gold Hoop.toy');
 const hoop=createNativeAdoptionBallConstruction(world).construct(world.allocateNativePetConstruction(0x3c74),'hoop',module),out={};
 assert.equal(api.root(hoop,hoop.execution.field0,0x298,out,6,8),out);const b=heap.bytes(hoop);assert.equal(new DataView(b.buffer,b.byteOffset,b.byteLength).getFloat64(0x3bd0,true),10);
 // Enchanted Box 65a8 and Haunted Box 696c also import SetVelocity4a89e0 at +298.
 const {nativeEnchantedBoxTables}=await import('../web/native-enchanted-box-construction.js'),{NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY}=await import('../web/native-enchanted-box-resource-inventory.js');
 for(const row of NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY){const box=world.allocateNativePetConstruction(0x3c00),o={};box.execution={field0:nativeEnchantedBoxTables(row).root};assert.equal(api.root(box,box.execution.field0,0x298,o,0,-7),o);const d=heap.bytes(box);assert.equal(new DataView(d.buffer,d.byteOffset,d.byteLength).getFloat64(0x3bd0,true),7,row.container);}
 assert.throws(()=>api.root(hoop,hoop.execution.field0,0x2bc),{message:'Native Case phases require invokeUnknownNativeCasePhaseVirtual for +2bc on table Toyz/Gold Hoop.toy rva 2490.'});
 assert.throws(()=>api.root({execution:{}},{address:0x5b64c8},0x274),{message:'Native Case phases require invokeUnknownNativeCasePhaseVirtual for +274 on table EXE 5b64c8.'});
});
