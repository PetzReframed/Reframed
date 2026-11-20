import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {spawnSync} from 'node:child_process';
register('./fixtures/legacy-easter-candidates/loader.mjs',import.meta.url);
const {createNativeRuntimeMemory}=await import('../../web/shared/native-runtime-memory.js');
const {createNativeFamilyRoomToyFactory}=await import('../../web/petz/native-family-room-toy-factory.js');
const {createNativeActorDeletion}=await import('../../web/petz/native-actor-deletion.js');
const {nativeLoadInfoStorage}=await import('../../web/petz/native-breed-load-info.js');
const {createNativeLegacyEasterEgg}=await import('../../web/petz/native-legacy-easter-egg.js');
const {createNativeFilmstripPlayback}=await import('../../web/petz/native-filmstrip-playback.js');
const {createNativeFilmstripFrames}=await import('../../web/petz/native-filmstrip-frames.js');
const {initializeNativeFilmstripCacheLifetime}=await import('../../web/petz/native-filmstrip-cache-destruction.js');
const {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY:inventory}=await import('../../web/petz/native-family-room-toy-resource-inventory.js');

test('all ten original Egg films load through the actual resource constructor, play Trans/Smash and retire native owners',()=>{
 const prepared=spawnSync('.venv/Scripts/python.exe',['-c',String.raw`
import base64,json
from pathlib import Path
from server.petz.assets import PeFile
from tools.petz.assets.source import game_file
from server.petz.legacy_filmstrip import legacy_filmstrip_sprite
p=PeFile(game_file('Resource/Toyz/Easter Egg.toy'));out={}
for r in p.resources:out[r.kind+':'+r.name]=base64.b64encode(p.data[r.offset:r.offset+r.size]).decode()
for r in p.resources:
 if r.kind=='FLH':out['SPR:'+r.name]=base64.b64encode(legacy_filmstrip_sprite(p.get('FLH',r.name),p.get('FLM',r.name))).decode()
print(json.dumps(out))
`],{encoding:'utf8',maxBuffer:8*1024*1024});assert.equal(prepared.status,0,prepared.stderr);const resources=Object.fromEntries(Object.entries(JSON.parse(prepared.stdout)).map(([k,v])=>[k,new Uint8Array(Buffer.from(v,'base64'))]));let framesPlayed=0;
 for(let variant=0;variant<10;variant++){
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),module=inventory.find(x=>x.container==='Toyz/Easter Egg.toy'),exits=[],paths=[],world={...heap.hostServices,global66a094:null,global66a810:{field4c:null,field50:0},global663324:[module],nextRandom:()=>variant*4,
   getShlGlobals:()=>({flag2d:1,flag18:0,field38:'',field518:module,field528:[],field52c:0,field51c:[],field520:0}),registerNativeExitHandler:fn=>exits.push(fn),getNativeEasterEggStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),getNativeFilmstripCacheDestructionStackBytes:n=>new Uint8Array(n),getNativeFilmstripStackBytes:n=>new Uint8Array(n),getRawMemoryErrorState:()=>({code:0,parameter:'',previousCode:0}),updateInitGasGuage(){},
   findResource(owner,name,type){assert.equal(owner,module);const bytes=resources[String(type).toUpperCase()+':'+String(name).toUpperCase()];assert.ok(bytes,`${type}:${name}`);return{bytes};},sizeofResource:(_m,r)=>r.bytes.length,loadResource:(_m,r)=>r,lockResource:r=>r.bytes,freeResource(){},
   // Audio and banner services are separate boundaries; their original text paths are checked.
   loadNativeStarterToySounds(_a,path){paths.push(new TextDecoder().decode(path.subarray(0,path.indexOf(0))));},loadNativeStarterToyBanner(_a,_m,_t,path){paths.push(new TextDecoder().decode(path.subarray(0,path.indexOf(0))));}
  };initializeNativeFilmstripCacheLifetime(world,heap);const info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));heap.bytes(info).fill(0);info.field0=10192;const actor=createNativeFamilyRoomToyFactory(world,heap).getSprite(module,info,null),api=createNativeLegacyEasterEgg(world);api.resources(actor);const film=actor.execution.field3c24;assert.equal(actor.execution.field3c68,variant);assert.equal(film.field112,0);assert.equal(paths.length,2);assert.ok(paths[0].endsWith('Sounds_Easter_Egg_X1.txt'));assert.ok(paths[1].endsWith('BEvent_Easter_Egg_X1.txt'));
  const playback=createNativeFilmstripPlayback(world),frames=createNativeFilmstripFrames(world);playback.reset(film,0);playback.selectNamed(film,'Trans');playback.selectNamed(film,'Smash');const rect={field0:0,field4:0,field8:1024,fieldc:768};let steps=0;while(playback.step(film,rect)){steps++;const r=frames.rectangle(film,{},film.field112);assert.ok(r.field8>r.field0&&r.fieldc>r.field4);assert.ok(steps<100);}assert.ok(steps>1);framesPlayed+=steps;
  createNativeActorDeletion(world).invoke(actor,actor.execution.field0,0,1);world.freeNativePetConstruction(info);assert.equal(exits.length,1);exits[0]();assert.equal(heap.diagnostics().heapAllocations,0);assert.equal(heap.stackDiagnostics().frames,0);
 }assert.ok(framesPlayed>=100);console.log(JSON.stringify({variants:10,breakFrames:framesPlayed,scope:'actual original artwork and factory/resource/destructor; sound/banner services isolated'}));
});
