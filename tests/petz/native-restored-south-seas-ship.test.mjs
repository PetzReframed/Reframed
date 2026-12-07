import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeTextureBitmapStorage} from '../../web/petz/native-texture-bitmap.js';
import {nativeStackStorage} from '../../web/petz/native-stack-storage.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';
import {createNativeFilmstripPlayback} from '../../web/petz/native-filmstrip-playback.js';
import {createNativeSouthSeasConstruction,NATIVE_SOUTH_SEAS_MODULE_SHA256} from '../../web/petz/native-south-seas-construction.js';
import {createNativeSouthSeasLifecycle} from '../../web/petz/native-south-seas-lifecycle.js';
import {createNativeSouthSeasProps} from '../../web/petz/native-south-seas-props.js';

test('restored South Seas starts its native ship without adding per-tick ocean sounds or random draws',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),calls=[];
 const shell=createNativeHeapRecordViews(heap,heap.registerStaticStorage(new Uint8Array(0x800))).record(0,0x800);
 shell.field368=21;heap.bytes(shell,1,1)[0]=1;
 const world={...heap.hostServices,restoredRoomSet:{'South Seas Island':{}},getShlGlobals:()=>shell,
  getScriptCallbackGlobals:()=>({field4fc:3}),getNativeAreaConstructionScratch:()=>new Uint8Array(52),
  getNativeSouthSeasLifecycleStackBytes:(_area,n)=>new Uint8Array(n),runNativeSouthSeasBaseAreaUpdateTask(){},
  invokeNativeSouthSeasPropVirtual:(actor,table,slot)=>calls.push(slot),
  nextRandom:()=>assert.fail('restored ship start does not add an ambient draw')};
 const module={container:'Area/South Seas.env',sha256:NATIVE_SOUTH_SEAS_MODULE_SHA256};
 const area=createNativeSouthSeasConstruction(world).construct(world.allocateNativePetConstruction(0xcac),module);
 area.fieldc8c={execution:{field0:{}}};world.global66a820=area;
 const life=createNativeSouthSeasLifecycle(world);
 life.runUpdate(area,()=>{});life.runUpdate(area,()=>{});
 assert.deepEqual(calls,[0x2dc,0x2dc]);
 assert.equal(heap.bytes(shell,1,1)[0],1,'the restored room retains its shell behavior');
 area.fieldc88=2;life.runUpdate(area,()=>{});
 assert.equal(area.fieldc88,1);assert.deepEqual(calls,[0x2dc,0x2dc]);
 area.fieldc88=0;shell.field368=40;let ambient=0;
 world.nextRandom=()=>{ambient++;return 25*4;};
 life.runUpdate(area,()=>{});
 assert.equal(ambient,1,'the existing twentieth-tick ambient chance remains');
 assert.deepEqual(calls,[0x2dc,0x2dc,0x2dc]);
 assert.equal(heap.stackDiagnostics().frames,0);
});

// Small groups retain the native strip's cropped entrance, full arrival,
// waiting turn and cropped departure so playback and placement run together.
const groups=[
 ['OnscreenA',[[0,0,0,0],[0,111,3,114],[0,42,46,143],[110,20,195,145],[209,20,308,145]]],
 ['WaitA',[[214,20,310,145],[215,20,311,145]]],
 ['OffscreenA',[[215,20,311,145],[104,20,251,145],[0,20,93,145],[0,95,16,141],[0,0,0,0]]],
];
function motionFixture(restored,left){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices};
 const allocate=world.allocateNativePetConstruction,film=createNativeTextureBitmapStorage(allocate(0x150)),stack=nativeStackStorage(allocate(0xa4));
 stack.words=allocate(0x400);film.field114=stack;film.field112=-1;film.fieldc=1;
 const shared={field84:allocate(groups.length*4),field88:groups.length};let first=0;
 const entries=groups.map(([name,bounds])=>{
  const views=createNativeHeapRecordViews(heap,allocate(32));views.pointers.add(16);const row=views.record(0,32);
  row.field10=heap.registerStaticStorage(new TextEncoder().encode(name+'\0'));row.field14=first;row.field1c=bounds.length;
  const bytes=allocate(bounds.length*24),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
  for(const [index,[l,t,r,b]]of bounds.entries()){
   data.setInt16(index*24,l,true);data.setInt16(index*24+2,t,true);
   data.setUint16(index*24+8,b-t,true);data.setUint16(index*24+10,r-l,true);
  }
  row.field18=bytes;first+=bounds.length;return row;
 });
 heap.pointerWords(shared.field84).forEach((_,index,rows)=>{rows[index]=entries[index];});film.field148=shared;
 const shell={field368:0,field2ac:{field0:left,field4:0,field8:1024-left,fieldc:1080}},answers=[];
 if(restored)world.restoredRoomSet={'South Seas Island':{}};
 world.getShlGlobals=()=>shell;
 const actor={execution:{field0:{},field3c24:film,field3c60:0,field140:0,field144:0,field148:0,field14c:0}},s=actor.execution;
 const frames=createNativeFilmstripFrames(world),playback=createNativeFilmstripPlayback(world);
 const read=()=>({field0:s.field140,field4:s.field144,field8:s.field148,fieldc:s.field14c});
 const write=rect=>{s.field140=rect.field0;s.field144=rect.field4;s.field148=rect.field8;s.field14c=rect.fieldc;};
 world.invokeNativeSouthSeasPropVirtual=(_actor,_table,slot,...args)=>{
  if(slot===0x1f8){const rect=read();if(playback.step(film,rect))write(rect);return;}
  if(slot===0x2c){write(args[0]);return;}
  assert.equal(slot,0x2b8);assert.deepEqual(args,[15]);assert.ok(answers.length);return answers.shift();
 };
 const props=createNativeSouthSeasProps(world);
 function reset(){s.field3c60=0;answers.push(0,1);playback.reset(film,0);frames.select(film,0);playback.selectNamed(film,'OnscreenA');}
 function step(tick){shell.field368=tick;props.shipAfterUpdate(actor);return{frame:film.field112,state:s.field3c60,rect:read()};}
 reset();return{shell,step,reset};
}

test('the restored ship enters and leaves at the actual edge while retaining native docking, size and animation cadence',()=>{
 const original=motionFixture(false,0),normal=motionFixture(true,0),wide=motionFixture(true,-448);
 const native=[],classic=[],extended=[];
 for(let tick=0;tick<=26;tick++){native.push(original.step(tick));classic.push(normal.step(tick));extended.push(wide.step(tick));}
 assert.deepEqual(classic,native,'normal restored placement and native playback remain identical');
 for(const [index,row]of extended.entries()){
  const old=native[index];assert.deepEqual([row.frame,row.state],[old.frame,old.state]);
  assert.deepEqual([row.rect.field4,row.rect.fieldc,row.rect.field8-row.rect.field0],
   [old.rect.field4,old.rect.fieldc,old.rect.field8-old.rect.field0],'translation does not scale the ship or change its height');
  if([1,2,9,10].includes(row.frame))assert.equal(row.rect.field0,-448,'already cropped edge frames stay on the visible edge');
  if([4,5,6,7].includes(row.frame))assert.deepEqual(row.rect,old.rect,'arrival, waiting and departure share the original dock');
 }
 assert.ok(extended.find(row=>row.frame===3).rect.field0<0,'the complete ship crosses the added left wing');
 assert.equal(extended.at(-1).rect.field8,extended.at(-1).rect.field0,'the final frame is empty');
 wide.reset();const repeated=[];for(let tick=0;tick<=26;tick++)repeated.push(wide.step(tick));
 assert.deepEqual(repeated,extended,'a repeated voyage does not accumulate a horizontal offset');
});

test('a room-size change reanchors the current ship frame without advancing its animation',()=>{
 const f=motionFixture(true,-448);for(let tick=0;tick<=4;tick++)f.step(tick);
 const wide=f.step(5);assert.equal(wide.rect.field0,-448);
 f.shell.field2ac.field0=0;f.shell.field2ac.field8=1024;
 const normal=f.step(5);assert.equal(normal.frame,wide.frame);assert.equal(normal.rect.field0,0);
 f.shell.field2ac.field0=-448;f.shell.field2ac.field8=1472;
 assert.deepEqual(f.step(5),wide);
});
