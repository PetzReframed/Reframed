import {createNativeShellStorage} from '../../web/petz/native-shell-construction.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeFamilyRoomToyConstruction,nativeFamilyRoomToyTables} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';
import {createNativeFilmstripPlayback} from '../../web/petz/native-filmstrip-playback.js';
import {createNativeDesertTortoise,nativeDesertTortoiseView,NATIVE_DESERT_TORTOISE_SHA256,NATIVE_TORTOISE_ANGLES} from '../../web/petz/native-desert-tortoise.js';

// Read the original resources as data only. Keep their complete frame tables,
// including the different directional origins and retained Walk frame sizes.
test('original directional films invalidate and resize an empty-queue resting/held/released tortoise',{skip:!process.env.PETZ_GAME_DIR},()=>{
 const input=spawnSync('.venv/Scripts/python.exe',['-c',"import os,json,base64,hashlib;from pathlib import Path;from server.petz.assets import PeFile;p=Path(os.environ['PETZ_GAME_DIR'])/'Resource/Toyz/Desert Tortoise.toy';pe=PeFile(p);print(json.dumps({'sha':hashlib.sha256(p.read_bytes()).hexdigest(),'rows':{n:base64.b64encode(pe.get('SPR',n)).decode() for n in ['TORT_X1','TORT_X1_RIGHT']}}))"],{encoding:'utf8',maxBuffer:4*1024*1024});
 assert.equal(input.status,0,input.stderr);const original=JSON.parse(input.stdout);assert.equal(original.sha,NATIVE_DESERT_TORTOISE_SHA256);
 function film(name,index){const bytes=Buffer.from(original.rows[name],'base64'),count=bytes.readUInt32LE(0),base=4+count*4,groups=[];let first=0;
  for(let i=0;i<count;i++){const start=base+bytes.readUInt32LE(4+i*4),length=bytes[start],frames=bytes.readUInt32LE(start+length+6),records=start+length+10;groups.push({field14:first,field1c:frames,field18:new Uint8Array(bytes.subarray(records,records+24*frames)),field10:new Uint8Array(bytes.subarray(start+1,start+length+2))});first+=frames;}
  return {fieldc:1,field112:index,field118:1,field114:{field90:0,field98:0,words:[]},field148:{field88:groups.length,field84:groups}};
 }
 for(const [leftIndex,rightIndex] of [[79,52],[38,38]])for(const state of [0,6,7])for(const direction of ['left','right']){
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getNativeDesertTortoiseStackBytes:(_a,n)=>new Uint8Array(n),getShlGlobals:()=>shell,nextRandom:()=>0},module={container:'Toyz/Desert Tortoise.toy',sha256:NATIVE_DESERT_TORTOISE_SHA256},actor=nativeDesertTortoiseView(createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c94),module)),s=actor.execution;
  const shell=createNativeShellStorage(heap.registerStaticStorage(new Uint8Array(0x764)));Object.assign(shell.field2ac,{left:0,top:0,right:1024,bottom:768});
  world.nextRandom=()=>{throw Error('direction reconciliation must not consume RNG');};assert.equal(s.field0,nativeFamilyRoomToyTables(module).root);
  s.field3b64=null;s.field3c80=film('TORT_X1',leftIndex);s.field3c84=film('TORT_X1_RIGHT',rightIndex);s.field3c24=direction==='left'?s.field3c84:s.field3c80;s.field3c6c=state;s.field3c10=0;
  const frames=createNativeFilmstripFrames(world),play=createNativeFilmstripPlayback(world),incoming=direction==='left'?s.field3c80:s.field3c84,source=frames.rectangle(incoming,{},incoming.field112),old=frames.rectangle(s.field3c24,{},s.field3c24.field112);
  [s.field140,s.field144,s.field148,s.field14c]=[400,300,400+old.field8-old.field0,300+old.fieldc-old.field4];const before=[s.field140,s.field144,s.field148,s.field14c],center=[Math.trunc((before[0]+before[2])/2),Math.trunc((before[1]+before[3])/2)];
  const raw=heap.bytes(actor),data=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);data.setFloat64(0x3c78,NATIVE_TORTOISE_ANGLES[direction],true);data.setFloat64(0x3bd0,1,true);
  let writes=0;const virtual=createNativeToyUpdateVirtuals(world);
  const dispatch=(a,t,slot,...args)=>{if(slot===0x2c)writes++;return virtual(a,t,slot,...args);};
  const api=createNativeDesertTortoise(world,dispatch);api.changeState(actor);
  assert.equal(s.field3c24,incoming);assert.equal(s.field3c6c,state);assert.equal(incoming.field112,direction==='left'?leftIndex:rightIndex,'retained animation frame unchanged');
  assert.equal(s.field148-s.field140,source.field8-source.field0,'current film width replaces outgoing width');assert.equal(s.field14c-s.field144,source.fieldc-source.field4,'current film height replaces outgoing height');
  assert.deepEqual([Math.trunc((s.field140+s.field148)/2),Math.trunc((s.field144+s.field14c)/2)],center,'film switch preserves actor center');
  assert.equal(writes,1);assert.equal(s.flag13c,1,'native Dirty marks current image damage');assert.equal(s.flag137,1,'native Dirty(1) requests complete image redraw');
  assert.equal(play.step(incoming,{field0:s.field140,field4:s.field144,field8:s.field148,fieldc:s.field14c}),false,'no queued frame is invented');
  s.flag13c=0;s.flag137=0;api.changeState(actor);assert.equal(writes,1,'same film does not repeatedly invalidate');assert.equal(s.flag13c,0);assert.equal(s.flag137,0);
  data.setFloat64(0x3c78,NATIVE_TORTOISE_ANGLES[direction==='left'?'right':'left'],true);api.changeDirection(actor);assert.equal(writes,2,'direct direction callback also reconciles the current image');
  assert.equal(heap.stackDiagnostics().frames,0);world.freeNativePetConstruction(actor);
 }
});
