import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeFilmstripLoading,initializeNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeFilmstripPlayback} from '../../web/petz/native-filmstrip-playback.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';
import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeToySceneMembership} from '../../web/petz/native-toy-scene-membership.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {gameFilesAvailable,python} from './game-files.mjs';

test('all three original doubloon strips lack RestingA; room entry queues their flat resting frame without random draws',{skip:!gameFilesAvailable},()=>{
 const result=spawnSync(python,['-c',"import json,base64;from tools.petz.assets.source import game_file;from server.petz.assets import PeFile;names=['DoubloonA','DoubloonB','DoubloonC'];paths=['Resource/Toyz/'+n+'.toy' for n in names];game_file().source.warm(paths);print(json.dumps([[name,base64.b64encode(PeFile(game_file(path)).get('SPR','SHEL_C'+str(i+1))).decode()] for i,(name,path) in enumerate(zip(names,paths))]))"],{encoding:'utf8'});assert.equal(result.status,0,result.stderr);
 for(const[name,encoded]of JSON.parse(result.stdout)){
  const bytes=new Uint8Array(Buffer.from(encoded,'base64')),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),resource={},world={...heap.hostServices,getShlGlobals:()=>({flag18:0,field38:'',field518:resource,field528:[],field52c:0,field51c:[],field520:0}),getRawMemoryErrorState:()=>({}),updateInitGasGuage(){},getNativeFilmstripStackBytes:n=>new Uint8Array(n).fill(0xa5),findResource:()=>({bytes}),sizeofResource:(_m,r)=>r.bytes.length,loadResource:(_m,r)=>r,lockResource:r=>r.bytes,freeResource(){},nextRandom:()=>assert.fail('no native draw on missing group')};
  initializeNativeFilmstripCache(world,heap);const films=createNativeFilmstripLoading(world),film=films.construct(world.allocateNativePetConstruction(0x150),null);assert.equal(films.load(film,name+'.spr'),true);film.field112=0; //InitToyResources4eb900 writes current frame0, not a playback queue.
  const module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(m=>m.container==='Toyz/'+name+'.toy'),actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c74),module);actor.execution.field3c24=film;
  const frames=createNativeFilmstripFrames(world),playback=createNativeFilmstripPlayback(world);assert.equal(frames.find(film,'RestingA'),-1);assert.ok(frames.find(film,'GrabbedA')>=0);for(let i=0;i<film.field148.field88;i++){const sprite=film.field148.field84[i];for(let j=0;j<sprite.field1c;j++){const r=frames.rectangle(film,{},sprite.field14+j);assert.ok(r.field8>r.field0&&r.fieldc>r.field4);}}
  // Preserve evidence of the original failure: the absent group alone gives no bounds.
  playback.selectNamed(film,'RestingA');const rect={field0:650,field4:400,field8:650,fieldc:400},before={...rect};assert.equal(playback.step(film,rect),false);assert.deepEqual(rect,before);
  assert.equal(actor.execution.flag3666,1);createNativeToySceneMembership(world).removed(actor,null,null,null);
  assert.equal(film.field114.field90-film.field114.field98,1,'one flat frame, with no falling animation');
  assert.equal(playback.step(film,rect),true);const dropped=frames.find(film,'DroppedA');assert.equal(film.field112,dropped+frames.count(film,dropped)-1,'last frame of DroppedA');
  assert.ok(rect.field8>rect.field0&&rect.fieldc>rect.field4);assert.ok(rect.field0<=650&&rect.field8>=650&&rect.field4<=400&&rect.fieldc>=400,'coin is placed at the entry point');
  const resting={...rect};assert.equal(playback.step(film,rect),false);assert.deepEqual(rect,resting,'the resting coin stays still');
  // Production +1f8 consumes the same fallback and publishes the actor bounds.
  createNativeToySceneMembership(world).removed(actor,null,null,null);
  const state=actor.execution;[state.field140,state.field144,state.field148,state.field14c]=[650,400,650,400];state.flag3690=1;state.flag3665=0;
  createNativeToyUpdateVirtuals(world)(actor,state.field0,0x1f8);
  assert.deepEqual([state.field140,state.field144,state.field148,state.field14c],[resting.field0,resting.field4,resting.field8,resting.fieldc]);
  assert.equal(state.flag3690,0);
  // An explicitly requested animation remains intact rather than becoming a resting stand-in.
  createNativeToySceneMembership(world).removed(actor,null,null,'DroppedB');assert.equal(film.field114.field90-film.field114.field98,frames.count(film,frames.find(film,'DroppedB')));
  // A replacement asset with an authored RestingA must retain that full
  // sequence. Rename only this in-memory fixture's equally sized group label.
  const grabbed=frames.find(film,'GrabbedA'),authored=film.field148.field84.find(g=>g.field14===grabbed);
  authored.field10.set(new TextEncoder().encode('RestingA\0'));
  createNativeToySceneMembership(world).removed(actor,null,null,null);
  assert.equal(film.field114.field90-film.field114.field98,authored.field1c,'authored RestingA is preserved');
  assert.equal(film.field114.words[film.field114.field98],grabbed);
  assert.equal(heap.stackDiagnostics().frames,0);
 }
});

// Port fix (petz/world/bugs/original/held-doubloon-drawn-lying-flat.md): a host's gift and a pet's catch end with the holder's SetUsed (4a88f0), which leaves a
// pending holder; the next RunClicks takes it for a drop and calls the coin's RunClicksDropped (100011e0). While a
// holder still holds the coin (+3320) it keeps "GrabbedA": its two draws and the event stay, the strip is not
// changed. Let go (no +3320), it plays its dropped group as in the original.
test('a doubloon a holder still holds keeps GrabbedA when its pending drop comes; let go, it plays its dropped group',{skip:!process.env.PETZ_GAME_DIR},()=>{
 const result=spawnSync('.venv/Scripts/python.exe',['-c',"import os,base64;from pathlib import Path;from server.petz.assets import PeFile;print(base64.b64encode(PeFile(Path(os.environ['PETZ_GAME_DIR'])/'Resource'/'Toyz'/'DoubloonA.toy').get('SPR','SHEL_C1')).decode())"],{encoding:'utf8'});assert.equal(result.status,0,result.stderr);
 const bytes=new Uint8Array(Buffer.from(result.stdout.trim(),'base64'));
 for(const held of [true,false]){
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),draws=[4*50,4*10],events=[],strip=[];
  const world={...heap.hostServices,getShlGlobals:()=>({flag18:0,field38:'',field518:{},field528:[],field52c:0,field51c:[],field520:0}),getRawMemoryErrorState:()=>({}),updateInitGasGuage(){},getNativeFilmstripStackBytes:n=>new Uint8Array(n).fill(0xa5),findResource:()=>({bytes}),sizeofResource:(_m,r)=>r.bytes.length,loadResource:(_m,r)=>r,lockResource:r=>r.bytes,freeResource(){},
   nextRandom:()=>{assert.ok(draws.length,'two draws at most');return draws.shift();},notifyNativeToyPickup:(...args)=>events.push(args),resetNativeToyPickupFilmstrip:(_f,value)=>strip.push(['reset',value]),selectNativeToyPickupFilmstrip:(_f,name)=>strip.push(['select',name])};
  initializeNativeFilmstripCache(world,heap);const films=createNativeFilmstripLoading(world),film=films.construct(world.allocateNativePetConstruction(0x150),null);assert.equal(films.load(film,'DoubloonA.spr'),true);film.field112=0;
  const module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(m=>m.container==='Toyz/DoubloonA.toy'),coin=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c74),module),s=coin.execution;s.field3c24=film;
  createNativeFilmstripPlayback(world).selectNamed(film,'GrabbedA');const queued=[film.field114.field90,film.field114.field98];
  const bytesOf=heap.bytes(coin);new DataView(bytesOf.buffer,bytesOf.byteOffset,bytesOf.byteLength).setFloat64(0x3bd0,40,true); //at speed 30 or more the base sends event 5 and plays no sound
  const holder=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');s.field3320=held?holder:null;
  createNativeToyUpdateVirtuals(world)(coin,s.field0,0x19c,0,0);
  assert.deepEqual(draws,[],'DroppedB was drawn (10% no, then 50% yes) in both cases');assert.equal(events.length,1);assert.equal(events[0][0],5);assert.equal(events[0][1],coin);
  if(held){assert.deepEqual(strip,[]);assert.deepEqual([film.field114.field90,film.field114.field98],queued,'still GrabbedA');}
  else assert.deepEqual(strip,[['reset',0],['select','DroppedB'],['select','RestingA']]);
 }
});
