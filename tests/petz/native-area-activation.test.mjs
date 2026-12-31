import {NATIVE_DOWNLOAD_AREA_TABLES} from '../../web/petz/native-download-area-construction.js';
import {NATIVE_CURSOR_TABLES} from '../../web/petz/native-cursor-construction.js';
import {createNativeCircusProps} from '../../web/petz/native-circus-props.js';
import {createNativeCircusPump} from '../../web/petz/native-circus-pump.js';
import {createNativeCircusWagonShelves} from '../../web/petz/native-circus-wagon-shelves.js';
import {NATIVE_CIRCUS_MODULE_SHA256} from '../../web/petz/native-circus-area-construction.js';
import {NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
import {NATIVE_BANNER_SPRITE_TABLES} from '../../web/petz/native-banner-sprite-construction.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from '../../web/petz/native-mouse-sprite-construction.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeAreaActivation} from '../../web/petz/native-area-activation.js';
import {updateNativeAreaMediaTransition} from '../../web/petz/native-area-media-transition.js';
import {updateNativeAreaMediaState} from '../../web/petz/native-area-media-state.js';
import {createNativeWideRoom} from '../../web/petz/native-wide-room.js';
import {createNativeAreaStorage} from '../../web/petz/native-area-construction.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeFootprint} from '../../web/petz/native-footprint.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices},alloc=n=>world.allocateNativePetConstruction(n),raw=alloc(0xaf4);raw.fill(0);const area=createNativeAreaStorage(heap,raw),events=[],table={address:123};area.field0=table;
 const shell={flag2c:0,field4fc:3},app={field24:null,flag30:1};Object.assign(world,{getShlGlobals:()=>shell,getNativeApplicationGlobals:()=>app,global66a338:{cursor:true},global66a810:{},global66ac48:null,moveNativeActorToArea:(manager,actor,to,index)=>{assert.equal(to,area);assert.equal(index,-1);events.push('move');},finalizeNativeAreaScene4ce3a0:()=>events.push('finalize'),updateWorldSceneCollisions:(a,flag)=>{assert.equal(flag,1);events.push('sort');},invokeNativeAreaActivationVirtual:(receiver,captured,slot,...args)=>{assert.equal(captured,table);events.push(slot);if(slot===0x54)return 7;if(slot===0x48||slot===0x50){args[0].field0=640;args[1].field0=480;}return 0;}});
 const byte=(offset,value)=>{heap.bytes(area,offset,1)[0]=value;};
 return {heap,world,alloc,area,table,events,shell,app,byte,api:createNativeAreaActivation(world)};
}
test('Area owns the actual MiniGameController through entry, pointer roundtrip and canonical child cleanup on exit',()=>{
 const f=fixture(),before=f.heap.diagnostics().heapAllocations;f.byte(0x9d8,1);f.api.enter(f.area);
 const controller=f.area.field9d4;assert.equal(f.heap.bytes(controller).length,24);assert.equal(controller.field0,f.area);assert.equal(controller.field4,null);assert.equal(controller.flag14,0);
 Object.assign(f.world,{global66a094:null});Object.assign(f.world.global66a810,{field4c:null,field50:0});f.shell.flag2d=1;
 const child=createNativeFootprint(f.world).construct(f.alloc(0x3c6c),1);controller.field4=child;controller.flag14=1;
 f.api.exit(f.area);assert.equal(f.area.field9d4,null);assert.throws(()=>f.heap.bytes(controller),/freed/);assert.throws(()=>f.heap.bytes(child),/freed/);assert.equal(f.heap.diagnostics().heapAllocations,before);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('enter preserves live virtual order, publishes scene state and performs actual output-parameter checks',()=>{
 const f=fixture();f.byte(0x220,1);f.api.enter(f.area);
 assert.equal(f.shell.field274,7);assert.equal(f.world.global66a138,0);assert.equal(f.app.flag30,0);assert.equal(f.area.field9c4,1);assert.equal(f.area.field6a4,0);assert.equal(f.area.field9cc,0);assert.equal(f.heap.bytes(f.area,0x9c9,1)[0],1);
 assert.deepEqual(f.events,[0x54,0x9c,'move',0x58,0x44,0x8c,0x3c,0x40,0x5c,'finalize','sort',0x48,0x50,0x48,0x50]);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('leaving during a weather fade cannot block the next rainy night on return',()=>{
 const f=fixture(),{area,world,heap,api}=f;
 f.byte(0x694,1);f.byte(0x6a9,1);f.byte(0x9bd,1);
 area.field9d0=0x3e000000;
 Object.assign(world,{
  global668e30:f.alloc(0xbc),
  constructNativeAreaAnimation4ace60:p=>p,updateNativeAreaAnimation:p=>{heap.bytes(p)[0x14]=1;},
  constructNativeAreaSound4f18d0:p=>p,initializeNativeAreaSound4f1980:()=>{},destroyNativeAreaSound4f1950:()=>{}
 });
 function advance(count){
  for(let i=0;i<count;i++){updateNativeAreaMediaState(area);updateNativeAreaMediaTransition(area,world);}
 }
 api.enter(area);advance(9);
 assert.equal(area.field6a4,1);
 heap.bytes(area.field9b8)[0xc]=1;advance(1);
 assert.equal(area.flag9c8,1);
 api.exit(area);api.enter(area);
 heap.bytes(area.field9b8)[0xc]=1;advance(27);
 assert.equal(area.field9c4,0);
 assert.equal(area.field6a4,3);
 assert.equal(area.field9cc,0x3f800000);
});
test('a new room entry does not wait on a cloud animation from the previous visit',()=>{
 const f=fixture();
 f.area.field9c0=3;f.area.field9d0=0x3e000000;
 f.world.global668e30=f.alloc(0xbc);
 f.api.enter(f.area);
 for(let i=0;i<9;i++)updateNativeAreaMediaTransition(f.area,f.world);
 assert.equal(f.area.field9c4,0);
 assert.equal(f.area.field9c0,0);
});
test('RealGoToArea 4aefd0 asks IsWindow of an open photo dialog and shows it again only after a TransitionArea hid it',()=>{
 const hwnd={photo:true};
 const enter=(app,live)=>{const f=fixture(),calls=[];Object.assign(f.app,app);Object.assign(f.world,{isWindow:h=>{calls.push(['IsWindow',h]);return live;},showWindow:(h,mode)=>{calls.push(['ShowWindow',h,mode]);return true;},setForegroundWindow:h=>{calls.push(['SetForegroundWindow',h]);return true;},postMessageA:(...args)=>{calls.push(['PostMessageA',...args]);return true;}});
  f.api.enter(f.area);assert.equal(f.app.flag30,0);assert.equal(f.world.global66a138,0);assert.deepEqual(f.events.slice(-6),['finalize','sort',0x48,0x50,0x48,0x50]);return calls;};
 assert.deepEqual(enter({field24:hwnd,flag28:1,flag30:0},true),[['IsWindow',hwnd]],'the installed game: no scene sets +30, the dialog stays as it is');
 assert.deepEqual(enter({field24:hwnd,flag28:1,flag30:1},true),[['IsWindow',hwnd],['ShowWindow',hwnd,5],['SetForegroundWindow',hwnd],['PostMessageA',hwnd,0x85d,0x84a50000,0]]);
 assert.deepEqual(enter({field24:hwnd,flag28:1,flag30:1},false),[['IsWindow',hwnd]]);
 assert.deepEqual(enter({field24:hwnd,flag28:0,flag30:1},true),[['IsWindow',hwnd]]);
 assert.deepEqual(enter({field24:null,flag28:1,flag30:1},true),[]);
});
test('native optional constructor failure releases only its allocation and retains entry prefix',()=>{
 const f=fixture();f.byte(0x694,1);let allocated,freed=[];const free=f.world.freeNativePetConstruction;f.world.freeNativePetConstruction=p=>{freed.push(p);return free(p);};f.world.constructNativeAreaAnimation4ace60=p=>{allocated=p;assert.ok(f.heap.bytes(p).every(x=>x===0));throw Object.assign(new Error('native'),{nativeCode:9});};
 assert.throws(()=>f.api.enter(f.area),/native/);assert.deepEqual(freed,[allocated]);assert.equal(f.area.field690,null);assert.equal(f.world.global66a138,1);assert.equal(f.shell.field274,7);
});
test('exit frees animation then consumes a real borrowed actor snapshot with callback-sensitive table reloads',()=>{
 const f=fixture(),owner=f.alloc(36);f.area.field690=owner;f.byte(0x694,1);const actor={execution:{field0:{address:222},field3430:{flag8:0},field3ca0:99}};f.area.field110=f.alloc(4);f.heap.pointerWords(f.area.field110)[0]=actor;f.area.field114=1;f.area.field118=1;f.world.isNativeSceneActorUnavailable=()=>false;
 const original=f.world.invokeNativeAreaActivationVirtual;f.world.invokeNativeAreaActivationVirtual=(receiver,table,slot,...args)=>{if(receiver===actor.execution){f.events.push(slot);if(slot===0x1b0)receiver.field0={address:223};else assert.equal(table.address,223);return slot===0x20?1:slot===0x18c?100:0;}return original(receiver,table,slot,...args);};
 f.api.exit(f.area);assert.equal(f.area.field690,null);assert.equal(f.area.field6a4,1);assert.equal(actor.execution.field3ca0,0);assert.deepEqual(f.events,[0x90,0x1b0,0x10,0x1c,0x20,0x18c,0x80]);assert.throws(()=>f.heap.bytes(owner),/freed|released|live/i);
});
test('RealExitArea dispatches pet reset inside an enabled child Host before the departing Area saves pets',()=>{
 const f=fixture();
 const child=flag1c8=>({execution:{field0:{address:222},flag1c8,field3e0c:1,field3430:{flag8:0}}});
 const waiting=child(0),retired=child(1),caseActor={execution:{field0:{address:223},flag1c8:0,
  field3430:{flag8:1,field114:2,field110:[waiting,retired]}}};
 f.area.field110=f.alloc(4);f.heap.writePointer(f.area.field110,0,caseActor);f.area.field114=1;f.area.field118=1;
 // The Case's child Host and the Door's open byte are independent. Observe
 // the pet and Area virtual boundaries without substituting the exit walk.
 const calls=[],original=f.world.invokeNativeAreaActivationVirtual;
 f.world.isNativeSceneActorUnavailable=actor=>actor.execution.flag1c8!==0;
 f.world.invokeNativeAreaActivationVirtual=(state,table,slot,...args)=>{
  if(state===f.area){if(slot===0x80)calls.push('save');return original(state,table,slot,...args);}
  if(state===retired.execution)assert.fail('marked child was dispatched');
  if(slot===0x10)return Number(state===waiting.execution);
  if(slot===0x918)calls.push(state);
  return 0;
 };
 f.api.exit(f.area);assert.deepEqual(calls,[waiting.execution,'save']);
 calls.length=0;caseActor.execution.field3430.flag8=0;f.api.exit(f.area);assert.deepEqual(calls,['save']);
});
test('native exit failure retires temporary vector without pretending to destroy later owned media',()=>{
 const f=fixture();f.byte(0x9bc,1);f.area.field9b8=f.alloc(68);const owner=f.area.field9b8,freed=[],free=f.world.freeNativePetConstruction;f.world.freeNativePetConstruction=p=>{freed.push(p);return free(p);};f.world.destroyNativeAreaSound4f1950=()=>{throw Object.assign(new Error('sound'),{nativeCode:7});};
 assert.throws(()=>f.api.exit(f.area),/sound/);assert.equal(f.area.field9b8,owner);assert.equal(freed.length,1);assert.equal(f.heap.bytes(owner).length,68);
});

test('Area exit dispatches inherited Circus prop sound/type methods and retains its room-owned actors',()=>{
 const f=fixture(),module={container:'Area/Circus.env',sha256:NATIVE_CIRCUS_MODULE_SHA256},props=createNativeCircusProps(f.world),actors=[];
 for(const[kind,size]of[['prop',0x3c6c],['art',0x3c7c],['pump',0x3c84],['wagon',0x3cac]]){const raw=f.alloc(size);actors.push(kind==='pump'?createNativeCircusPump(f.world).construct(raw,module):kind==='wagon'?createNativeCircusWagonShelves(f.world).construct(raw,module):props.construct(kind,raw,module));}
 f.area.field110=f.alloc(actors.length*4);actors.forEach((a,i)=>f.heap.writePointer(f.area.field110,i*4,a));f.area.field114=actors.length;f.area.field118=actors.length;
 const queried=new Set();f.world.isNativeSceneActorUnavailable=a=>{queried.add(f.heap.token(a));return false;};
 const before=f.heap.diagnostics().heapAllocations,tables=actors.map(a=>a.execution.field0);f.api.exit(f.area);
 assert.equal(queried.size,4);assert.deepEqual(f.events,[0x90,0x80]);assert.equal(f.area.field114,4);assert.equal(f.heap.diagnostics().heapAllocations,before);
 for(let i=0;i<actors.length;i++){assert.equal(actors[i].execution.field0,tables[i]);assert.ok(f.heap.bytes(actors[i]).length>=0x3c6c);}
});
test('DownloadArea bitmap ownership uses actual constructors, live conditional flags and publication before loading',()=>{
 const f=fixture(),library={library:true},second={library:2},events=[];f.area.fieldaec=library;f.byte(0x694,1);f.world.getRawMemoryLibrary=x=>x;
 f.world.loadNativeAreaBitmap4361b0=(bitmap,path,a,b,c)=>{assert.deepEqual([a,b,c],[0,1,1]);assert.equal(bitmap.fieldc,0);events.push([bitmap,path.byteOffset-f.heap.bytes(f.area).byteOffset,bitmap.field4]);if(events.length===1){assert.equal(f.heap.readPointer(f.area,0x69c),bitmap);f.byte(0x6a9,1);f.area.fieldaec=second;}};
 f.world.setNativeAreaMediaBackdrop48df40=(renderer,bitmap)=>{assert.equal(bitmap,f.heap.readPointer(f.area,0x698));events.push('backdrop');};
 f.api.loadBitmaps(f.area);assert.deepEqual(events.slice(0,3).map(x=>x[1]),[0x7ae,0x8b2,0x6aa]);assert.deepEqual(events.slice(0,3).map(x=>x[2]),[library,second,second]);assert.equal(events[3],'backdrop');
});
test('restored Back Yard keeps its native day bitmap while widescreen follows precipitation and time',()=>{
 const f=fixture(),loads=[],wideKeys=[];
 f.world.restoredRoomSet={'Back Yard':{}};
 f.world.global66a820=f.area;
 f.world.readNativeAreaHelpOption=(_registry,_key,out)=>{out[0]=0;};
 f.area.field0={module:{container:'Area/Back Yard.env'}};
 f.heap.bytes(f.area,0x6aa,260).set(new TextEncoder().encode('\\Art\\Sprites\\Area\\BackYard\\BackYard.bmp\0'));
 f.area.flag9bc=1;f.area.flag9bd=1;
 const wide=createNativeWideRoom({world:f.world,heap:f.heap,notify:key=>wideKeys.push(key)});
 f.world.rememberRoomBitmap=wide.hostServices.rememberRoomBitmap;
 f.world.loadNativeAreaBitmap4361b0=(_bitmap,path)=>loads.push(path.byteOffset-f.heap.bytes(f.area).byteOffset);
 f.world.setNativeAreaMediaBackdrop48df40=(_renderer,bitmap)=>wide.hostServices.selectRoomBitmap(bitmap,{field14:1024,field18:768});
 f.api.loadBitmaps(f.area);
 assert.deepEqual(loads,[0x6aa]);
 assert.deepEqual(wideKeys,['p4-backyard']);
 const weather=f.alloc(0x44);weather.fill(0);f.area.field9b8=weather;
 for(const [rain,snow] of [[1,0],[0,1],[0,0]]){
  weather[0xc]=rain;weather[0xd]=snow;
  updateNativeAreaMediaState(f.area);
  wide.hostServices.updateRestoredWideRoomLighting(f.area);
  assert.equal(f.area.field9c4,0);
  assert.equal(f.area.field6a4,0);
 }
 f.shell.field4fc=3;
 weather[0xc]=1;
 wide.hostServices.updateRestoredWideRoomLighting(f.area);
 assert.deepEqual(wideKeys,['p4-backyard','p4-backyardr','p4-backyard','p4-backyardn']);
});
test('DownloadArea bitmap load failure retains published constructor and does not load later owners',()=>{
 const f=fixture();f.byte(0x694,1);f.area.fieldaec=null;let loaded;f.world.loadNativeAreaBitmap4361b0=bitmap=>{loaded=bitmap;throw Object.assign(new Error('resource'),{nativeCode:4});};
 assert.throws(()=>f.api.loadBitmaps(f.area),/resource/);assert.equal(f.heap.readPointer(f.area,0x69c),loaded);assert.equal(f.heap.bytes(loaded).length,0x150);assert.equal(f.heap.readPointer(f.area,0x698),null);
});
test('scene finalization captures capacity but snapshots live actors before callbacks mutate the scene',()=>{
 const f=fixture(),actors=[1,2].map(id=>({execution:{field0:{address:200+id},id}}));f.area.field110=f.alloc(8);actors.forEach((a,i)=>f.heap.pointerWords(f.area.field110)[i]=a);f.area.field114=2;f.area.field118=2;f.world.global66a820=f.area;f.world.isNativeSceneActorUnavailable=()=>false;
 const calls=[],freed=[],free=f.world.freeNativePetConstruction;f.world.freeNativePetConstruction=p=>{freed.push(p);return free(p);};f.world.invokeNativeAreaActivationVirtual=(state,table,slot)=>{assert.equal(slot,0x208);assert.equal(table,state.field0);calls.push(state.id);f.area.field114=0;};
 f.api.finalize({field5c:3});assert.deepEqual(calls,[1,2]);assert.equal(freed.length,1);
});
test('window placement preserves getter failure bytes, minimized early return and shell handle reload',()=>{
 const f=fixture();f.shell.field540=1;Object.assign(f.world,{global66a0c8:10,global66a0cc:20,global66a0d0:110,global66a0d4:220,getNativeAreaWindowStackBytes:n=>new Uint8Array(n).fill(0xa5)});
 f.world.nativeAreaGetWindowPlacement=(handle,p)=>{assert.equal(handle,1);assert.equal(p.field0,44);p.field8=3;p.field14=30;p.field18=50;f.shell.field540=2;return false;};
 f.world.nativeAreaGetWindowRect=(handle,r)=>{assert.equal(handle,2);r.field0=5;r.field4=7;f.shell.field540=3;return false;};
 let set=0;f.world.nativeAreaSetWindowPlacement=(handle,p)=>{assert.equal(handle,3);assert.deepEqual([p.field8,p.field1c,p.field20,p.field24,p.field28],[0,35,63,135,263]);set++;};
 f.api.placeWindow(f.area,0);assert.equal(set,1);f.world.nativeAreaGetWindowPlacement=(handle,p)=>{p.field8=2;};f.api.placeWindow(f.area,1);assert.equal(set,1);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('window showing captures ShowWindow callback while reloading the shell and overlay handles',()=>{
 const f=fixture(),events=[];f.world.global66a0d8=0x100;f.world.global6587fc=3;f.shell.field540=1;
 f.world.nativeAreaShowWindow=(handle,mode)=>{events.push([handle,mode]);f.world.nativeAreaShowWindow=()=>{throw new Error('replacement must not run');};f.shell.field540=2;};
 f.world.nativeAreaUpdateWindow=handle=>{events.push(['update',handle]);f.world.global6587fc=4;};f.api.showWindow();assert.deepEqual(events,[[1,3],['update',2],[4,0]]);
});
test('window placement and show flags alias the actual DownloadArea global rectangle storage',()=>{
 const f=fixture(),raw=f.heap.registerStaticStorage(new Uint8Array(20)),view=new DataView(raw.buffer,raw.byteOffset,20);[10,20,110,220].forEach((n,i)=>view.setInt32(i*4,n,true));view.setUint16(16,0x100,true);f.world.global66a0c8=createNativeHeapRecordViews(f.heap,raw).record(0,20);f.world.global6587fc=null;f.shell.field540=1;
 f.world.getNativeAreaWindowStackBytes=n=>new Uint8Array(n).fill(0xa5);f.world.nativeAreaGetWindowPlacement=(_h,p)=>{p.field8=1;p.field1c=0;p.field20=0;};f.world.nativeAreaGetWindowRect=(_h,r)=>{r.field0=0;r.field4=0;};
 f.world.nativeAreaSetWindowPlacement=(_h,p)=>assert.deepEqual([p.field1c,p.field20,p.field24,p.field28],[10,20,110,220]);const shown=[];f.world.nativeAreaShowWindow=(h,mode)=>shown.push([h,mode]);f.world.nativeAreaUpdateWindow=()=>{};
 f.api.placeWindow(f.area,1);f.api.showWindow();assert.deepEqual(shown,[[1,3],[null,0]]);
});
test('Area host distribution snapshots eligible actors, captures rand and reloads host backing after each sample',()=>{
 const f=fixture(),a={execution:{field0:{address:900}}},b={execution:{field0:{address:901}}},host={field0:{address:902}},chosen={execution:{field3430:host}};
 f.area.field680=f.alloc(8);f.area.field684=2;f.heap.pointerWords(f.area.field680)[0]=null;f.heap.pointerWords(f.area.field680)[1]=null;
 const registry={field0:f.alloc(8),field4:2};f.heap.pointerWords(registry.field0)[0]=a;f.heap.pointerWords(registry.field0)[1]=b;f.world.global66a85c=registry.field0;f.world.global66a860=registry.field4;f.world.isNativeSceneActorUnavailable=()=>false;
 let draws=0;const moved=[];f.world.nextRandom=()=>{draws++;if(draws===1){f.area.field680=f.alloc(8);f.heap.pointerWords(f.area.field680)[0]=null;f.heap.pointerWords(f.area.field680)[1]=chosen;}f.world.nextRandom=()=>{throw new Error('replacement');};return draws===1?0:4;};
 f.world.invokeNativeAreaActivationVirtual=(receiver,table,slot,...args)=>{if(slot===0x1c)return 1;assert.equal(receiver,host);assert.equal(table,host.field0);assert.equal(slot,0x14);moved.push(args);};
 f.api.distribute(f.area);assert.equal(draws,2);assert.deepEqual(moved,[[b,0]]);
});

test('host distribution reads live global registry cells and accepts a constructed empty vector',()=>{
 const f=fixture();f.area.field684=1;f.area.field680=f.alloc(4);f.heap.writePointer(f.area.field680,0,null);f.world.global66a85c=null;f.world.global66a860=0;f.api.distribute(f.area);
 const first={execution:{field0:{address:800}}},replacement={execution:{field0:{address:801}}},old=f.alloc(4),next=f.alloc(4);f.heap.writePointer(old,0,first);f.heap.writePointer(next,0,replacement);f.world.global66a85c=old;f.world.global66a860=1;f.world.isNativeSceneActorUnavailable=()=>false;let seen=0;f.world.invokeNativeAreaActivationVirtual=(receiver,table,slot)=>{assert.equal(slot,0x1c);assert.equal(receiver,first.execution);f.world.global66a85c=next;seen++;return 1;};f.world.nextRandom=()=>0;f.api.distribute(f.area);assert.equal(seen,1);assert.equal(f.world.global66a85c,next);
});

test('scene finalization defaults canonical Alpo208 to actual clipping and dirty/auxiliary rectangle writes',()=>{
 const f=fixture(),raw=f.alloc(0x3c6c);raw.fill(0);const actor=createNativeActorStorage(f.heap,raw),state=actor.execution;state.field0={address:0x5b5510};state.flag3665=1;state.field3b64=f.area;state.field140=500;state.field144=500;state.field148=510;state.field14c=510;
 f.area.field0=NATIVE_AREA_TABLES.root;f.area.field110=f.alloc(4);f.heap.pointerWords(f.area.field110)[0]=actor;f.area.field114=1;f.area.field118=1;f.world.global66a820=f.area;f.world.global66ab54=null;f.world.getScriptCallbackGlobals=()=>({field2ac:{left:0,top:0,right:20,bottom:20}});
 f.world.invokeNativeAreaActivationVirtual=()=>{throw new Error('canonical208 must use actual body');};f.api.finalize({field5c:1});
 assert.deepEqual([state.field140,state.field144,state.field148,state.field14c],[210,210,220,220]);assert.deepEqual([state.flag3bcc,state.flag137,state.flag13c],[1,1,1]);assert.deepEqual([state.field3bb0,state.field3bb4,state.field3bb8,state.field3bbc],[210,210,220,220]);
});

test('scene finalization clips the on-screen tips Banner through Alpo 4a83a0',()=>{
 const f=fixture(),raw=f.alloc(0x3c6c);raw.fill(0);const actor=createNativeActorStorage(f.heap,raw),state=actor.execution;state.field0=NATIVE_BANNER_SPRITE_TABLES.root;state.flag3665=1;state.field3b64=f.area;state.field140=500;state.field144=500;state.field148=510;state.field14c=510;
 f.area.field0=NATIVE_AREA_TABLES.root;f.area.field110=f.alloc(4);f.heap.pointerWords(f.area.field110)[0]=actor;f.area.field114=1;f.area.field118=1;f.world.global66a820=f.area;f.world.global66ab54=null;f.world.getScriptCallbackGlobals=()=>({field2ac:{left:0,top:0,right:20,bottom:20}});
 f.world.invokeNativeAreaActivationVirtual=()=>{throw new Error('Banner +208 must use the actual Alpo body');};f.api.finalize({field5c:1});
 assert.deepEqual([state.field140,state.field144,state.field148,state.field14c],[210,210,220,220]);
});

test('Area exit classifies canonical Cursor, Case, Banner and Mouse without treating them as pets or toys',()=>{const f=fixture(),actors=[NATIVE_CURSOR_TABLES.root,NATIVE_CASE_TABLES.root,NATIVE_BANNER_SPRITE_TABLES.root,NATIVE_MOUSE_SPRITE_TABLES.root].map(table=>({execution:{field0:table,field3430:{flag8:0}}}));f.area.field110=f.alloc(16);actors.forEach((a,i)=>f.heap.pointerWords(f.area.field110)[i]=a);f.area.field114=f.area.field118=4;f.world.isNativeSceneActorUnavailable=()=>false;const original=f.world.invokeNativeAreaActivationVirtual;f.world.invokeNativeAreaActivationVirtual=(receiver,table,slot,...args)=>{if(receiver===actors[3].execution){assert.equal(slot,0x468);f.events.push('Mouse Exit');return;}return original(receiver,table,slot,...args);};f.api.exit(f.area);assert.deepEqual(f.events,[0x90,'Mouse Exit',0x80]);});

test('Area exit uses canonical Enchanted Box empty exit and actual toy attribute classification',async()=>{const {createNativeEnchantedBoxConstruction}=await import('../../web/petz/native-enchanted-box-construction.js'),{NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY}=await import('../../web/petz/native-enchanted-box-resource-inventory.js');const f=fixture();f.world.getNativeEnchantedBoxConstructionStackBytes=(_a,n)=>new Uint8Array(n);const box=createNativeEnchantedBoxConstruction(f.world).construct(f.alloc(0x3cfc),NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY[0]);box.execution.field3ad8=100;box.execution.field3ca0=91;f.area.field110=f.alloc(4);f.heap.writePointer(f.area.field110,0,box);f.area.field114=f.area.field118=1;f.world.isNativeSceneActorUnavailable=()=>false;f.api.exit(f.area);assert.equal(box.execution.field3ca0,0);assert.deepEqual(f.events,[0x90,0x80]);});


test('native Area distribution transfers Mouse ownership between Lairs without stale or duplicate child rows',async()=>{
 const {createNativeFamilyRoomLair}=await import('../../web/petz/native-family-room-lair.js'),{createNativeMouseSpriteConstruction}=await import('../../web/petz/native-mouse-sprite-construction.js');
 const f=fixture();delete f.world.invokeNativeAreaActivationVirtual;f.shell.flag2d=1;f.area.field0=NATIVE_AREA_TABLES.root;
 f.world.resolveReferenceLinkHead=(actor,offset)=>actor.execution[`field${offset.toString(16)}`];
 Object.assign(f.shell,{field288:0,field28c:0,field290:768,field294:1024});f.world.getShell=()=>f.shell;
 const lairs=[0,1].map(i=>{const raw=f.alloc(0x3c6c);raw.fill(0);const a=createNativeFamilyRoomLair(f.world).construct(raw);Object.assign(a.execution,{field140:100+i*200,field144:50,field148:200+i*200,field14c:150});Object.assign(a.execution.field3430,{flag8:1,flag109:0,field10c:3});return a;});
 f.world.castNativeDrawPointAlpo=host=>{const owner=lairs.find(a=>a.execution.field3430===host);assert.ok(owner,'canonical Lair Host has its actual Alpo owner');return owner;};
 const raw=f.alloc(0x3dd4);raw.fill(0);const mouse=createNativeMouseSpriteConstruction(f.world).construct(raw);Object.assign(mouse.execution,{field140:0,field144:0,field148:10,field14c:20});
 f.area.field680=f.alloc(8);lairs.forEach((a,i)=>f.heap.writePointer(f.area.field680,i*4,a));f.area.field684=2;
 f.world.global66a85c=f.alloc(4);f.heap.writePointer(f.world.global66a85c,0,mouse);f.world.global66a860=1;f.world.global66a810={field4:{fieldc:f.area},field5c:0};f.world.getNativeRegionAddStackBytes=n=>new Uint8Array(n);
 let centers=0;f.world.invokeNativeLairPhaseVirtual=(a,t,slot,out)=>{assert.equal(slot,0x34);centers++;out.field0=(a.execution.field140+a.execution.field148)/2;out.field4=100;return out;};
 const rows=a=>Array.from({length:a.execution.field3430.field114},(_,i)=>f.heap.readPointer(a.execution.field3430.field110,i*4)).filter(Boolean);
 for(const choice of[0,1,1,0]){f.world.nextRandom=()=>choice*4;const before=centers;f.api.distribute(f.area);assert.equal(centers,before+1);assert.equal(mouse.execution.field3b58.fieldc,lairs[choice].execution.field3430);assert.deepEqual(rows(lairs[choice]),[mouse]);assert.deepEqual(rows(lairs[1-choice]),[]);assert.deepEqual([mouse.execution.field140,mouse.execution.field144,mouse.execution.field148,mouse.execution.field14c],[145+choice*200,90,155+choice*200,110]);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});}
});

test('RealCheckForWindowChanges 4aee50 records maximize/minimize flags and only a restored window rectangle',()=>{
 const f=fixture(),hwnd={main:true},loc=f.alloc(20);loc.fill(0);f.area.field0=NATIVE_DOWNLOAD_AREA_TABLES.root;
 Object.assign(f.shell,{field540:hwnd,field29c:0,field2a0:0,field2a4:1024,field2a8:768});let show=1;
 Object.assign(f.world,{getScriptCallbackGlobals:()=>f.shell,global66a820:f.area,global66a138:0,getNativeAreaSystemMetric:i=>({0x20:2,0x21:2,0xf:22,4:24})[i],nativeAreaGetWindowPlacement:(h,p)=>{assert.equal(h,hwnd);assert.equal(p.field0,44);p.field8=show;return true;}});
 const pos=f.alloc(28),d=new DataView(pos.buffer,pos.byteOffset,28),state=()=>{const v=new DataView(loc.buffer,loc.byteOffset,20);return[[0,4,8,12].map(o=>v.getInt32(o,true)),loc[16],loc[17]];};
 const posAt=(x,y,cx,cy)=>[x,y,cx,cy].forEach((n,i)=>d.setInt32(8+i*4,n,true));
 posAt(10,20,2000,500);assert.equal(f.api.checkWindowChanges(f.area,loc,hwnd,0x47,0,pos),true);assert.deepEqual(state(),[[10,20,1034,520],0,0]);
 show=3;posAt(0,0,1024,768);assert.equal(f.api.checkWindowChanges(f.area,loc,hwnd,0x47,0,pos),true);assert.deepEqual(state(),[[10,20,1034,520],0,1]);
 show=1;posAt(30,40,600,400);f.api.checkWindowChanges(f.area,loc,hwnd,0x47,0,pos);assert.deepEqual(state(),[[10,20,1034,520],0,0],'leaving maximize records no rectangle');
 f.api.checkWindowChanges(f.area,loc,hwnd,0x47,0,pos);assert.deepEqual(state(),[[30,40,630,440],0,0]);
 show=2;f.world.global66a138=1;assert.equal(f.api.checkWindowChanges(f.area,loc,hwnd,0x47,0,pos),true);assert.deepEqual(state(),[[30,40,630,440],0,0],'s_WMWinPosNoUpdate');
 f.world.global66a138=0;f.api.checkWindowChanges(f.area,loc,hwnd,0x47,0,pos);assert.deepEqual(state(),[[30,40,630,440],1,0]);
 assert.equal(f.api.checkWindowChanges(f.area,loc,{},0x47,0,pos),false);assert.equal(f.api.checkWindowChanges(f.area,loc,hwnd,5,0,pos),false);assert.equal(f.heap.stackDiagnostics().frames,0);
});
