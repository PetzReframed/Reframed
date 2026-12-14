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
 const {world,actor,api}=fixture('weather'),s=actor.execution;
 const sash={flag3c60:0},shell={field368:0};
 world.global66a820={fieldc70:{execution:sash}};world.restoredFamilyRoom=true;
 world.getShlGlobals=()=>shell;
 s.flag3c60=1;s.field3c24={};
 const rect=(field0,field4,field8,fieldc)=>({field0,field4,field8,fieldc});
 const full=rect(840,0,1060,240);
 for(const wide of [false,true]){
  const x0=wide?882:890,x1=wide?963:1024,origin=wide?448:0,width=1024+origin*2;
  const pixels=new Uint8Array(width*240*3),port={};
  world.wideFamilyWindowActive=()=>wide;
  world.getNativeTextureRectangle=()=>rect(0,0,width,240);
  world.getNativeTextureOrigin=()=>({field0:origin,field4:0});
  world.getNativeTextureStride=()=>width*3;
  world.lockNativeTexturePixels=()=>pixels;
  world.unlockNativeTexturePixels=()=>{};
  const paint=clip=>api.invoke(actor,s.field0,0x74,clip,clip,port,0);
  let snow;
  for(const open of [0,1])for(const kind of ['Snow','Rain']){
   sash.flag3c60=open;s.flag3c61=kind.charCodeAt(0);s.flag3c81=1;
   pixels.fill(0);shell.field368=36;paint(full);
   const initial=pixels.slice();
   if(kind==='Snow')snow=initial;
   else assert.ok(initial.some((v,i)=>v!==snow[i]),'rain and snow have different shapes');
   pixels.fill(0);paint(rect(840,0,933,240));paint(rect(933,0,1060,240));
   assert.deepEqual(pixels,initial,'partial redraws reproduce the same frame');
   pixels.fill(0);shell.field368++;paint(full);
   assert.ok(initial.some((v,i)=>v!==pixels[i]),'weather moves on the next tick');
   let top=0,bottom=0;
   for(let i=0;i<pixels.length;i+=3)if(pixels[i]){
    const x=(i/3)%width-origin,y=239-Math.floor(i/3/width);
    assert.ok(x>=x0&&x<x1);
    if(y<130){
     assert.ok(y>=(open?65:wide?56:57)&&y<(open?128:129));
     if(!open&&y>=122)assert.ok(x<(wide?911:958)||x>=(wide?932:980));
     top++;
    }else{
     assert.ok(y>=(open?145:143)&&y<(open?216:208));
     bottom++;
    }
   }
   assert.ok(top&&bottom);
   pixels.fill(0);paint(rect(935,130,1001,140));
   assert.ok(!pixels.some(Boolean),'the sash alone never receives precipitation');
   pixels.fill(0);shell.field368=36;s.flag3c81=0;paint(full);
   assert.ok(initial.some((v,i)=>v>pixels[i]),'night light is softer');
   pixels.fill(0);s.flag3c60=0;paint(full);s.flag3c60=1;
   assert.ok(!pixels.some(Boolean));
  }
 }
 world.wideFamilyWindowActive=()=>false;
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
