import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {NATIVE_KITCHEN_MODULE_SHA256} from '../../web/petz/native-kitchen-construction.js';
import {createNativeKitchenWindow,createNativeKitchenSink,nativeKitchenPropTables,nativeKitchenPropKind,isNativeKitchenWindowTable,isNativeKitchenSinkTable} from '../../web/petz/native-kitchen-props.js';
import {createNativeKitchenPropPhases} from '../../web/petz/native-kitchen-prop-phases.js';
import {initializeNativeFilmstripCache,getNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeFilmstripCacheDestruction} from '../../web/petz/native-filmstrip-cache-destruction.js';
const module=()=>({container:'Area/Kitchen.env',sha256:NATIVE_KITCHEN_MODULE_SHA256});
const SIZE={window:0x3c7c,sink:0x3c9c};
const api=(world,kind)=>kind==='window'?createNativeKitchenWindow(world):createNativeKitchenSink(world);
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,nextRandom:()=>0,getNativeKitchenPropsStackBytes:(_actor,n)=>new Uint8Array(n).fill(0xa5)};return{heap,world,alloc:n=>world.allocateNativePetConstruction(n)};}
// One-group filmstrip resource: frame rect (-2,5)-(9,12) for each named group.
function film(name,[l,t,r,b]=[-2,5,9,12]){const bytes=new Uint8Array(9+name.length+1+8+24+4),d=new DataView(bytes.buffer),at=9+name.length+1;d.setUint32(0,1,true);bytes[8]=name.length;bytes.set(new TextEncoder().encode(name+'\0'),9);d.setUint32(at,32,true);d.setUint32(at+4,1,true);d.setInt16(at+8,l,true);d.setInt16(at+10,t,true);d.setUint16(at+16,r-l-4,true);d.setUint16(at+18,b-t+4,true);return bytes;}
function initializer(kind,{names={},rolls=[]}={}){const f=fixture();let roll=0;f.world.nextRandom=()=>rolls[roll++]??0;const actor=api(f.world,kind).construct(f.alloc(SIZE[kind]),module()),events=[],resourceModule={},loaded=[];
 Object.assign(f.world,{mapNativeLoadInfoId:n=>n,getShlGlobals:()=>({flag18:0,field38:'',field518:resourceModule,field528:[],field52c:0,field51c:[],field520:0}),getRawMemoryErrorState:()=>({code:0,parameter:'',previousCode:0}),updateInitGasGuage(){},getNativeFilmstripStackBytes:n=>new Uint8Array(n).fill(0xcc),
  findResource:(_m,name)=>{const text=typeof name==='string'?name:new TextDecoder().decode(name).split('\0')[0];loaded.push(text);const key=Object.keys(names).find(k=>text.toUpperCase().includes(k));const row=key?names[key]:kind==='window'?'OpenA':'SinkA';return{bytes:Array.isArray(row)?film(...row):film(row)};},sizeofResource:(_,r)=>r.bytes.length,loadResource:(_,r)=>r,lockResource:r=>r.bytes,freeResource(){},
  registerNativeKitchenProp:a=>events.push(['register',a]),loadNativeKitchenPropSounds:(a,path)=>events.push(['sound',path]),readNativeShellOption477e40:(_o,name,output,n,type,flag)=>{events.push(['option',new TextDecoder().decode(name).split('\0')[0],n,type,flag]);output[0]=1;},
  invokeNativeKitchenPropVirtual:(a,t,slot,...args)=>{events.push(['virtual',slot,...args.filter(x=>typeof x==='number')]);if(slot===0x1f4){a.execution.field3694=args[0].field0;a.execution.field3696.set(new TextEncoder().encode(kind+'\0'));return;}if(slot===0x2b8)return 1;if(slot===0x2c){const r=args[0];a.execution.field140=r.field0;a.execution.field144=r.field4;a.execution.field148=r.field8;a.execution.field14c=r.fieldc;return;}if(slot===0x2dc){a.execution.flag3c60=args[0];return;}if(slot===0x1e4)return a.execution.flag3c60;assert.fail('unexpected virtual '+slot);}});
 initializeNativeFilmstripCache(f.world,f.heap);return{...f,actor,events,loaded};}

for(const kind of ['window','sink'])test(`${kind} constructor 10001110/10001a10 publishes module tables, virtual base and its exact tail`,()=>{
 const f=fixture(),m=module();let draws=0;f.world.nextRandom=()=>{draws++;return 401;};const raw=f.alloc(SIZE[kind]),actor=api(f.world,kind).construct(raw,m),s=actor.execution,t=nativeKitchenPropTables(m)[kind],head=SIZE[kind]-12,h=s['field'+head.toString(16)];
 assert.equal(nativeKitchenPropKind(s.field0),kind);assert.equal(kind==='window'?isNativeKitchenWindowTable(s.field0):isNativeKitchenSinkTable(s.field0),true);assert.equal(nativeKitchenPropKind({...s.field0}),null);
 assert.equal(s.field0,t.root);assert.equal(s.field3430.field0,t.host);assert.equal(s.field364c.field0,t.sound);assert.equal(h.field0,t.head);assert.equal(h.field4,h);assert.equal(s.field130.field4+0x130,head);assert.equal(s.field3434.field4+0x3434,head);
 assert.deepEqual([t.root.rva,t.host.rva,t.sound.rva,t.head.rva],kind==='window'?[0x56b0,0x567c,0x566c,0x565c]:[0x5a2c,0x59f8,0x59e8,0x59d8]);
 if(kind==='window'){assert.equal(draws,0);assert.deepEqual([s.flag3c60,s.field3c64,s.field3c68,s.flag3c6c],[0,null,null,0]);assert.deepEqual([...raw.subarray(0x3c61,0x3c64)],[0xa5,0xa5,0xa5]);}
 else{assert.equal(draws,1);assert.deepEqual([s.flag3c60,s.flag3c61,s.flag3c62,s.flag3c63,s.field3c64,s.field3c68,s.field3c6c,s.field3c70,s.field3c88],[0,0,0,1,200+(401>>2)%100,null,null,0,0]);assert.deepEqual([...raw.subarray(0x3c74,0x3c88)],[...Array(9).fill(0),0xa5,0xa5,0xa5,...Array(8).fill(0)]);}
 assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('InitWind 10001340 loads the window strip and both handle strips, reads the Open option and skips the ambient roll when disabled',()=>{
 const f=initializer('window'),s=f.actor.execution;createNativeKitchenWindow(f.world).initializeWindow(f.actor,1234,null,'Kitchen\\Kitchen_WindowA.spr',0);
 assert.equal(s.flag3c62,0);assert.equal(s.flag3c61,0);assert.ok(!f.events.some(e=>e[0]==='virtual'&&e[1]===0x2b8));assert.equal(s.field3b6c,-50000);assert.equal(s.flag3b78,1);
 for(const strip of [s.field3c24,s.field3c64,s.field3c68])assert.equal(strip.field0,nativeKitchenPropTables(s.field0.module).film);
 assert.deepEqual(f.loaded.slice(0,3).map(x=>x.toUpperCase()),['KITCHEN_WINDOWA','KITCHEN_HANDLEA','KITCHEN_HANDLEB']);
 assert.deepEqual([s.field140,s.field144,s.field148,s.field14c],[-2,5,9,12]);assert.deepEqual(f.events.find(e=>e[0]==='sound'),['sound','\\Art\\Sprites\\Area\\Kitchen\\Sounds_Area_Kitchen_Window.txt']);
 assert.deepEqual(f.events.find(e=>e[0]==='option'),['option',"window 1234's Open",1,3,0]);assert.equal(s.flag3c60,1);assert.equal(f.events.filter(e=>e[0]==='register').length,1);assert.equal(f.heap.stackDiagnostics().frames,0);
 const g=initializer('window');createNativeKitchenWindow(g.world).initializeWindow(g.actor,5,null,'Kitchen\\Kitchen_HandleA.spr',1);assert.equal(g.actor.execution.flag3c61,1);assert.ok(g.events.some(e=>e[0]==='virtual'&&e[1]===0x2b8&&e[2]===25));
});

test('InitSink 10001ca0 pushes SinkA, keeps both handles and sets each handle from its saved pour option',()=>{
 const f=initializer('sink'),s=f.actor.execution,a=createNativeKitchenWindow(f.world).construct(f.alloc(SIZE.window),module()),b=createNativeKitchenWindow(f.world).construct(f.alloc(SIZE.window),module());a.execution.flag3c60=7;b.execution.flag3c60=7;
 createNativeKitchenSink(f.world).initializeSink(f.actor,77,null,a,b);
 assert.equal(s.field3c68,a);assert.equal(s.field3c6c,b);assert.equal(s.field3c24.field114.field90,1);assert.deepEqual(f.events.filter(e=>e[0]==='option').map(e=>e[1]),["sink 77's WarmPour","sink 77's ColdPour"]);
 assert.deepEqual(f.events.find(e=>e[0]==='sound'),['sound','\\Art\\Sprites\\Area\\Kitchen\\Sounds_Area_Kitchen_Sink.txt']);assert.equal(f.events.filter(e=>e[0]==='virtual'&&e[1]===0x2dc).length,2);assert.equal(f.loaded[0].toUpperCase(),'KITCHEN_SINK');assert.equal(f.heap.stackDiagnostics().frames,0);
});

function phaseWorld(f,shell,extra={}){const events=[];Object.assign(f.world,{getShlGlobals:()=>shell,runNativeKitchenPropBaseUpdate:()=>events.push('base'),runNativeKitchenPropBaseInput:()=>events.push('base'),global66a088:{fieldc:null},global66a098:{fieldc:null},global66acf8:{empty:true},notifyNativeKitchenPropEvent:(...args)=>events.push(['notify',args[0]]),
 invokeNativeKitchenPropPhaseVirtual:(a,t,slot,...args)=>{events.push([slot,...args.slice(1).filter(x=>typeof x==='number')]);if(slot===0x21c)return null;if(slot===0x28)return{field0:-2,field4:5,field8:9,fieldc:12};if(slot===0x2b8)return extra.chance??1;if(slot===0x2a4)return args[0];if(slot===0x1e4)return a.execution.flag3c60;if(slot===0x2c||slot===0x1f8||slot===0x4c)return;assert.fail('unexpected phase virtual '+slot);},...extra.world});return events;}

for(const ambient of [0,1])test(`Window RunUpdate 10001890 ambient ${ambient}: RNG only when +3c62 enables sounds; frame follows +3c60`,()=>{
 const f=initializer('window',{names:{WINDOWA:'ClosedA'}});createNativeKitchenWindow(f.world).initializeWindow(f.actor,1,null,'Kitchen\\Kitchen_WindowA.spr',0);delete f.world.invokeNativeKitchenPropVirtual;const s=f.actor.execution;s.flag3c60=1;s.flag3c61=1;s.flag3c62=ambient;let draws=0;f.world.nextRandom=()=>{draws++;return 52;};
 const events=phaseWorld(f,{field368:40});createNativeKitchenPropPhases(f.world).invokeHost(f.actor,s.field3430.field0,8);
 assert.equal(events[0],'base');assert.equal(draws,1);if(ambient){assert.deepEqual(events.find(e=>e[0]===0x2a4),[0x2a4,(52>>2)%13,0,100,0,0]);assert.equal(s.flag3c61,1);}else assert.equal(s.flag3c61,0);
 assert.equal(events.filter(e=>e[0]===0x2b8).length,ambient?2:1);assert.equal(events.at(-1)[0],0x1f8);assert.equal(f.heap.stackDiagnostics().frames,0);
});

for(const open of [0,1])for(const handle of [0,1])test(`${handle?'Handle':'Window'} RunClicks 10001600 ${open?'closes':'opens'} with sound ${open?14:13} and event ${open?0x12:0x11}`,()=>{
 const f=initializer('window',{names:{HANDLE:['ClosedA',[100,100,110,110]]}});createNativeKitchenWindow(f.world).initializeWindow(f.actor,1,null,'Kitchen\\Kitchen_WindowA.spr',0);delete f.world.invokeNativeKitchenPropVirtual;const s=f.actor.execution;s.flag3c60=open;s.flag3c6c=handle;s.field3c38=null;
 const shell={flag2da:1,flag2db:0,field2f8:0,field2fc:6,field514:0},events=phaseWorld(f,shell);createNativeKitchenPropPhases(f.world).invokeHost(f.actor,s.field3430.field0,0);
 assert.equal(s.flag3c60,open?0:1);assert.deepEqual(events.find(e=>e[0]==='notify'),['notify',open?0x12:0x11]);assert.equal(events.find(e=>e[0]===0x2a4)[1],open?14:13);assert.equal(shell.field514,10);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('a window ignores presses over its handle strips; the held and Shell gates come first',()=>{
 const f=initializer('window',{names:{HANDLE:'ClosedA'}});createNativeKitchenWindow(f.world).initializeWindow(f.actor,1,null,'Kitchen\\Kitchen_WindowA.spr',0);delete f.world.invokeNativeKitchenPropVirtual;const s=f.actor.execution;s.flag3c60=0;s.field3c38=null;
 const shell={flag2da:1,flag2db:0,field2f8:0,field2fc:6,field514:0},events=phaseWorld(f,shell);createNativeKitchenPropPhases(f.world).invokeHost(f.actor,s.field3430.field0,0);assert.equal(s.flag3c60,0);assert.equal(shell.field514,0);
 s.flag3c6c=1;createNativeKitchenPropPhases(f.world).invokeHost(f.actor,s.field3430.field0,0);assert.equal(s.flag3c60,1);
 shell.flag2db=1;createNativeKitchenPropPhases(f.world).invokeHost(f.actor,s.field3430.field0,0);assert.equal(s.flag3c60,1);assert.ok(events.length>0);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('Sink RunUpdate 10001ed0 follows the handles, starts and loops the pour, stops it and then drips',()=>{
 const f=initializer('sink',{names:{SINK:'SinkA'}}),a=createNativeKitchenWindow(f.world).construct(f.alloc(SIZE.window),module()),b=createNativeKitchenWindow(f.world).construct(f.alloc(SIZE.window),module());createNativeKitchenSink(f.world).initializeSink(f.actor,1,null,a,b);delete f.world.invokeNativeKitchenPropVirtual;const s=f.actor.execution,stack=s.field3c24.field114,shell={field368:100};let r=0;f.world.nextRandom=()=>[5,9,13,17][r++];
 const handles=[];Object.assign(f.world,{invokeNativeKitchenPropVirtual:(x,t,slot,...args)=>{handles.push(slot);if(slot===0x1e4)return x.execution.flag3c60;assert.fail('handle '+slot);}});
 const events=phaseWorld(f,shell,{world:{isNativeKitchenSoundHandleValid:()=>1,stopNativeKitchenSound:(x,h)=>events.push(['stop',x===f.actor,h.field0]),invokeNativeKitchenPropPhaseVirtual:(x,t,slot,...args)=>{if(x!==f.actor){if(slot===0x1e4)return x.execution.flag3c60;assert.fail('handle phase '+slot);}events.push([slot,...args.slice(1).filter(v=>typeof v==='number')]);if(slot===0x2a4){for(const [i,k]of['field0','field4','field8','fieldc','field10'].entries())args[0][k]=args[1]*10+i;return args[0];}if(slot===0x1f8)return;assert.fail('phase '+slot);}}});
 s.flag3c60=0;s.flag3c61=0;b.execution.flag3c60=0;a.execution.flag3c60=1;stack.field90=5;stack.field98=0;const phases=createNativeKitchenPropPhases(f.world),run=()=>phases.invokeHost(f.actor,s.field3430.field0,8);
 run();assert.equal(s.flag3c60,1);assert.deepEqual(events.find(e=>e[0]===0x2a4),[0x2a4,0,0,100,0,0]);assert.equal(s.flag3c62,1);assert.equal(s.field3c70,102);assert.deepEqual(events.find(e=>e[0]==='notify'),['notify',0x11]);
 events.length=0;shell.field368=103;run();assert.deepEqual(events.find(e=>e[0]===0x2a4),[0x2a4,1,1,100,0,0]);assert.equal(s.field3c70,-1);assert.deepEqual([...f.heap.bytes(f.actor,0x3c74,20)],[10,0,0,0,11,0,0,0,12,0,0,0,13,0,0,0,14,0,0,0]);
 events.length=0;a.execution.flag3c60=0;s.field28=null;run();assert.deepEqual(events.find(e=>e[0]===0x2a4),[0x2a4,((5>>2)&1)+2,0,100,0,0]);assert.equal(s.flag3c62,0);assert.equal(s.flag3c63,0);assert.deepEqual(events.find(e=>e[0]==='stop'),['stop',true,10]);assert.deepEqual(events.find(e=>e[0]==='notify'),['notify',0x12]);
 events.length=0;stack.field90=0;stack.field98=0;shell.field368=200;run();assert.equal(s.flag3c63,1);assert.equal(s.field3c88,212);
 events.length=0;shell.field368=212;s.field3c64=0;run();assert.deepEqual(events.find(e=>e[0]===0x2a4),[0x2a4,((9>>2)&1)+4,0,100,0,0]);assert.equal(s.field3c64,200+(13>>2)%100);assert.equal(s.field3c88,222);
 events.length=0;run();assert.equal(s.field3c64,199+(13>>2)%100);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('Sink Draw 100022a0 skips the SinkA frame and otherwise draws its current frame bounds; window Draw forwards to Alpo',()=>{
 const f=initializer('sink'),a=createNativeKitchenWindow(f.world).construct(f.alloc(SIZE.window),module());createNativeKitchenSink(f.world).initializeSink(f.actor,1,null,a,a);const s=f.actor.execution,seen=[];f.world.drawNativeBitmap=(...args)=>seen.push(args);const surface={};
 s.field3c24.field112=0;createNativeKitchenPropPhases(f.world).invoke(f.actor,s.field0,0x74,{},{},surface,99);assert.equal(seen.length,0);
 s.field3c24.field112=1;createNativeKitchenPropPhases(f.world).invoke(f.actor,s.field0,0x74,{},{},surface,99);assert.equal(seen.length,1);assert.equal(seen[0][1],1);assert.equal(seen[0][2],surface);assert.equal(seen[0][3],seen[0][4]);seen.length=0;assert.equal(f.heap.stackDiagnostics().frames,0);
 delete f.world.invokeNativeKitchenPropVirtual;const w=initializer('window');createNativeKitchenWindow(w.world).initializeWindow(w.actor,1,null,'Kitchen\\Kitchen_WindowA.spr',0);const v=w.actor.execution;v.field3c24.field112=0;w.world.drawNativeBitmap=(...args)=>seen.push(args);const clip={},bounds={};createNativeKitchenPropPhases(w.world).invoke(w.actor,v.field0,0x74,clip,bounds,surface,99);assert.deepEqual(seen,[[v.field3c24,0,surface,bounds,clip,253]]);
});

test('Sink +1ac 10002270 clears the moved flag only when moved or forced; window +1ac is the inherited RET',()=>{
 const f=fixture(),s=createNativeKitchenSink(f.world),actor=s.construct(f.alloc(SIZE.sink),module(),1),table=actor.execution.field0;actor.execution.flag3bcc=1;s.invoke(actor,table,0x1ac,0);assert.equal(actor.execution.flag3bcc,0);actor.execution.flag3bcc=0;s.invoke(actor,table,0x1ac,1);assert.equal(actor.execution.flag3bcc,0);
 assert.equal(s.invoke(actor,table,0x188),0xd1);actor.execution.flag3c62=1;assert.equal(s.invoke(actor,table,0x1e4),1);
 const win=createNativeKitchenWindow(f.world),w=win.construct(f.alloc(SIZE.window),module()),wt=w.execution.field0;assert.equal(win.invoke(w,wt,0x1ac,1),undefined);win.invoke(w,wt,0x2dc,1);assert.equal(win.invoke(w,wt,0x1e4),1);win.invoke(w,wt,0x2e0,1);assert.equal(w.execution.flag3c6c,1);assert.equal(win.invoke(w,wt,0x188),0xd1);
});

for(const kind of ['window','sink'])test(`${kind} deleting destructor writes its saved options, retires the head and frees with bit 0`,()=>{
 const f=fixture(),p=api(f.world,kind),actor=p.construct(f.alloc(SIZE[kind]),module()),s=actor.execution,writes=[],destroyed=[];s.field3694=42;s.field3696.set(new TextEncoder().encode('Kitchen_Prop\0'));s.flag3c60=1;s.flag3c61=0;
 Object.assign(f.world,{writeNativeShellOption477ab0:(_o,name,source,n,type)=>writes.push([new TextDecoder().decode(name).split('\0')[0],source[0],n,type])});
 f.world.invokeNativeAlpoDestructionVirtual=()=>{};const stop=Error('Alpo destructor reached');f.world.getShlGlobals=()=>{throw stop;};assert.throws(()=>p.invoke(actor,s.field0,0,1),e=>e===stop);
 assert.deepEqual(writes,kind==='window'?[["Kitchen_Prop 42's Open",1,1,3]]:[["Kitchen_Prop 42's WarmPour",1,1,3],["Kitchen_Prop 42's ColdPour",0,1,3]]);
 assert.equal(f.heap.stackDiagnostics().frames,1); // a host failure keeps the frame, as the Nursery destructor test shows
});

import {createNativeSharedWorldRouting} from '../../web/petz/native-shared-world-routing.js';
test('shared world routing recognizes Kitchen prop owners, their Alpo id 209 and Host phases',()=>{
 const f=initializer('window',{names:{HANDLE:['ClosedA',[100,100,110,110]]}});createNativeKitchenWindow(f.world).initializeWindow(f.actor,1,null,'Kitchen\\Kitchen_WindowA.spr',0);delete f.world.invokeNativeKitchenPropVirtual;const s=f.actor.execution,host=s.field3430,table=host.field0;s.flag3c60=0;s.field3c38=null;
 const shell={flag2da:1,flag2db:0,field2f8:0,field2fc:6,field514:0,field368:1};Object.assign(f.world,{runNativeKitchenPropBaseUpdate:()=>{},runNativeKitchenPropBaseInput:()=>{},getShlGlobals:()=>shell,global66a088:{fieldc:null},global66a098:{fieldc:null},global66acf8:{},notifyNativeKitchenPropEvent:()=>{},allocatePetUpdateRectHistory:f.world.allocateNativePetConstruction,freePetUpdateRectHistory:f.world.freeNativePetConstruction,
  invokeNativeKitchenPropPhaseVirtual:(_a,_t,slot,...args)=>{if(slot===0x21c)return null;if(slot===0x28)return{field0:-2,field4:5,field8:9,fieldc:12};if([0x1f8,0x4c,0x2c].includes(slot))return;if(slot===0x2a4)return args[0];throw Error('unexpected phase virtual '+slot);}});
 createNativeSharedWorldRouting(f.world,f.heap).install();assert.equal(f.world.getAlpoInitializationId(f.actor),209);assert.equal(f.world.castNativeHost(null,host,'AlpoSprite'),f.actor);f.world.dispatchWorldSpriteUpdate(f.actor,host,0,table);assert.equal(s.flag3c60,1);f.world.dispatchWorldSpriteUpdate(f.actor,host,4,table);assert.equal(s.field3ba4,1);f.world.dispatchWorldSpriteUpdate(f.actor,host,8,table);assert.equal(f.heap.stackDiagnostics().frames,0);
});

for(const path of ['Kitchen_WindowA.spr','Kitchen_HandleA.spr'])test(`Kitchen ${path} destruction releases all three loaded filmstrip owners`,()=>{
 const f=initializer('window'),window=createNativeKitchenWindow(f.world),shell=f.world.getShlGlobals();shell.flag2d=1;
 f.world.getShlGlobals=()=>shell;f.world.global66a810={field4c:null,field50:0};f.world.writeNativeShellOption477ab0=()=>{};
 const s=f.actor.execution;
 window.initializeWindow(f.actor,1234,null,'Kitchen\\'+path,0);
 const strips=[s.field3c24,s.field3c64,s.field3c68],owned=strips.flatMap(strip=>[strip,strip.field114,f.heap.readPointer(strip.field114,0x9c)]);
 delete f.world.invokeNativeKitchenPropVirtual;
 window.deleteActor(f.actor,1);
 for(const owner of owned)assert.throws(()=>f.heap.bytes(owner),/has not been freed/,'filmstrip and playback allocations must retire with their Window owner');
 assert.equal(f.heap.stackDiagnostics().frames,0);
 f.world.getNativeFilmstripCacheDestructionStackBytes=n=>new Uint8Array(n);createNativeFilmstripCacheDestruction(f.world).destroy(getNativeFilmstripCache(f.world));
 assert.equal(f.heap.diagnostics().heapAllocations,0,'no retained actor or film ownership after cache teardown');
});


test('Kitchen Window native option-write failure still retires all loaded films through the destructor unwind',()=>{
 const f=initializer('window'),window=createNativeKitchenWindow(f.world),shell=f.world.getShlGlobals();shell.flag2d=1;f.world.getShlGlobals=()=>shell;f.world.global66a810={field4c:null,field50:0};
 window.initializeWindow(f.actor,1234,null,'Kitchen\\Kitchen_WindowA.spr',0);const s=f.actor.execution,strips=[s.field3c24,s.field3c64,s.field3c68],owned=strips.flatMap(strip=>[strip,strip.field114,f.heap.readPointer(strip.field114,0x9c)]);
 const failure=Object.assign(Error('native option write'),{nativeCode:77});f.world.writeNativeShellOption477ab0=()=>{throw failure;};delete f.world.invokeNativeKitchenPropVirtual;
 assert.throws(()=>window.deleteActor(f.actor,1),e=>e===failure);for(const owner of owned)assert.throws(()=>f.heap.bytes(owner),/has not been freed/);assert.deepEqual([s.field3c24,s.field3c64,s.field3c68],[null,null,null]);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
 assert.equal(f.heap.bytes(f.actor).length,SIZE.window,'throwing nondeleting destructor does not reach outer actor free');
 f.world.getNativeFilmstripCacheDestructionStackBytes=n=>new Uint8Array(n);createNativeFilmstripCacheDestruction(f.world).destroy(getNativeFilmstripCache(f.world));assert.equal(f.heap.diagnostics().heapAllocations,1,'only caller-owned actor storage remains');f.world.freeNativePetConstruction(f.actor);
});

test('Kitchen Sink destruction preserves its two borrowed handle actors for their own owners',()=>{
 const f=initializer('sink'),sink=createNativeKitchenSink(f.world),window=createNativeKitchenWindow(f.world),a=window.construct(f.alloc(SIZE.window),module()),b=window.construct(f.alloc(SIZE.window),module()),shell=f.world.getShlGlobals();shell.flag2d=1;f.world.getShlGlobals=()=>shell;f.world.global66a810={field4c:null,field50:0};f.world.writeNativeShellOption477ab0=()=>{};
 sink.initializeSink(f.actor,77,null,a,b);const tables=[a.execution.field0,b.execution.field0];delete f.world.invokeNativeKitchenPropVirtual;sink.deleteActor(f.actor,1);
 assert.equal(a.execution.field0,tables[0]);assert.equal(b.execution.field0,tables[1]);assert.equal(f.heap.bytes(a).length,SIZE.window);assert.equal(f.heap.bytes(b).length,SIZE.window);window.deleteActor(a,1);window.deleteActor(b,1);
 f.world.getNativeFilmstripCacheDestructionStackBytes=n=>new Uint8Array(n);createNativeFilmstripCacheDestruction(f.world).destroy(getNativeFilmstripCache(f.world));assert.equal(f.heap.diagnostics().heapAllocations,0);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
