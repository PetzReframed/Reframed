import test from 'node:test';import assert from 'node:assert/strict';import {register} from 'node:module';import {spawnSync} from 'node:child_process';
register('./fixtures/legacy-snow-globe-candidate/loader.mjs',import.meta.url);
const {createNativeRuntimeMemory}=await import('../../web/shared/native-runtime-memory.js');
const {createNativeFamilyRoomToyFactory}=await import('../../web/petz/native-family-room-toy-factory.js');
const {createNativeActorDeletion}=await import('../../web/petz/native-actor-deletion.js');
const {nativeLoadInfoStorage}=await import('../../web/petz/native-breed-load-info.js');
const {createNativeLegacySnowflake}=await import('../../web/petz/native-legacy-snowflake.js');
const {createNativeLegacySnowGlobe}=await import('../../web/petz/native-legacy-snow-globe.js');
const {createNativeFilmstripLoading}=await import('../../web/petz/native-filmstrip-loading.js');
const {createNativeFilmstripPlayback}=await import('../../web/petz/native-filmstrip-playback.js');
const {createNativeFilmstripFrames}=await import('../../web/petz/native-filmstrip-frames.js');
const {initializeNativeFilmstripCacheLifetime}=await import('../../web/petz/native-filmstrip-cache-destruction.js');
const {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY:inventory}=await import('../../web/petz/native-family-room-toy-resource-inventory.js');

test('original Globe/Away and all six particle films load/play with actual parent references and both retirement orders',()=>{
 const result=spawnSync('.venv/Scripts/python.exe',['-c',String.raw`
import base64,json
from pathlib import Path
from server.petz.assets import PeFile
from tools.petz.assets.source import game_file
from server.petz.legacy_filmstrip import legacy_filmstrip_sprite
p=PeFile(game_file('Resource/Toyz/Snow Globe.toy'));out={}
for r in p.resources:out[r.kind+':'+r.name]=base64.b64encode(p.data[r.offset:r.offset+r.size]).decode()
for r in p.resources:
 if r.kind=='FLH':out['SPR:'+r.name]=base64.b64encode(legacy_filmstrip_sprite(p.get('FLH',r.name),p.get('FLM',r.name))).decode()
print(json.dumps(out))
`],{encoding:'utf8',maxBuffer:8*1024*1024});assert.equal(result.status,0,result.stderr);const resources=Object.fromEntries(Object.entries(JSON.parse(result.stdout)).map(([k,v])=>[k,new Uint8Array(Buffer.from(v,'base64'))]));let totalSteps=0;
 for(let variant=1;variant<=6;variant++){
 const h=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),module=inventory.find(r=>r.container==='Toyz/Snow Globe.toy'),exits=[],world={...h.hostServices,global66a094:null,global66a810:{field4c:null,field50:0},global663324:[module],nextRandom:()=>4*(variant-1),rand2:lo=>lo,mapNativeLoadInfoId:x=>x,
 getShlGlobals:()=>({flag2d:1,flag18:0,field2ac:{field0:0,field8:1024},field38:'',field518:module,field528:[],field52c:0,field51c:[],field520:0}),registerNativeExitHandler:fn=>exits.push(fn),getNativeLegacySnowGlobeStackBytes:(_a,n)=>new Uint8Array(n),getNativeLegacySnowflakeStackBytes:(_a,n)=>new Uint8Array(n),getNativeFilmstripStackBytes:n=>new Uint8Array(n),getNativeFilmstripCacheDestructionStackBytes:n=>new Uint8Array(n),getRawMemoryErrorState:()=>({code:0,parameter:'',previousCode:0}),updateInitGasGuage(){},
 findResource(owner,name,type){assert.equal(owner,module);const bytes=resources[String(type).toUpperCase()+':'+String(name).toUpperCase()];assert.ok(bytes,`${type}:${name}`);return{bytes};},sizeofResource:(_m,r)=>r.bytes.length,loadResource:(_m,r)=>r,lockResource:r=>r.bytes,freeResource(){},
 // Component boundary: no world admission/ID registry or audio is simulated.
 registerNativeLegacySnowflake(){},moveNativeLegacySnowflakeHere(){}
 };world.resolveReferenceLinkHead=(a,o)=>a.execution['field'+o.toString(16)];initializeNativeFilmstripCacheLifetime(world,h);const info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));h.bytes(info).fill(0);info.field0=14003;
 const globe=createNativeFamilyRoomToyFactory(world,h).getSprite(module,info,null),s=globe.execution,loading=createNativeFilmstripLoading(world),playback=createNativeFilmstripPlayback(world),frames=createNativeFilmstripFrames(world);
 function load(path){const raw=world.allocateNativePetConstruction(0x150);h.bytes(raw).fill(0);const f=loading.construct(raw,null);loading.load(f,path);return f;}
 s.field3c24=load('\\Art\\NewDownloads\\Toyz\\Snow_Globe_X1\\Snow_Globe_X1.spr');s.field3c60=load('\\Art\\NewDownloads\\Toyz\\Snow_Globe_X1\\Snow_Globe_X1_Away.spr');
 assert.equal(frames.count(s.field3c60,frames.find(s.field3c60,'AwayA')),5);const groups=['RestingA','GrabbedA','DroppedA','HoldToShake','ShakeCycle','ShakeToHold'];assert.deepEqual(groups.map(n=>frames.count(s.field3c24,frames.find(s.field3c24,n))),[1,1,66,30,14,22]);
 const particleApi=createNativeLegacySnowflake(world,(a,t,slot,...args)=>{if(slot===0x1f4)return;if(slot===0x2b8)return 0;return createNativeLegacySnowflake(world).invoke(a,t,slot,...args);});const particle=particleApi.construct(world.allocateNativePetConstruction(0x3c94),module);particleApi.initialize(particle,1000,globe,module);assert.equal(s.field3ce0,1);assert.equal(particle.execution.field3c68.fieldc,globe);assert.equal(s.field3cf0.field4,particle.execution.field3c68);
 const film=particle.execution.field3c24;assert.equal(frames.count(film,frames.find(film,'Dropping')),60);assert.equal(frames.count(film,frames.find(film,'Melting')),[8,7,7,7,5,6][variant-1]);playback.reset(film,0);playback.selectNamed(film,'Dropping');playback.selectNamed(film,'Melting');let steps=0;while(playback.step(film,{field0:0,field4:0,field8:1024,fieldc:768})){const rect=frames.rectangle(film,{},film.field112);assert.ok(rect.field8>rect.field0&&rect.fieldc>rect.field4);assert.ok(++steps<100);}totalSteps+=steps;assert.ok(steps>=60);
 if(variant%2){createNativeActorDeletion(world).invoke(particle,particle.execution.field0,0,1);assert.equal(s.field3ce0,0);createNativeActorDeletion(world).invoke(globe,s.field0,0,1);}else{createNativeActorDeletion(world).invoke(globe,s.field0,0,1);assert.equal(particle.execution.field3c68.fieldc,null);createNativeActorDeletion(world).invoke(particle,particle.execution.field0,0,1);}
 world.freeNativePetConstruction(info);for(const fn of exits)fn();assert.equal(h.diagnostics().heapAllocations,0);assert.equal(h.stackDiagnostics().frames,0);
 }console.log(JSON.stringify({particleVariants:6,totalSteps,scope:'real artwork/film ownership and native parent-reference teardown; AlpoInit and scene admission isolated'}));
});
