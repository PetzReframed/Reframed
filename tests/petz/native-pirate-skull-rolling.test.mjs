import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativeSpriteShel} from '../../web/petz/native-sprite-shel.js';
import {createNativeFilmstripPlayback} from '../../web/petz/native-filmstrip-playback.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
import {createNativeFamilyRoomToyPhases} from '../../web/petz/native-family-room-toy-phases.js';
const input=process.env.PETZ_GAME_DIR?spawnSync('.venv/Scripts/python.exe',['-c',"import os,base64;from pathlib import Path;from server.petz.assets import PeFile;print(base64.b64encode(PeFile(Path(os.environ['PETZ_GAME_DIR'])/'Resource/Toyz/Pirate Skull.toy').get('SPR','BALL_S3')).decode())"],{encoding:'utf8'}):null;
function fixture(realRefresh=false){
 assert.equal(input.status,0,input.stderr);const bytes=Buffer.from(input.stdout.trim(),'base64'),count=bytes.readUInt32LE(0),base=4+count*4,groups=[];let first=0;
 for(let i=0;i<count;i++){const start=base+bytes.readUInt32LE(4+i*4),length=bytes[start],frames=bytes.readUInt32LE(start+length+6),records=start+length+10;groups.push({field14:first,field1c:frames,field18:new Uint8Array(bytes.subarray(records,records+24*frames)),field10:new Uint8Array(bytes.subarray(start+1,start+length+2))});first+=frames;}
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextRandom:()=>assert.fail('animation must not draw RNG'),global66a820:{field0:NATIVE_AREA_TABLES.root}},actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c74),NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(m=>m.container==='Toyz/Pirate Skull.toy')),s=actor.execution;
 const film={fieldc:1,field112:0,field118:1,field10:new Uint8Array(256),field114:{field90:0,field98:0,words:Array(128).fill(0)},field148:{field88:groups.length,field84:groups}};s.field3c24=film;s.field3b64=world.global66a820;s.field3c10=1;s.flag3665=0;
 const play=createNativeFilmstripPlayback(world),frames=createNativeFilmstripFrames(world);film.field112=frames.find(film,'RestingA');film.field10.set(new TextEncoder().encode('RestingA'));
 [s.field140,s.field144,s.field148,s.field14c]=[300,500,354,567];const raw=heap.bytes(actor),data=new DataView(raw.buffer,raw.byteOffset,raw.length);let holder=null,script=-1,refresh=0,writes=0,fixes=0;
 const rect=()=>({field0:s.field140,field4:s.field144,field8:s.field148,fieldc:s.field14c});
 const actual=createNativeToyUpdateVirtuals(world);
 const virtual=(a,t,slot,...args)=>{if(slot===0x21c)return holder;if(slot===0x18c)return script;if(slot===0x28)return rect();if(slot===0x2c){writes++;return actual(a,t,slot,...args);}if(slot===0x1ac){fixes++;return actual(a,t,slot,...args);}if(slot===0x1f8){refresh++;return realRefresh?actual(a,t,slot,...args):undefined;}assert.fail('unexpected slot '+slot.toString(16));};
 const api=createNativeSpriteShel(world,virtual),tick=()=>{s.flag3690=1;api.runRollingUpdate(actor,()=>{});};
 return{world,virtual,actor,s,film,play,frames,tick,data,api,setHolder:x=>holder=x,setScript:x=>script=x,get refresh(){return refresh;},get writes(){return writes;},get fixes(){return fixes;}};
}
// The eight sides of native-sprite-shel.js: RollA frames, clockwise from standing. RollA 0..13 turn 270 degrees and
// 13..24 only 66 (RollB starts with those), so one authored frame per update left a floor slide all but unturned.
const SIDES=[17,23,1,4,6,8,10,12],side=f=>SIDES.indexOf(f.film.field112-f.frames.find(f.film,'RollA')),box=f=>[f.s.field140,f.s.field144,f.s.field148,f.s.field14c];
test('the Skull turns one side per update, clockwise to the right and back to the left, on its floor anchor, and keeps the side it stops on',{skip:!input},()=>{
 for(const[angle,step]of[[0,1],[Math.PI,7]]){const f=fixture();f.data.setFloat64(0x3bd0,4,true);f.data.setFloat64(0x3bd8,angle,true);const seen=new Set();
  for(let i=0;i<16;i++){f.tick();assert.equal(side(f),(i+1)*step%8);if(i<8)seen.add(f.film.field112);assert.equal(f.s.field14c,567);assert.equal(Math.trunc((f.s.field140+f.s.field148)/2),327);assert.equal(f.s.flag13c,1);assert.equal(f.film.field114.field98,f.film.field114.field90);}
  assert.equal(seen.size,8);assert.equal(f.refresh,0);assert.equal(f.writes,16);assert.equal(f.fixes,16);
  const stopped=f.film.field112,lying=box(f);assert.equal(side(f),0);f.data.setFloat64(0x3bd0,0,true);
  for(let i=0;i<3;i++){f.tick();assert.equal(f.film.field112,stopped);assert.deepEqual(box(f),lying);}
  assert.equal(f.refresh,3);assert.equal(f.writes,16);assert.equal(f.data.getFloat64(0x3bd0,true),0);
  const size=f.frames.rectangle(f.film,{},stopped);assert.deepEqual([lying[2]-lying[0],lying[3]-lying[1]],[size.field8-size.field0,size.fieldc-size.field4]);
  f.data.setFloat64(0x3bd0,4,true);f.tick();assert.equal(side(f),step);assert.equal(f.s.field14c,567);
  // A push the other way turns back through the side it came from: no restart, no jump of pose.
  f.data.setFloat64(0x3bd8,Math.PI-angle,true);f.tick();assert.equal(f.film.field112,stopped);f.tick();assert.equal(side(f),8-step);assert.equal(f.s.field14c,567);assert.equal(Math.trunc((f.s.field140+f.s.field148)/2),327);
 }
});
test('the eight sides are eight different RollA pictures and either direction shows them all in eight updates from any side',{skip:!input},()=>{
 const g=fixture(),roll=g.film.field148.field84.find(x=>String.fromCharCode(...x.field10.subarray(0,5))==='RollA'),view=new DataView(roll.field18.buffer,roll.field18.byteOffset,roll.field18.length);
 assert.equal(roll.field1c,25);assert.equal(new Set(SIDES.map(n=>view.getUint32(n*24+12,true))).size,8);
 for(let start=0;start<8;start++)for(const[angle,step]of[[0,1],[Math.PI,7]]){const f=fixture(),label=`from side ${start} heading ${angle}`;f.data.setFloat64(0x3bd0,4,true);for(let i=0;i<start;i++)f.tick();
  assert.equal(side(f),start===0?-1:start,label);f.data.setFloat64(0x3bd8,angle,true);const seen=new Set();
  for(let i=0;i<8;i++){f.tick();assert.equal(side(f),(start+(i+1)*step)%8,label);seen.add(f.film.field112);assert.equal(f.s.field14c,567,label);assert.equal(Math.trunc((f.s.field140+f.s.field148)/2),327,label);}
  assert.equal(seen.size,8,label);assert.equal(f.refresh,0,label);}
});
test('a lying Skull enters a native strip without the roll canvas displacement and is restored standing',{skip:!input},()=>{
 const centre=f=>[Math.trunc((f.s.field140+f.s.field148)/2),Math.trunc((f.s.field144+f.s.field14c)/2)],lie=f=>{f.data.setFloat64(0x3bd0,4,true);for(let i=0;i<7;i++)f.tick();f.data.setFloat64(0x3bd0,0,true);f.tick();assert.equal(side(f),7);};
 // Pickup 4ebad0: reset(1), GrabbedA; the holder's update refreshes it.
 let f=fixture(true);lie(f);const before=centre(f);f.setHolder({});f.play.reset(f.film,1);f.play.selectNamed(f.film,'GrabbedA');f.tick();
 assert.equal(f.film.field112,f.frames.find(f.film,'GrabbedA'));assert.deepEqual(centre(f),before);assert.deepEqual([f.s.field148-f.s.field140,f.s.field14c-f.s.field144],[54,67]);
 // A strip queued while it lies loose is entered on the floor anchor.
 f=fixture();lie(f);f.play.selectNamed(f.film,'RestingA');f.tick();assert.equal(f.film.field112,f.frames.find(f.film,'RestingA'));assert.deepEqual([f.s.field140,f.s.field144,f.s.field148,f.s.field14c],[300,500,354,567]);
 // Host::Load 4c15d0 restores the saved bounds of the lying frame onto a fresh strip.
 f=fixture();lie(f);const saved=[f.s.field140,f.s.field144,f.s.field148,f.s.field14c];assert.notDeepEqual([saved[2]-saved[0],saved[3]-saved[1]],[54,67]);const g=fixture();[g.s.field140,g.s.field144,g.s.field148,g.s.field14c]=saved;let sets=0;
 g.api.standRestored(g.actor,r=>{sets++;[g.s.field140,g.s.field144,g.s.field148,g.s.field14c]=[r.field0,r.field4,r.field8,r.fieldc];});assert.equal(sets,1);assert.deepEqual([g.s.field140,g.s.field144,g.s.field148,g.s.field14c],[300,500,354,567]);
 g.api.standRestored(g.actor,()=>sets++);assert.equal(sets,1);
});
test('held, scripted, foreign-owned and a drop animation pending at speed 3 keep the original refresh',{skip:!input},()=>{
 for(const excluded of ['held','script','host','drop']){const f=fixture();f.data.setFloat64(0x3bd0,excluded==='drop'?3:4,true);if(excluded==='held')f.setHolder({});if(excluded==='script')f.setScript(1);if(excluded==='host')f.s.field3b64={};if(excluded==='drop')f.play.selectNamed(f.film,'DroppedA');const frame=f.film.field112;f.tick();assert.equal(f.refresh,1,excluded);assert.equal(f.film.field112,frame);assert.equal(f.writes,0);}
});
// Sprite_Ball::RunUpdate 492e80 has no floor test: its four heading sectors roll in flight (+3c10 0 and 3) as on the floor (1) and a support (2).
test('the Skull turns for all eight throw headings on the floor, on a support and in flight',{skip:!input},()=>{
 const q=Math.PI/4,headings=[[0,1],[q,1],[2*q,1],[3*q,7],[4*q,7],[-3*q,7],[-2*q,1],[-q,1]];
 for(const mode of [0,1,2,3])for(const[angle,step]of headings){const f=fixture(),label=`heading ${angle} mode ${mode}`;f.s.field3c10=mode;f.data.setFloat64(0x3bd0,4,true);f.data.setFloat64(0x3bd8,angle,true);
  for(let i=0;i<8;i++){f.tick();assert.equal(side(f),(i+1)*step%8,label);assert.equal(f.s.field14c,567,label);assert.equal(Math.trunc((f.s.field140+f.s.field148)/2),327,label);assert.equal(f.film.field114.field98,f.film.field114.field90,label);}
  assert.equal(f.refresh,0,label);assert.equal(f.writes,8,label);assert.equal(f.s.field3c10,mode,label);assert.equal(f.data.getFloat64(0x3bd8,true),angle,label);}
});
// ToySprite::RunClicksDropped 4ebb50 queues DroppedA and RestingA on every release.
test('a throw in either direction cuts the pending drop strip, turns through all eight sides and rests on the side it stops on',{skip:!input},()=>{
 const group=f=>String.fromCharCode(...f.film.field10.subarray(0,f.film.field10.indexOf(0))),release=f=>{f.play.reset(f.film,0);f.play.selectNamed(f.film,'DroppedA');f.play.selectNamed(f.film,'RestingA');};
 for(const[angle,step]of[[0,1],[Math.PI,7]]){const f=fixture(),seen=new Set();release(f);f.data.setFloat64(0x3bd0,12,true);f.data.setFloat64(0x3bd8,angle,true);
  for(let i=0;i<8;i++){f.tick();assert.equal(side(f),(i+1)*step%8);assert.equal(f.film.field114.field98,f.film.field114.field90);assert.equal(f.s.field14c,567);seen.add(f.film.field112);}
  assert.equal(seen.size,8);assert.equal(f.refresh,0);f.tick();assert.equal(side(f),step);
  f.data.setFloat64(0x3bd0,0,true);const stopped=f.film.field112,lying=box(f);for(let i=0;i<3;i++){f.tick();assert.equal(f.film.field112,stopped);assert.deepEqual(box(f),lying);}
  assert.equal(f.refresh,3);}
 // Exactly 3 is not above the Ball's 5abc50: a put-down keeps its drop strip.
 const f=fixture();release(f);f.data.setFloat64(0x3bd0,3,true);f.tick();assert.equal(f.refresh,1);assert.equal(f.writes,0);assert.equal(f.film.field114.field90-f.film.field114.field98,7);assert.equal(group(f),'RestingA');
});

test('canonical Skull Host phase preserves base physics displacement and turns the Skull back without RNG',{skip:!input},()=>{
 const f=fixture();f.data.setFloat64(0x3bd0,4,true);f.world.invokeNativeFamilyRoomToyUpdateVirtual=f.virtual;let updates=0;
 f.world.runNativeFamilyRoomToyBaseUpdate=()=>{updates++;f.s.field140+=7;f.s.field148+=7;f.s.field144+=2;f.s.field14c+=2;f.s.flag3690=1;};
 const phase=createNativeFamilyRoomToyPhases(f.world),host=f.s.field3430.field0;
 phase.invokeHost(f.actor,host,8);assert.equal(side(f),1);assert.equal(f.s.field14c,569);assert.equal(Math.trunc((f.s.field140+f.s.field148)/2),334);
 f.data.setFloat64(0x3bd8,Math.PI,true);phase.invokeHost(f.actor,host,8);assert.equal(side(f),0);assert.equal(f.s.field14c,571);assert.equal(Math.trunc((f.s.field140+f.s.field148)/2),341);assert.equal(updates,2);assert.equal(f.data.getFloat64(0x3bd0,true),4);
});
