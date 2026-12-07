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
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),calls=[],timing=[];
 const shell=createNativeHeapRecordViews(heap,heap.registerStaticStorage(new Uint8Array(0x800))).record(0,0x800);
 shell.field368=21;heap.bytes(shell,1,1)[0]=1;
 const world={...heap.hostServices,restoredRoomSet:{'South Seas Island':{}},getShlGlobals:()=>shell,
  getScriptCallbackGlobals:()=>({field4fc:3}),getNativeAreaConstructionScratch:()=>new Uint8Array(52),
  updateWideSouthSeasWaveTiming:area=>timing.push([area,calls.length]),
  getNativeSouthSeasLifecycleStackBytes:(_area,n)=>new Uint8Array(n),runNativeSouthSeasBaseAreaUpdateTask(){},
  invokeNativeSouthSeasPropVirtual:(actor,table,slot)=>calls.push(slot),
  nextRandom:()=>assert.fail('restored ship start does not add an ambient draw')};
 const module={container:'Area/South Seas.env',sha256:NATIVE_SOUTH_SEAS_MODULE_SHA256};
 const area=createNativeSouthSeasConstruction(world).construct(world.allocateNativePetConstruction(0xcac),module);
 area.fieldc8c={execution:{field0:{}}};world.global66a820=area;
 const life=createNativeSouthSeasLifecycle(world);
 life.runUpdate(area,()=>{});life.runUpdate(area,()=>{});
 assert.deepEqual(calls,[0x2dc,0x2dc]);
 assert.deepEqual(timing,[[area,0],[area,1]],'wave timing runs during simulation before the ship update');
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
function motionFixture(restored,left,freshOwner=false,strip=groups){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices};
 const allocate=world.allocateNativePetConstruction,film=createNativeTextureBitmapStorage(allocate(0x150)),stack=nativeStackStorage(allocate(0xa4));
 stack.words=allocate(0x400);film.field114=stack;film.field112=-1;film.fieldc=1;
 const shared={field84:allocate(strip.length*4),field88:strip.length};let first=0;
 const entries=strip.map(([name,bounds])=>{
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
 const shell={field368:0,field2ac:{field0:left,field4:0,field8:1024-left,fieldc:1080}},answers=[],asked=[],advanced=[];
 if(restored)world.restoredRoomSet={'South Seas Island':{}};
 world.getShlGlobals=()=>shell;
 const actor={execution:{field0:{},field3c24:film,field3c60:0,field140:0,field144:0,field148:0,field14c:0}},s=actor.execution;
 const frames=createNativeFilmstripFrames(world),playback=createNativeFilmstripPlayback(world);
 const read=()=>({field0:s.field140,field4:s.field144,field8:s.field148,fieldc:s.field14c});
 const write=rect=>{s.field140=rect.field0;s.field144=rect.field4;s.field148=rect.field8;s.field14c=rect.fieldc;};
 world.invokeNativeSouthSeasPropVirtual=(_actor,_table,slot,...args)=>{
  if(slot===0x1f8){const rect=read();if(playback.step(film,rect)){write(rect);advanced.push({tick:shell.field368,frame:film.field112});}return;}
  if(slot===0x2c){write(args[0]);return;}
  assert.equal(slot,0x2b8);assert.deepEqual(args,[15]);assert.ok(answers.length);asked.push(shell.field368);return answers.shift();
 };
 const props=createNativeSouthSeasProps(world);
 function reset(){s.field3c60=0;answers.length=0;asked.length=0;advanced.length=0;answers.push(0,1);playback.reset(film,0);frames.select(film,0);playback.selectNamed(film,'OnscreenA');}
 function step(tick){shell.field368=tick;(freshOwner?createNativeSouthSeasProps(world):props).shipAfterUpdate(actor);return{tick,frame:film.field112,state:s.field3c60,queued:stack.field90-stack.field98,rect:read()};}
 reset();return{shell,step,reset,asked,advanced,last:first-1};
}

function voyage(fixture,start=0){
 const rows=[];for(let tick=start;tick<start+200;tick++){
  const row=fixture.step(tick);rows.push(row);
  if(row.frame===fixture.last&&row.queued===0)return rows;
 }
 assert.fail('the ship did not complete its queued departure');
}

test('the restored ship keeps its native frames and dock while the wider voyage takes longer',()=>{
 const original=motionFixture(false,0),normal=motionFixture(true,0),wide=motionFixture(true,-448,true);
 const native=voyage(original),classic=voyage(normal),extended=voyage(wide);
 assert.deepEqual(classic,native,'normal restored placement and native playback remain identical');
 assert.deepEqual(voyage(motionFixture(false,-448)),native,'Petz 5 cadence does not change with the shell width');
 assert.deepEqual(wide.advanced.map(row=>row.frame),original.advanced.map(row=>row.frame),'every native frame remains in the same sequence');
 const byFrame=new Map(native.map(row=>[row.frame,row]));
 for(const row of extended){
  const old=byFrame.get(row.frame);
  assert.deepEqual([row.rect.field4,row.rect.fieldc,row.rect.field8-row.rect.field0],
   [old.rect.field4,old.rect.fieldc,old.rect.field8-old.rect.field0],'translation does not scale the ship or change its height');
  if([1,2,9,10].includes(row.frame))assert.equal(row.rect.field0,-448,'already cropped edge frames stay on the visible edge');
  if([4,5,6].includes(row.frame))assert.deepEqual(row.rect,old.rect,'arrival and waiting keep the original dock');
 }
 assert.deepEqual(extended.find(row=>row.frame===7).rect,byFrame.get(7).rect,'departure starts at the original dock');
 assert.ok(extended.find(row=>row.frame===3).rect.field0<0,'the complete ship crosses the added left wing');
 assert.equal(extended.at(-1).rect.field8,extended.at(-1).rect.field0,'the final frame is empty');
 wide.reset();const start=extended.at(-1).tick+40;
 const repeated=voyage(wide,start).map(row=>({...row,tick:row.tick-start}));
 assert.deepEqual(repeated,extended,'a repeated voyage resets travel time and does not accumulate a horizontal offset');
});

test('widescreen edge frames, the dock and the waiting turn keep native time while crossing steps take longer by the added distance',()=>{
 const classic=motionFixture(true,0),wide=motionFixture(true,-448),normal=voyage(classic),extended=voyage(wide);
 const shown=(rows,frame)=>rows.filter(row=>row.frame===frame).length;
 for(const frame of [0,1,2,4,5,6,8,9,10,11])assert.equal(shown(extended,frame),shown(normal,frame),`frame ${frame} keeps its native time`);
 // Frame 3 steps from the arrival's whole frame nearest the edge (x 110) to the
 // dock, frame 7 from beyond the dock to the departure's (x 104).
 for(const [frame,edge]of [[3,110],[7,104]]){
  const ratio=(209-edge+448)/(209-edge);
  assert.ok(Math.abs(shown(extended,frame)-shown(normal,frame)*ratio)<2,'the crossing step takes longer by the added distance within one native frame tick');
 }
 const waiting=rows=>rows.filter(row=>row.state===1).map(row=>[row.frame,row.queued]);
 assert.deepEqual(waiting(extended),waiting(normal),'WaitA advances and turns on the original tick cadence');
 const starts=rows=>rows.find(row=>row.state===1).tick;
 assert.deepEqual(wide.asked.map(tick=>tick-starts(extended)),classic.asked.map(tick=>tick-starts(normal)),
  'the same departure draws occur at the same offsets in the waiting sequence');
});

test('full ship frames move between animation advances while edge crops and native frame sizes stay intact',()=>{
 const f=motionFixture(true,-448,true),rows=voyage(f);
 for(const [frame,direction,nativeDistance]of [[3,1,209-110],[7,-1,215-104]]){
  const moving=rows.filter(row=>row.frame===frame);
  assert.ok(moving.length>=4,'the animation frame is held across several game ticks');
  for(let index=1;index<moving.length;index++){
   const before=moving[index-1],after=moving[index],distance=direction*(after.rect.field0-before.rect.field0);
   assert.ok(distance>0&&distance<=Math.ceil(nativeDistance/2)+1,'position advances at native speed on odd and even ticks');
   assert.equal(after.rect.field8-after.rect.field0,before.rect.field8-before.rect.field0,'movement does not stretch the bitmap');
  }
 }
 for(const row of rows.filter(row=>[1,2,9,10].includes(row.frame)))assert.equal(row.rect.field0,-448,'cropped source frames never float away from the edge');
 for(const [frame,x]of [[3,110],[8,104]])assert.equal(rows.find(row=>row.frame===frame).rect.field0,x-448,'the whole frame nearest the edge keeps its native distance from it');
 const arrival=rows.find(row=>row.frame===4);assert.equal(arrival.rect.field0,209,'interpolation ends at the exact dock');
 const repeated=motionFixture(true,-448);for(let tick=0;tick<=8;tick++)repeated.step(tick);
 const odd=repeated.step(9);assert.equal(odd.frame,3);assert.deepEqual(repeated.step(9),odd,'repeated odd-tick placement does not accumulate movement');
 const even=repeated.step(10);assert.deepEqual(repeated.step(10),even,'repeated even-tick placement does not advance the frame or position again');
});

test('a room-size change reanchors the current ship frame without advancing its animation',()=>{
 const f=motionFixture(true,-448);for(let tick=0;tick<=2;tick++)f.step(tick);
 const wide=f.step(3);assert.equal(wide.rect.field0,-448);
 f.shell.field2ac.field0=0;f.shell.field2ac.field8=1024;
 const normal=f.step(3);assert.equal(normal.frame,wide.frame);assert.equal(normal.rect.field0,0);
 f.shell.field2ac.field0=-448;f.shell.field2ac.field8=1472;
 assert.deepEqual(f.step(3),wide);
 // A whole frame part way through its crossing step returns to the same point.
 for(let tick=4;tick<=8;tick++)f.step(tick);
 const moving=f.step(9);assert.equal(moving.frame,3);assert.ok(moving.rect.field0>110-448&&moving.rect.field0<209);
 f.shell.field2ac.field0=0;f.shell.field2ac.field8=1024;
 assert.equal(f.step(9).rect.field0,110,'Classic shows the native position');
 f.shell.field2ac.field0=-448;f.shell.field2ac.field8=1472;
 assert.deepEqual(f.step(9),moving);
});

test('the widening departure frames never move the stern backward as the ship sails left',()=>{
 // Consecutive OffscreenA rectangles from the native PirateShip strip. The bow
 // travels farther left while the stern barely moves, widening the bitmap.
 const departure=[[212,24,278,145],[201,23,277,145],[189,22,275,145],
  [175,21,272,145],[162,21,271,145],[148,19,268,145],[134,19,264,145],
  [119,18,258,145],[104,18,251,145],[88,16,241,145],[71,16,231,145],
  [53,15,219,145],[35,14,205,145],[15,13,190,145],[0,10,173,146],[0,0,0,0]];
 const strip=[...groups.slice(0,2),['OffscreenA',departure]];
 const rows=voyage(motionFixture(true,-448,false,strip)).filter(row=>row.state===2&&row.frame>=7);
 for(let index=1;index<rows.length;index++){
  const before=rows[index-1],after=rows[index];
  assert.ok(after.rect.field0<=before.rect.field0,'the bow keeps moving toward the exit');
  assert.ok(after.rect.field8<=before.rect.field8,
   `the stern must not snap right when frame ${before.frame} advances to ${after.frame}`);
 }
 assert.equal(rows.at(-1).rect.field8,-448,'the departure ends outside the extended edge');
});

test('switching room sizes resets travel credit without retaining a slower Classic cadence or advancing twice',()=>{
 const f=motionFixture(true,-448);for(let tick=0;tick<=8;tick++)f.step(tick);
 assert.equal(f.step(9).frame,3,'the wide crossing step is held');
 f.shell.field2ac.field0=0;f.shell.field2ac.field8=1024;f.step(9);
 assert.equal(f.step(10).frame,4,'Classic resumes native frame stepping');
 const g=motionFixture(true,0);for(let tick=0;tick<=6;tick++)g.step(tick);
 g.shell.field2ac.field0=-448;g.shell.field2ac.field8=1472;g.step(7);
 const first=g.step(8);assert.equal(first.frame,3);assert.equal(first.rect.field0,110-448,'the crossing starts from the frame\'s wide position');
 assert.deepEqual(g.step(8),first);
 for(let tick=9;tick<=19;tick++)assert.equal(g.step(tick).frame,3,'the wider step does not retain Classic travel credit');
 assert.equal(g.step(20).frame,4);
});

// A finer strip shaped like the native one: cropped frames on both sides, the
// whole frames nearest the edge at x 4 and x 15, several whole frames between
// them and the dock, and a turn beyond the dock.
const fine=[
 ['OnscreenA',[[0,0,0,0],[0,100,25,170],[0,40,67,142],[4,40,78,143],[50,35,124,140],[100,30,174,140],[150,25,224,145],[190,22,264,145],[209,20,308,145]]],
 ['WaitA',[[214,20,310,145],[215,20,311,145]]],
 ['OffscreenA',[[215,20,311,145],[231,20,330,145],[212,20,300,145],[150,15,280,170],[80,13,230,175],[15,13,190,175],[0,10,173,183],[0,5,136,146],[0,0,0,0]]],
];
test('the wide ship enters and leaves at the edge at native speed and crosses the added wing without stalling',()=>{
 const native=voyage(motionFixture(true,0,false,fine)),wide=voyage(motionFixture(true,-448,false,fine));
 const rows=(list,frame)=>list.filter(row=>row.frame===frame);
 for(const frame of [0,1,2,8,11,12,16,17,18,19])assert.equal(rows(wide,frame).length,rows(native,frame).length,`frame ${frame} keeps its native time`);
 for(const frame of [1,2,17,18])for(const row of rows(wide,frame))assert.equal(row.rect.field0,-448,'cropped frames stay on the visible edge');
 assert.equal(rows(wide,3)[0].rect.field0,4-448,'the arriving ship appears at its native distance from the edge');
 for(const row of rows(wide,16))assert.equal(row.rect.field0,15-448,'the leaving ship reaches the edge at its native distance from it');
 // Each crossing lists its frames, its ends, the native x nearest the edge,
 // its native step count and its fastest native step.
 for(const [frames,from,to,edge,steps,fastest]of [[[3,4,5,6,7],4-448,209,4,5,50],[[13,14,15],212,15-448,15,3,70]]){
  const crossing=wide.filter(row=>frames.includes(row.frame)),direction=Math.sign(to-from);
  const ratio=(209-edge+448)/(209-edge);
  assert.ok(Math.abs(crossing.length-2*steps*ratio)<2,'the crossing takes longer by the added distance');
  const travel=[...crossing,wide[wide.indexOf(crossing.at(-1))+1]],path=travel.map(row=>row.rect.field0);
  assert.equal(path[0],from);assert.equal(path.at(-1),to);
  for(let index=1;index<path.length;index++){
   const moved=direction*(path[index]-path[index-1]);
   assert.ok(moved>0||path[index]===to,`the ship moves on every tick until it reaches ${to}: ${path.join(',')}`);
   // A new bitmap includes its native displacement. Only the added widescreen
   // offset is interpolated, otherwise the changing silhouette moves twice.
   const nativeStep=travel[index].frame===travel[index-1].frame?0:fastest;
   assert.ok(moved<=nativeStep+fastest/2+3,`movement is bounded by the native frame step and added offset: ${path.join(',')}`);
  }
 }
});
