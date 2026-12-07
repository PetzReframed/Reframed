import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeFamilyRoomBackground} from '../../web/petz/native-family-room-background.js';
import {createNativeFamilyRoomBackgroundPhases} from '../../web/petz/native-family-room-background-phases.js';
import {createNativeToySceneMembership} from '../../web/petz/native-toy-scene-membership.js';
import {NATIVE_FAMILY_ROOM_MODULE_SHA256} from '../../web/petz/native-family-room-construction.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeSoundBufferPool} from '../../web/petz/native-sound-mixer.js';
import {nativeSoundCacheStorage} from '../../web/petz/native-sound-cache-storage.js';
import {nativeStackWords} from '../../web/petz/native-stack-storage.js';
function fixture(kind){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},module={container:'Area/Family Room.env',sha256:NATIVE_FAMILY_ROOM_MODULE_SHA256},size={background:0x3c9c,foreground:0x3c74,weather:0x3c94,fire:0x3c6c}[kind],actor=createNativeFamilyRoomBackground(world).construct(world.allocateNativePetConstruction(size),module,kind);return {heap,world,actor,api:createNativeFamilyRoomBackgroundPhases(world)};}
test('Fire draws base first then reloads enabled flag and strip around frame lookup',()=>{
 const {heap,world,actor,api}=fixture('background'),s=actor.execution,old={},fresh={},events=[],destination={};s.flag3c70=0;s.field3c24=old;
 world.drawNativeFamilyRoomAlpo=(a,...args)=>{assert.equal(a,actor);assert.equal(args[2],destination);events.push('base');s.flag3c70=1;};
 world.findNativeFamilyRoomFrame=(p,n)=>{assert.equal(p,old);assert.equal(n,'KnobA');s.field3c24=fresh;events.push('find');return 19;};
 world.drawNativeFamilyRoomFilmstrip=(p,n,d,b,c,color)=>{assert.equal(p,fresh);assert.equal(n,19);assert.equal(d,destination);assert.equal(b,c);assert.equal(heap.bytes(b).byteOffset-heap.bytes(actor).byteOffset,0x3c60);assert.equal(color,253);events.push('knob');};
 api.invoke(actor,s.field0,0x74,{}, {},destination,7);assert.deepEqual(events,['base','find','knob']);
 assert.throws(()=>api.invoke(actor,{...s.field0},0x74),/UnknownNativeFamilyRoomDrawing/);
});
test('Weather paint and RunUpdate honor the real enable byte without touching disabled resources',()=>{
 const {actor,api,heap}=fixture('weather');api.invoke(actor,actor.execution.field0,0x74);api.invokeHost(actor,actor.execution.field3430.field0,8);assert.equal(heap.stackDiagnostics().frames,0);
});
test('restored Family Room weather draws only inside the current sash and the dirty rectangle',()=>{
 const {world,actor,api}=fixture('weather'),s=actor.execution,frames=new Uint8Array(24),descriptor=new DataView(frames.buffer);
 descriptor.setInt16(0,859,true);descriptor.setInt16(2,58,true);
 descriptor.setUint16(8,138,true);descriptor.setUint16(10,165,true);
 const strip={field112:0,fieldc:1,field148:{field88:1,field84:[{field14:0,field1c:1,field18:frames}]}};
 const sash={flag3c60:0},draws=[];
 world.global66a820={fieldc70:{execution:sash}};world.restoredFamilyRoom=true;
 s.flag3c60=1;s.field3c24=strip;
 world.drawNativeBitmap=(_strip,_frame,_port,placed,clip)=>draws.push([placed.field4,clip.field0,clip.field4,clip.field8,clip.fieldc]);
 const paint=clip=>api.invoke(actor,s.field0,0x74,clip,clip,{},0);
 paint({field0:840,field4:0,field8:1050,fieldc:240});
 assert.deepEqual(draws,[[57,890,57,1024,122],[70,890,143,1024,208]]);
 sash.flag3c60=1;draws.length=0;
 paint({field0:935,field4:108,field8:1001,fieldc:224});
 assert.deepEqual(draws,[[65,935,108,1001,128],[78,935,145,1001,216]]);
 draws.length=0;
 paint({field0:935,field4:130,field8:1001,fieldc:140});
 assert.deepEqual(draws,[]);
 s.flag3690=1;
 const originalFrame={field0:859,field4:58,field8:1024,fieldc:196};
 let nextBounds;
 world.invokeNativeToySceneVirtual=(_actor,_table,slot,rect)=>{
  if(slot===0x28)return originalFrame;
  if(slot===0x2c)nextBounds=rect;
 };
 world.stepNativeToyFilmstrip435da0=(_film,rect)=>{Object.assign(rect,originalFrame);return 1;};
 createNativeToySceneMembership(world).refresh(actor);
 assert.deepEqual(nextBounds,{field0:890,field4:57,field8:1024,fieldc:216});
});
test('Weather restart reloads strip, retains formatted name, then base update precedes refresh',()=>{
 const {heap,world,actor,api}=fixture('weather'),s=actor.execution,events=[],first={field114:{field90:3,field98:3}},next={};s.flag3c60=1;s.flag3c81=1;s.field3c24=first;heap.bytes(actor,0x3c61,5).set([83,110,111,119,0]);
 world.resetNativeFamilyRoomFilmstrip=(p,v)=>{assert.equal(p,first);assert.equal(v,0);s.field3c24=next;s.flag3c81=0;events.push('reset');};
 world.pushNativeFamilyRoomFilmGroup=(p,n)=>{assert.equal(p,next);assert.equal(String.fromCharCode(...n.subarray(0,5)),'Snowd');events.push('group');};
 world.getShlGlobals=()=>{events.push('shell');return {};};
 world.getNativeFamilyRoomNamedRectangle=(p,out,n)=>{assert.equal(p,next);out.field0=12;out.field4=14;out.field8=20;out.fieldc=25;events.push('rect');};
 world.invokeNativeFamilyRoomBackgroundVirtual=(a,t,slot,...args)=>{assert.equal(a,actor);if(slot===0x2c){assert.equal(args[0].field0,12);events.push('bounds');}else{assert.equal(slot,0x1f8);events.push('refresh');}};
 world.runNativeFamilyRoomBaseUpdate=()=>events.push('base');api.invokeHost(actor,s.field3430.field0,8);
 assert.deepEqual(events,['reset','group','shell','rect','bounds','base','refresh']);assert.equal(heap.stackDiagnostics().frames,0);
});
test('DayToCloudy RunUpdate dispatches live root refresh without base update',()=>{
 const {world,actor,api}=fixture('fire'),host=actor.execution.field3430.field0,changed={};actor.execution.field0=changed;world.invokeNativeFamilyRoomBackgroundVirtual=(a,t,slot)=>{assert.equal(a,actor);assert.equal(t,changed);assert.equal(slot,0x1f8);};api.invokeHost(actor,host,8);
});
test('Fire update retains captured shell getter and sound table across RNG mutation',()=>{
 const {heap,world,actor,api}=fixture('background'),s=actor.execution,events=[],captured=s.field0,replacement={};s.flag3c70=1;s.field3c74=0;s.field3c78=-1;s.field3c24={field114:{field90:5,field98:3}};
 world.getNativeFamilyRoomPhaseStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);world.runNativeFamilyRoomBaseUpdate=()=>events.push('base');let clocks=0;world.getShlGlobals=()=>{events.push('clock');return{field368:++clocks*100};};let draws=0;world.nextRandom=()=>{events.push('rand');if(++draws===2)s.field0=replacement;return 0;};
 world.invokeNativeFamilyRoomBackgroundVirtual=(a,t,slot,...args)=>{if(slot===0x2a4){assert.equal(t,captured);assert.deepEqual(args.slice(1),[2,0,100,0,0]);events.push('sound');}else{assert.equal(slot,0x1f8);assert.equal(t,replacement);events.push('refresh');}};
 api.invokeHost(actor,s.field3430.field0,8);assert.equal(s.field3c74,500);assert.deepEqual(events,['base','clock','rand','clock','rand','sound','clock','refresh']);assert.equal(heap.stackDiagnostics().frames,0);
});
test('Window update preserves chance order and low byte state on twentieth frame',()=>{
 const {heap,world,actor,api}=fixture('foreground'),s=actor.execution,events=[];s.flag3c60=1;s.flag3c61=1;world.getNativeFamilyRoomPhaseStackBytes=(_a,n)=>new Uint8Array(n);world.runNativeFamilyRoomBaseUpdate=()=>events.push('base');world.getShlGlobals=()=>({field368:40});world.nextRandom=()=>48;
 world.invokeNativeFamilyRoomBackgroundVirtual=(a,t,slot,...args)=>{if(slot===0x2b8){events.push(args[0]);return args[0]===30?1:0x100;}if(slot===0x2a4){assert.deepEqual(args.slice(1),[12,0,100,50,0]);events.push('sound');}else{assert.equal(slot,0x1f8);events.push('refresh');}};
 api.invokeHost(actor,s.field3430.field0,8);assert.equal(s.flag3c61,0);assert.deepEqual(events,['base',30,'sound',90,'refresh']);assert.equal(heap.stackDiagnostics().frames,0);
});
test('Window input runs base before gates and reloads open state after event delivery',()=>{
 const {heap,world,actor,api}=fixture('foreground'),s=actor.execution,events=[],shell={flag2da:1,flag2db:0,field2f8:15,field2fc:18,field514:0};s.field3c24={};s.flag3c60=0;
 world.getNativeFamilyRoomPhaseStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);world.inputNativeFamilyRoomBase=()=>events.push('base');world.global66a088={fieldc:null};world.global66a098={fieldc:null};world.getShlGlobals=()=>shell;
 world.invokeNativeFamilyRoomBackgroundVirtual=(a,t,slot,...args)=>{if(slot===0x21c)return null;if(slot===0x28)return{field0:10,field4:10,field8:30,fieldc:30};if(slot===0x2b8){assert.equal(args[0],25);return 1;}if(slot===0x2a4){assert.deepEqual(args.slice(1),[13,0,100,50,0]);events.push('sound');return;}if(slot===0x2c){assert.equal(args[0].field0,9);events.push('bounds');return;}assert.equal(slot,0x4c);events.push('dirty');};
 const empty={};world.getNativeFamilyRoomEmptySprite=x=>{assert.equal(x,0);return empty;};world.pushNativeFamilyRoomEventToAllPets=(e,a,b,z)=>{assert.deepEqual([e,a,b,z],[17,actor,empty,0]);s.flag3c60=0;events.push('event');};world.findNativeFamilyRoomFrame=(p,name)=>{assert.equal(String.fromCharCode(...name.subarray(0,7)),'ClosedA');events.push('find');return 2;};world.selectNativeFamilyRoomFrame=()=>events.push('select');world.getNativeFamilyRoomNamedRectangle=(p,o)=>{o.field0=9;return o;};
 api.invokeHost(actor,s.field3430.field0,0);assert.deepEqual(events,['base','sound','event','find','find','select','bounds','dirty']);assert.equal(shell.field514,10);assert.equal(heap.stackDiagnostics().frames,0);
});
test('Fire input uses knob bounds, starts BurnA, and publishes timers before event and dirty',()=>{
 const {heap,world,actor,api}=fixture('background'),s=actor.execution,events=[],shell={flag2da:1,flag2db:0,field2f8:15,field2fc:18,field368:100};s.field3c60=10;s.field3c64=10;s.field3c68=30;s.field3c6c=30;s.flag3c70=0;s.field3c24={};
 world.getNativeFamilyRoomPhaseStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);world.inputNativeFamilyRoomBase=()=>{};world.global66a088={fieldc:null};world.global66a098={fieldc:null};world.getShlGlobals=()=>shell;world.nextRandom=()=>0;
 world.invokeNativeFamilyRoomBackgroundVirtual=(a,t,slot,...args)=>{if(slot===0x21c)return null;if(slot===0x2a4){events.push(args[1]);return;}assert.equal(slot,0x48);assert.equal(args[0].field0,10);assert.equal(args[1],1);events.push('dirty');};world.pushNativeFamilyRoomFilmGroup=(p,n)=>events.push(n);world.getNativeFamilyRoomEmptySprite=()=>null;world.pushNativeFamilyRoomEventToAllPets=e=>{assert.equal(e,17);assert.equal(s.field3c74,400);assert.equal(s.field3c78,108);events.push('event');};
 api.invokeHost(actor,s.field3430.field0,0);assert.deepEqual(events,['BurnA',6,0,'event','dirty']);assert.equal(shell.field514,10);assert.equal(heap.stackDiagnostics().frames,0);
});
test('Alpo sound wrapper composes real playback gate and writes the caller five DWORD result',()=>{
 const {heap,world,actor,api}=fixture('background'),s=actor.execution;s.flag18=0;world.getNativeFamilyRoomPhaseStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);
 const raw=world.allocateNativePetConstruction(20),out=createNativeHeapRecordViews(heap,raw).record(0,20);heap.bytes(raw).fill(0xff);
 assert.equal(api.sound(actor,out,7,1,100,50,0),out);assert.deepEqual(nativeStackWords(raw),[0,0,0,0,0]);assert.equal(heap.stackDiagnostics().frames,0);
});
test('stop validates actual shared pool identity, clears busy byte after COM, then reloads buffer',()=>{
 const {heap,world,actor,api}=fixture('background'),raw=heap.registerStaticStorage(new Uint8Array(80*0x15c)),globals={field65b390:1,field65b4c0:createNativeSoundBufferPool(raw),field662070:{}},slot=nativeSoundCacheStorage(globals).slots[0],first={field0:{}},second={field0:{}},handle=world.allocateNativePetConstruction(20),words=nativeStackWords(handle),events=[];
 words.splice(0,5,0,4,0x123401,0,9);slot.handle.splice(0,5,...words);slot.field120=first;slot.flag150=1;slot.field14c=0;actor.execution.field28={};world.getNativeSoundMixerGlobals=()=>globals;world.enterCriticalSection=()=>events.push('enter');world.leaveCriticalSection=()=>events.push('leave');
 world.invokeNativeSoundBuffer=(b,t,offset,...args)=>{assert.equal(t,b.field0);if(offset===0x48){assert.equal(b,first);assert.equal(slot.flag150,1);slot.field120=second;events.push('stop');return 0;}assert.equal(offset,0x34);assert.equal(b,second);assert.deepEqual(args,[0]);assert.equal(slot.flag150,0);events.push('rewind');return 0;};
 assert.equal(api.valid(actor,handle),1);api.stop(actor,handle);assert.deepEqual(events,['enter','stop','rewind','leave']);slot.handle[1]=5;assert.equal(api.valid(actor,handle),0);assert.equal(words[2],0x123400);
});
