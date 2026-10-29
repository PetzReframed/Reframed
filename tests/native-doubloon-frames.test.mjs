import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createNativeFilmstripLoading,initializeNativeFilmstripCache} from '../web/native-filmstrip-loading.js';
import {createNativeFilmstripPlayback} from '../web/native-filmstrip-playback.js';
import {createNativeFilmstripFrames} from '../web/native-filmstrip-frames.js';
import {createNativeFamilyRoomToyConstruction} from '../web/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../web/native-family-room-toy-resource-inventory.js';
import {createNativeToySceneMembership} from '../web/native-toy-scene-membership.js';

test('original Doubloon SPRs have nonzero frames but unheld default RestingA queues nothing and retains empty bounds',{skip:!process.env.PETZ_GAME_DIR},()=>{
 const result=spawnSync('.venv/Scripts/python.exe',['-c',"import os,json,base64;from pathlib import Path;from petz.assets import PeFile;root=Path(os.environ['PETZ_GAME_DIR'])/'Resource'/'Toyz';print(json.dumps([[name,base64.b64encode(PeFile(root/(name+'.toy')).get('SPR','SHEL_C'+str(i+1))).decode()] for i,name in enumerate(['DoubloonA','DoubloonB','DoubloonC'])]))"],{encoding:'utf8'});assert.equal(result.status,0,result.stderr);
 for(const[name,encoded]of JSON.parse(result.stdout)){
  const bytes=new Uint8Array(Buffer.from(encoded,'base64')),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),resource={},world={...heap.hostServices,getShlGlobals:()=>({flag18:0,field38:'',field518:resource,field528:[],field52c:0,field51c:[],field520:0}),getRawMemoryErrorState:()=>({}),updateInitGasGuage(){},getNativeFilmstripStackBytes:n=>new Uint8Array(n).fill(0xa5),findResource:()=>({bytes}),sizeofResource:(_m,r)=>r.bytes.length,loadResource:(_m,r)=>r,lockResource:r=>r.bytes,freeResource(){},nextRandom:()=>assert.fail('no native draw on missing group')};
  initializeNativeFilmstripCache(world,heap);const films=createNativeFilmstripLoading(world),film=films.construct(world.allocateNativePetConstruction(0x150),null);assert.equal(films.load(film,name+'.spr'),true);film.field112=0; //InitToyResources4eb900 writes current frame0, not a playback queue.
  const module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(m=>m.container==='Toyz/'+name+'.toy'),actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c74),module);actor.execution.field3c24=film;
  const frames=createNativeFilmstripFrames(world),playback=createNativeFilmstripPlayback(world);assert.equal(frames.find(film,'RestingA'),-1);assert.ok(frames.find(film,'GrabbedA')>=0);for(let i=0;i<film.field148.field88;i++){const sprite=film.field148.field84[i];for(let j=0;j<sprite.field1c;j++){const r=frames.rectangle(film,{},sprite.field14+j);assert.ok(r.field8>r.field0&&r.fieldc>r.field4);}}
  assert.equal(actor.execution.flag3666,1);createNativeToySceneMembership(world).removed(actor,null,null,null);
  assert.deepEqual([film.field114.field90,film.field114.field98,film.field112],[0,0,0]);const rect={field0:650,field4:400,field8:650,fieldc:400},before={...rect};assert.equal(playback.step(film,rect),false);assert.deepEqual(rect,before);
  // Existing named groups work. This direct component selection is not claimed
  // as natural pickup or a substitute fallback in gameplay.
  playback.selectNamed(film,'DroppedA');assert.equal(playback.step(film,rect),true);assert.ok(rect.field8>rect.field0&&rect.fieldc>rect.field4);assert.equal(heap.stackDiagnostics().frames,0);
 }
});
