import test from 'node:test';import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeTextureBitmapStorage} from '../../web/petz/native-texture-bitmap.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {nativeStackStorage} from '../../web/petz/native-stack-storage.js';
import {createNativeFilmstripLoading,initializeNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';
import {createNativeFilmstripPlayback} from '../../web/petz/native-filmstrip-playback.js';
import {createNativeSouthSeasProps} from '../../web/petz/native-south-seas-props.js';
// The South Seas ship while it waits (original-game/bug-fixes.md, "The South Seas ship jumps back while it waits"). The original
// Host RunUpdate 10001350 pushes "WaitA" again on a failed 15% draw (1000142d..10001454), so the group's last frame is
// followed by its first; the port queues the same number of frames as a turn back and out again. Each run below
// plays the routine as the game does: the play-out test first, then on every even tick the strip's step (+1f8).
const SHIP=[['OnscreenA',51],['WaitA',10],['OffscreenA',40]],range=(a,n)=>Array.from({length:n},(_,i)=>a+i);
// A strip of the given groups; frame i has the rectangle [i,20,i+96,145], so a frame's place shows in the ship's.
function synthetic(groups){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},alloc=world.allocateNativePetConstruction,film=createNativeTextureBitmapStorage(alloc(0x150)),stack=nativeStackStorage(alloc(0xa4));
 stack.words=alloc(0x400);film.field114=stack;film.field112=-1;film.fieldc=1;const shared={field84:alloc(groups.length*4),field88:groups.length};let first=0;
 const sprites=groups.map(([name,count])=>{const v=createNativeHeapRecordViews(heap,alloc(32));v.pointers.add(16);const row=v.record(0,32);row.field10=heap.registerStaticStorage(new TextEncoder().encode(name+'\0'));row.field14=first;row.field1c=count;
  const bytes=alloc(count*24),d=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);for(let i=0;i<count;i++){d.setInt16(i*24,first+i,true);d.setInt16(i*24+2,20,true);d.setUint16(i*24+8,125,true);d.setUint16(i*24+10,96,true);}row.field18=bytes;first+=count;return row;});
 heap.pointerWords(shared.field84).forEach((_,i,words)=>{words[i]=sprites[i];});film.field148=shared;return{world,film};}
// ticks updates of the ship from its Start; draws answers each 15% draw. original: the routine as the original has it.
function run({world,film},draws,ticks,original=false){
 const frames=createNativeFilmstripFrames(world),playback=createNativeFilmstripPlayback(world),answers=[...draws],asked=[],rows=[];let tick=0;
 const actor={execution:{field0:{},field3c24:film,field3c60:0,field140:0,field144:20,field148:96,field14c:145}},s=actor.execution,stack=film.field114;
 const step=()=>{const rect={field0:s.field140,field4:s.field144,field8:s.field148,fieldc:s.field14c};if(playback.step(film,rect)){s.field140=rect.field0;s.field144=rect.field4;s.field148=rect.field8;s.field14c=rect.fieldc;}};
 const draw=()=>{asked.push(tick);assert.ok(answers.length,'an unexpected draw');return answers.shift();};
 world.getShlGlobals=()=>({field368:tick,field2ac:{field0:0,field4:0,field8:1020,fieldc:718}});
 world.invokeNativeSouthSeasPropVirtual=(a,table,slot,...args)=>{assert.equal(a,actor);if(slot===0x2b8){assert.deepEqual(args,[15]);return draw();}assert.equal(slot,0x1f8);return step();};
 const props=createNativeSouthSeasProps(world);
 playback.reset(film,0);frames.select(film,frames.find(film,'OnscreenA'));playback.selectNamed(film,'OnscreenA'); //Start 10001490
 for(;tick<ticks;tick++){
  if(!original)props.shipAfterUpdate(actor);
  else{if(stack.field90<=stack.field98){if(s.field3c60===0){s.field3c60=1;playback.selectNamed(film,'WaitA');}else if(s.field3c60===1){if(draw()){s.field3c60=2;playback.selectNamed(film,'OffscreenA');}else playback.selectNamed(film,'WaitA');}}
   if(tick%2===0)step();}
  rows.push({tick,state:s.field3c60,frame:film.field112,queued:stack.field90-stack.field98,left:s.field140,right:s.field148});}
 return{rows,asked,left:answers.length};}
const shown=rows=>rows.filter((r,i)=>i%2===0).map(r=>r.frame); //one frame for two ticks
test('The waiting ship turns back and out again: every frame next to the last, on the ticks and with the draws of the original',()=>{
 const draws=[0,0,0,1],ticks=2*(51+10+30+12),fixed=run(synthetic(SHIP),draws,ticks),original=run(synthetic(SHIP),draws,ticks,true),turn=[59,58,57,56,55,56,57,58,59,60];
 assert.deepEqual(shown(original.rows),[...range(0,51),...range(51,10),...range(51,10),...range(51,10),...range(51,10),...range(61,12)]);
 assert.deepEqual(shown(fixed.rows),[...range(0,51),...range(51,10),...turn,...turn,...turn,...range(61,12)]);
 // What the room's logic reads is the same on every tick: the state, how much of the strip is left, and the draws.
 assert.deepEqual(fixed.rows.map(r=>[r.tick,r.state,r.queued]),original.rows.map(r=>[r.tick,r.state,r.queued]));
 assert.deepEqual(fixed.asked,original.asked);assert.deepEqual(fixed.asked,[121,141,161,181]);assert.equal(fixed.left,0);assert.equal(original.left,0);
 // Outside the repeated passes the frames are the original's, and the ship stands where its frame puts it in both.
 fixed.rows.forEach((r,i)=>{const o=original.rows[i];if(r.tick<122||r.tick>=182)assert.equal(r.frame,o.frame,`tick ${r.tick}`);else assert.ok(r.frame>=51&&r.frame<=60,`tick ${r.tick}`);
  assert.deepEqual([r.left,r.right],[r.frame,r.frame+96],`tick ${r.tick}`);assert.deepEqual([o.left,o.right],[o.frame,o.frame+96],`tick ${o.tick}`);});
 const jumps=list=>list.slice(1).map((f,i)=>Math.abs(f-list[i])).filter(d=>d>1);
 assert.deepEqual(jumps(shown(original.rows)),[9,9,9]);assert.deepEqual(jumps(shown(fixed.rows)),[]);
});
test('A draw that sends the ship away is honoured on the first play-out, and the strip then continues from the last waiting frame',()=>{
 const fixed=run(synthetic(SHIP),[1],2*(51+10+5)),original=run(synthetic(SHIP),[1],2*(51+10+5),true);
 assert.deepEqual(fixed.rows,original.rows);assert.deepEqual(fixed.asked,[121]);assert.deepEqual(shown(fixed.rows).slice(49),[49,50,...range(51,10),61,62,63,64,65]);
});
test('The turn keeps the length of any waiting group and ends on its last frame',()=>{
 for(const [count,turn] of [[1,[0]],[2,[0,1]],[3,[1,1,2]],[4,[2,1,2,3]],[9,[7,6,5,4,4,5,6,7,8]],[10,[8,7,6,5,4,5,6,7,8,9]]]){
  const f=synthetic([['OnscreenA',2],['WaitA',count],['OffscreenA',3]]),ticks=2*(2+count*3+3),fixed=run(f,[0,0,1],ticks),original=run(synthetic([['OnscreenA',2],['WaitA',count],['OffscreenA',3]]),[0,0,1],ticks,true),wait=range(2,count),back=turn.map(i=>2+i);
  assert.deepEqual(shown(fixed.rows),[0,1,...wait,...back,...back,2+count,3+count,4+count],`a group of ${count}`);
  assert.deepEqual(fixed.rows.map(r=>[r.state,r.queued]),original.rows.map(r=>[r.state,r.queued]),`a group of ${count}`);assert.deepEqual(fixed.asked,original.asked);}
});
// The original strip: the same turn over its own frames, each drawn where its own rectangle puts it.
test('The original PirateShip strip waits on frames 51..60 and turns back to 55',{skip:!process.env.PETZ_GAME_DIR},()=>{
 const result=spawnSync('.venv/Scripts/python.exe',['-c',"import os,base64;from pathlib import Path;from server.petz.assets import PeFile;print(base64.b64encode(PeFile(Path(os.environ['PETZ_GAME_DIR'])/'Resource'/'Area'/'South Seas.env').get('SPR','PIRATESHIP')).decode())"],{encoding:'utf8',maxBuffer:16*1024*1024});assert.equal(result.status,0,result.stderr);
 const bytes=new Uint8Array(Buffer.from(result.stdout.trim(),'base64')),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),resource={},world={...heap.hostServices,getShlGlobals:()=>({flag18:0,field38:'',field518:resource,field528:[],field52c:0,field51c:[],field520:0}),getRawMemoryErrorState:()=>({}),updateInitGasGuage(){},getNativeFilmstripStackBytes:n=>new Uint8Array(n).fill(0xa5),findResource:()=>({bytes}),sizeofResource:(_m,r)=>r.bytes.length,loadResource:(_m,r)=>r,lockResource:r=>r.bytes,freeResource(){},nextRandom:()=>assert.fail('the strip must not consume CRT draws')};
 initializeNativeFilmstripCache(world,heap);const films=createNativeFilmstripLoading(world),film=films.construct(world.allocateNativePetConstruction(0x150),null);assert.equal(films.load(film,'PirateShip.spr'),true);
 const frames=createNativeFilmstripFrames(world),fixed=run({world,film},[0,0,1],2*(51+10+20+8)),turn=[59,58,57,56,55,56,57,58,59,60];
 assert.deepEqual(shown(fixed.rows),[...range(0,51),...range(51,10),...turn,...turn,...range(61,8)]);assert.deepEqual(fixed.asked,[121,141,161]);
 // Frames 0..15 are blank; from the first drawn frame on the ship stands at one fixed offset from its frame's own rectangle.
 const offsets=new Set(fixed.rows.filter(r=>r.frame>=16).map(r=>{const own=frames.rectangle(film,{},r.frame);return `${r.left-own.field0},${r.right-own.field8}`;}));assert.equal(offsets.size,1,[...offsets].join(' '));
});
