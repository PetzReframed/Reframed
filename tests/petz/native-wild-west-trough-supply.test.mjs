import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeTextureBitmapStorage} from '../../web/petz/native-texture-bitmap-storage.js';
import {nativeStackStorage} from '../../web/petz/native-stack-storage.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';
import {createNativeFilmstripPlayback} from '../../web/petz/native-filmstrip-playback.js';
import {createNativeWildWestPump,nativeWildWestPumpTables} from '../../web/petz/native-wild-west-pump.js';

const module={container:'Area/Wild West.env',sha256:'8b32f3148700a9857a1351760fe33fa1d34d44b1f9f3ec67a3bfc225bac2018c'};
const text=bytes=>new TextDecoder().decode(bytes).split('\0')[0];
const names=['Handle','waterpumpanim','Refill0to1','Refill1to2','Refill2to3','Refill3to3','Drops','Pumped','LowerA','LowerB','LowerC'];

function fixture(restored,saved=new Map()){
 const heap=createNativeRuntimeMemory({allocateBytes:size=>new Uint8Array(size)}),writes=[];
 const shell={field368:1,flag2d:1,flag2da:1,flag2db:0,field2f8:10,field2fc:10};
 const world={...heap.hostServices,
  global66a094:null,global66a810:{field4c:null,field50:0},global66a088:{fieldc:null},global66a098:{fieldc:null},global66acf8:{},
  getShlGlobals:()=>shell,nextUnixTime:()=>1000,nextRandom:()=>0,mapNativeLoadInfoId:id=>id,
  getNativeWildWestPropsStackBytes:(_actor,size)=>new Uint8Array(size),
  getNativeWildWestPumpStackBytes:(_actor,size)=>new Uint8Array(size),
  registerNativeWildWestProp(){},moveNativeWildWestPropHere(){},notifyNativeWildWestPumpEvent(){},
  loadNativeWildWestFilmstrip(){},
  readNativeWildWestTroughOption(key,bytes){const stored=saved.get(text(key));if(!stored)return false;bytes.set(stored);return true;},
  writeNativeWildWestTroughOption(key,bytes){const copy=bytes.slice();saved.set(text(key),copy);writes.push(new DataView(copy.buffer).getInt32(0,true));},
 };
 if(restored)world.restoredRoomSet={'Wild West':{}};
 const allocate=world.allocateNativePetConstruction;
 function film(raw=allocate(0x150)){
  const result=createNativeTextureBitmapStorage(raw),stack=nativeStackStorage(allocate(0xa4));
  stack.words=allocate(128);result.field114=stack;result.field112=-1;result.fieldc=1;result.field118=1;
  const vector=allocate(names.length*4);let start=0;
  names.forEach((name,index)=>{
   const count=name==='Refill3to3'?12:3,descriptors=allocate(count*24),data=new DataView(descriptors.buffer,descriptors.byteOffset,descriptors.byteLength);
   for(let frame=0;frame<count;frame++){
    data.setInt16(frame*24,5,true);data.setInt16(frame*24+2,6,true);
    data.setUint16(frame*24+8,10,true);data.setUint16(frame*24+10,20,true);
   }
   heap.writePointer(vector,index*4,{field10:new TextEncoder().encode(name+'\0'),field14:start,field1c:count,field18:descriptors});
   start+=count;
  });
  result.field148={field84:vector,field88:names.length};return result;
 }
 world.constructNativeWildWestFilmstrip=film;
 const api=createNativeWildWestPump(world),frames=createNativeFilmstripFrames(world),play=createNativeFilmstripPlayback(world);
 const make=kind=>api.construct(kind,allocate(kind==='pump'||kind==='trough'?0x3c84:0x3c74),module);
 world.invokeNativeWildWestPumpVirtual=(actor,_table,slot,...args)=>{
  const s=actor.execution;
  if(slot===0x1f4){s.field3694=args[0].field0;heap.bytes(actor,0x3696,256).set(args[0].field2);return;}
  if(slot===0x1f8)return;
  if(slot===0x2d8)return api.properties(actor,...args);
  if(slot===0x21c)return null;
  if(slot===0x28)return{field0:5,field4:6,field8:25,fieldc:16};
  if(slot===0x2a4)return args[0];
  if(slot===0x2c){[s.field140,s.field144,s.field148,s.field14c]=['field0','field4','field8','fieldc'].map(key=>args[0][key]);return;}
  assert.fail(`Unexpected pump virtual ${slot.toString(16)}`);
 };
 const pump=make('pump'),handle=make('handle'),trough=make('trough'),water=make('water');
 Object.assign(pump.execution,{field3c60:handle,field3c64:trough,field3c68:water});
 Object.assign(handle.execution,{field3c60:pump,field3c24:film()});
 Object.assign(water.execution,{field3c60:pump,field3c24:film()});
 api.initialize('trough',trough,1004,null,pump);
 function tick(actor,kind){
  api.hostUpdate(actor,function*(owner){
   const s=owner.execution,out={field0:s.field140,field4:s.field144,field8:s.field148,fieldc:s.field14c};
   play.step(s.field3c24,out);
   [s.field140,s.field144,s.field148,s.field14c]=[out.field0,out.field4,out.field8,out.fieldc];
  },kind);
 }
 function complete(actor=trough,kind='westtrough'){
  const queue=actor.execution.field3c24.field114;let count=0;
  while(queue.field98<queue.field90){assert.ok(count++<32,'authored film must finish');tick(actor,kind);}
  tick(actor,kind);assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});
 }
 const queued=actor=>{const stack=actor.execution.field3c24.field114;return stack.words.slice(stack.field98,stack.field90);};
 function sequence(actor,name){const first=frames.find(actor.execution.field3c24,name);return Array.from({length:name==='Refill3to3'?12:3},(_,index)=>first+index);}
 const drink=()=>api.drinkable(trough.execution.field3c60,nativeWildWestPumpTables(module).drinkable,0,{});
 const available=()=>api.drinkable(trough.execution.field3c60,nativeWildWestPumpTables(module).drinkable,4);
 function stroke(){api.handleClicks(handle,()=>{});assert.deepEqual(queued(handle),sequence(handle,restored?'Handle':'waterpumpanim'));complete(handle,'westhandle');}
 return{heap,world,shell,api,frames,play,pump,handle,trough,water,s:trough.execution,saved,writes,queued,sequence,drink,available,tick,complete,stroke};
}

for(const restored of[false,true]){
 const edition=restored?'restored':'stock';
 test(`${edition} explicit trough property refresh keeps empty water inedible and consumes native random draws`,()=>{
  const f=fixture(restored);f.complete();
  delete f.world.invokeNativeWildWestPumpVirtual;
  const table=nativeWildWestPumpTables(module).trough.root,draws=[];
  let calls=0;
  f.world.nextRandom=()=>{calls++;assert.ok(draws.length,'only three property random draws are expected');return draws.shift()*4;};
  for(const level of[0,1,3]){
   f.s.field3c68=level;draws.push(0,10,5);const before=calls;
   f.api.invoke(f.trough,table,0x2d8,1,0);
   assert.equal(calls-before,3);assert.deepEqual(draws,[]);
   assert.deepEqual([f.s.field3adc,f.s.field3ae0,f.s.field3af0,f.s.field3af4,f.s.field3afc],
    [9,14,45,level===0?0:85,95]);
   assert.equal(f.s.field3c68,level);
  }
  f.api.invoke(f.trough,table,0x2d8,0,0);
  assert.equal(calls,9,'implicit property refresh must not consume randomness');
  assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
 });

 test(`${edition} trough consumes three levels through completed lowering films and rejects busy or empty drinks`,()=>{
  const f=fixture(restored);f.complete();f.s.field3c68=3;
  for(const [level,name]of[[3,'LowerC'],[2,'LowerB'],[1,'LowerA']]){
   assert.equal(f.available(),1);f.drink();
   assert.equal(f.s.field3c68,level-1);assert.equal(f.s.flag3c70,1);
   assert.deepEqual(f.queued(f.trough),f.sequence(f.trough,name));
   assert.deepEqual(f.writes,[2,1,0].slice(0,4-level));
   const queued=f.queued(f.trough);f.drink();f.drink();
   assert.equal(f.s.field3c68,level-1);assert.deepEqual(f.queued(f.trough),queued);
   assert.deepEqual(f.writes,[2,1,0].slice(0,4-level));
   f.api.pump(f.pump);assert.equal(f.pump.execution.field3c6c,0,'drinking blocks pump strokes');
   f.tick(f.trough,'westtrough');f.drink();
   assert.equal(f.s.field3c68,level-1);assert.equal(f.queued(f.trough).length,2);
   f.complete();assert.equal(f.s.flag3c70,0);assert.equal(text(f.s.field3c24.field10),name);
   assert.equal(f.s.field3c24.field112,f.sequence(f.trough,name).at(-1));
  }
  assert.equal(f.available(),0);f.drink();f.drink();
  assert.equal(f.s.field3c68,0);assert.equal(f.s.flag3c70,0);
  assert.deepEqual(f.queued(f.trough),[]);assert.deepEqual(f.writes,[2,1,0]);
 });

 test(`${edition} trough needs three manual strokes per refill and caps its supply at three`,()=>{
  const f=fixture(restored);f.complete();f.s.field3c68=0;
  for(const [before,name]of[[0,'Refill0to1'],[1,'Refill1to2'],[2,'Refill2to3'],[3,'Refill3to3']]){
   const writes=f.writes.length;
   for(const stroke of[1,2]){
    f.stroke();assert.equal(f.s.field3c68,before);assert.equal(f.pump.execution.field3c6c,stroke);
    assert.equal(f.writes.length,writes);
   }
   f.stroke();assert.equal(f.pump.execution.field3c6c,0);assert.equal(f.s.field3c68,Math.min(3,before+1));
   assert.deepEqual(f.queued(f.trough),f.sequence(f.trough,name));
   assert.deepEqual(f.queued(f.water),f.sequence(f.water,'Pumped'));
   if(before<3)assert.equal(f.writes.length,writes+1);
   assert.equal(f.writes.at(-1),Math.min(3,before+1));
   f.complete();f.complete(f.water,'westwater');
   assert.equal(text(f.s.field3c24.field10),name);
  }
 });

 test(`${edition} ambient pump drops leave an empty trough empty without saving a refill`,()=>{
  const f=fixture(restored);f.complete();f.s.field3c68=0;
  for(const tick of[20,40,60]){
   f.shell.field368=tick;f.api.hostUpdate(f.pump,function*(){},'westpump');
   assert.deepEqual(f.queued(f.water),f.sequence(f.water,'Drops'));
   f.complete(f.water,'westwater');
   assert.equal(f.s.field3c68,0);assert.equal(f.available(),0);assert.equal(f.pump.execution.field3c6c,0);
  }
  assert.deepEqual(f.writes,[]);assert.deepEqual(f.queued(f.trough),[]);
 });

 test(`${edition} empty supply persists immediately and a manual refill survives reinitialization`,()=>{
  const f=fixture(restored);f.complete();f.drink();
  assert.equal(f.s.field3c68,0);assert.deepEqual(f.writes,[0]);
  const empty=fixture(restored,f.saved);
  assert.equal(empty.s.field3c68,0);assert.equal(empty.available(),0);
  assert.deepEqual(empty.queued(empty.trough),[empty.frames.find(empty.s.field3c24,'Refill0to1')]);
  empty.complete();for(let stroke=0;stroke<3;stroke++)empty.stroke();
  assert.equal(empty.s.field3c68,1);assert.deepEqual(empty.writes,[1]);
  const refilled=fixture(restored,empty.saved);
  assert.equal(refilled.s.field3c68,1);assert.equal(refilled.available(),1);
  assert.deepEqual(refilled.queued(refilled.trough),[refilled.frames.find(refilled.s.field3c24,'Refill1to2')]);
  refilled.complete();assert.equal(refilled.s.field3c68,1);
 });
}
