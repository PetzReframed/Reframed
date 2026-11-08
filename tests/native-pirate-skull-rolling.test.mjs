import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createNativeFamilyRoomToyConstruction} from '../web/native-family-room-toy-construction.js';
import {createNativeSpriteShel} from '../web/native-sprite-shel.js';
import {createNativeFilmstripPlayback} from '../web/native-filmstrip-playback.js';
import {createNativeFilmstripFrames} from '../web/native-filmstrip-frames.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../web/native-family-room-toy-resource-inventory.js';
import {createNativeToyUpdateVirtuals} from '../web/native-toy-update-virtuals.js';
import {NATIVE_AREA_TABLES} from '../web/native-area-construction.js';
import {createNativeFamilyRoomToyPhases} from '../web/native-family-room-toy-phases.js';
const input=process.env.PETZ_GAME_DIR?spawnSync('.venv/Scripts/python.exe',['-c',"import os,base64;from pathlib import Path;from petz.assets import PeFile;print(base64.b64encode(PeFile(Path(os.environ['PETZ_GAME_DIR'])/'Resource/Toyz/Pirate Skull.toy').get('SPR','BALL_S3')).decode())"],{encoding:'utf8'}):null;
function fixture(){
 assert.equal(input.status,0,input.stderr);const bytes=Buffer.from(input.stdout.trim(),'base64'),count=bytes.readUInt32LE(0),base=4+count*4,groups=[];let first=0;
 for(let i=0;i<count;i++){const start=base+bytes.readUInt32LE(4+i*4),length=bytes[start],frames=bytes.readUInt32LE(start+length+6),records=start+length+10;groups.push({field14:first,field1c:frames,field18:new Uint8Array(bytes.subarray(records,records+24*frames)),field10:new Uint8Array(bytes.subarray(start+1,start+length+2))});first+=frames;}
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextRandom:()=>assert.fail('animation must not draw RNG'),global66a820:{field0:NATIVE_AREA_TABLES.root}},actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c74),NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(m=>m.container==='Toyz/Pirate Skull.toy')),s=actor.execution;
 const film={fieldc:1,field112:0,field118:1,field10:new Uint8Array(256),field114:{field90:0,field98:0,words:Array(128).fill(0)},field148:{field88:groups.length,field84:groups}};s.field3c24=film;s.field3b64=world.global66a820;s.field3c10=1;s.flag3665=0;
 const play=createNativeFilmstripPlayback(world),frames=createNativeFilmstripFrames(world);film.field112=frames.find(film,'RestingA');film.field10.set(new TextEncoder().encode('RestingA'));
 [s.field140,s.field144,s.field148,s.field14c]=[300,500,354,567];const raw=heap.bytes(actor),data=new DataView(raw.buffer,raw.byteOffset,raw.length);let holder=null,script=-1,refresh=0,writes=0,fixes=0;
 const rect=()=>({field0:s.field140,field4:s.field144,field8:s.field148,fieldc:s.field14c});
 const actual=createNativeToyUpdateVirtuals(world);
 const virtual=(a,t,slot,...args)=>{if(slot===0x21c)return holder;if(slot===0x18c)return script;if(slot===0x28)return rect();if(slot===0x2c){writes++;return actual(a,t,slot,...args);}if(slot===0x1ac){fixes++;return actual(a,t,slot,...args);}if(slot===0x1f8){refresh++;return;}assert.fail('unexpected slot '+slot.toString(16));};
 const api=createNativeSpriteShel(world,virtual),tick=()=>{s.flag3690=1;api.runRollingUpdate(actor,()=>{});};
 return{world,virtual,actor,s,film,play,frames,tick,data,setHolder:x=>holder=x,setScript:x=>script=x,get refresh(){return refresh;},get writes(){return writes;},get fixes(){return fixes;}};
}
test('original Skull RollA/B play in opposite directions, preserve floor anchor and stop to RestingA',{skip:!input},()=>{
 for(const angle of [0,Math.PI]){const f=fixture();f.data.setFloat64(0x3bd0,4,true);f.data.setFloat64(0x3bd8,angle,true);const seen=new Set();
  for(let i=0;i<32;i++){f.tick();seen.add(f.film.field112);assert.equal(f.s.field14c,567);assert.equal(Math.trunc((f.s.field140+f.s.field148)/2),327);assert.equal(f.s.flag13c,1);}
  const name=angle===0?'RollA':'RollB',first=f.frames.find(f.film,name);assert.ok(seen.has(first));assert.ok(seen.size>=21);assert.equal(f.refresh,0);assert.equal(f.writes,32);assert.equal(f.fixes,32);
  f.data.setFloat64(0x3bd0,0,true);f.tick();assert.equal(f.film.field112,f.frames.find(f.film,'RestingA'));assert.equal(f.s.field14c,567);assert.equal(f.data.getFloat64(0x3bd0,true),0);
 }
});
test('held, scripted, airborne, foreign-owned and pending drop animation keep the original refresh',{skip:!input},()=>{
 for(const excluded of ['held','script','air','host','drop']){const f=fixture();f.data.setFloat64(0x3bd0,4,true);if(excluded==='held')f.setHolder({});if(excluded==='script')f.setScript(1);if(excluded==='air')f.s.field3c10=0;if(excluded==='host')f.s.field3b64={};if(excluded==='drop')f.play.selectNamed(f.film,'DroppedA');const frame=f.film.field112;f.tick();assert.equal(f.refresh,1,excluded);assert.equal(f.film.field112,frame);assert.equal(f.writes,0);}
});

test('canonical Skull Host phase preserves base physics displacement and reverses the active roll without RNG',{skip:!input},()=>{
 const f=fixture();f.data.setFloat64(0x3bd0,4,true);f.world.invokeNativeFamilyRoomToyUpdateVirtual=f.virtual;let updates=0;
 f.world.runNativeFamilyRoomToyBaseUpdate=()=>{updates++;f.s.field140+=7;f.s.field148+=7;f.s.field144+=2;f.s.field14c+=2;f.s.flag3690=1;};
 const phase=createNativeFamilyRoomToyPhases(f.world),host=f.s.field3430.field0;
 phase.invokeHost(f.actor,host,8);assert.equal(f.film.field112,f.frames.find(f.film,'RollA'));assert.equal(f.s.field14c,569);assert.equal(Math.trunc((f.s.field140+f.s.field148)/2),334);
 f.data.setFloat64(0x3bd8,Math.PI,true);phase.invokeHost(f.actor,host,8);assert.equal(f.film.field112,f.frames.find(f.film,'RollB'));assert.equal(f.s.field14c,571);assert.equal(Math.trunc((f.s.field140+f.s.field148)/2),341);assert.equal(updates,2);assert.equal(f.data.getFloat64(0x3bd0,true),4);
});
