import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {spawnSync} from 'node:child_process';
register('./fixtures/legacy-skateboard-candidate/loader.mjs',import.meta.url);
const {createNativeRuntimeMemory}=await import('../web/native-runtime-memory.js');
const {createNativeFamilyRoomToyFactory}=await import('../web/native-family-room-toy-factory.js');
const {createNativeFamilyRoomToyConstruction,nativeFamilyRoomToyKind,nativeFamilyRoomToyHostKind}=await import('../web/native-family-room-toy-construction.js');
const {createNativeFamilyRoomToyInitialization}=await import('../web/native-family-room-toy-initialization.js');
const {createNativeActorDeletion}=await import('../web/native-actor-deletion.js');
const {createNativeToyUpdateVirtuals}=await import('../web/native-toy-update-virtuals.js');
const {castNativeStartupArea}=await import('../web/native-pet-startup-world-references.js');
const {nativeLoadInfoStorage}=await import('../web/native-breed-load-info.js');
const {createNativeFilmstripLoading}=await import('../web/native-filmstrip-loading.js');
const {createNativeFilmstripPlayback}=await import('../web/native-filmstrip-playback.js');
const {createNativeFilmstripFrames}=await import('../web/native-filmstrip-frames.js');
const {initializeNativeFilmstripCacheLifetime}=await import('../web/native-filmstrip-cache-destruction.js');
const {isNativeKitchenFilmTable}=await import('../web/native-kitchen-prop-tables.js');
const {nativeLegacySkateboardFilmTables}=await import('../web/native-legacy-skateboard.js');
const {NATIVE_LEGACY_SKATEBOARD:D}=await import('../web/native-legacy-skateboard-tables.js');
const {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY:inventory}=await import('../web/native-family-room-toy-resource-inventory.js');
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),frames=[],world={...heap.hostServices,global66a094:null,global66a810:{field4c:null,field50:0},getShlGlobals:()=>({flag2d:1}),nextRandom:()=>4};world.getNativeSkateboardStackBytes=(_a,n)=>{const raw=new Uint8Array(n).fill(0xa5);frames.push(raw);return raw;};const factory=createNativeFamilyRoomToyFactory(world,heap),info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));heap.bytes(info).fill(0);return{heap,world,factory,info,frames};}
test('Skateboard actual factory uses compatible owner, moved head, exact auxiliary and native cleanup',()=>{const f=fixture(),module=inventory.find(x=>x.container===D.container);assert.ok(module);f.info.field0=D.compatibleId;const actor=f.factory.getSprite(module,f.info,null),s=actor.execution,t=s.field0;assert.equal(f.heap.bytes(actor).length,0x3c9c);assert.equal(nativeFamilyRoomToyKind(t),'skateboard');assert.equal(nativeFamilyRoomToyHostKind(s.field3430.field0),'skateboard');assert.equal(t.rva,0x4508);assert.equal(s.field3c90.field0.rva,0x44b4);assert.equal(s.field130.field4+0x130,0x3c90);assert.equal(s.field3434.field4+0x3434,0x3c90);assert.equal(f.frames[0].length,8);assert.equal(new DataView(f.frames[0].buffer).getUint32(0,true),1);assert.equal(new DataView(f.frames[0].buffer).getUint32(4,true),f.heap.token(actor));assert.deepEqual([s.field3c88,s.flag3c8c,s.flag3c8d,s.flag365d],[-1,1,0,1]);assert.equal(f.factory.castDownload(actor),actor);assert.equal(castNativeStartupArea(s.field3430,f.world),null);
 for(const[slot,key]of[[0x174,'flag3669'],[0x218,'flag3667'],[0x164,'flag3665']]){s[key]=0;createNativeToyUpdateVirtuals(f.world)(actor,t,slot,1);assert.equal(s[key],1);}assert.equal(createNativeToyUpdateVirtuals(f.world)(actor,t,0x170),1);assert.throws(()=>createNativeToyUpdateVirtuals(f.world)(actor,{...t},0x198,null),/Unknown|unknown/);
 for(let selector=1;selector<=4;selector++){f.info.field308=selector;const aux=f.factory.getSprite(module,f.info,null);assert.equal(f.heap.bytes(aux).length,8);assert.equal(aux.field0.rva,D.auxiliary);assert.equal(f.factory.castDownload(aux),null);f.world.freeNativePetConstruction(aux);}f.info.field308=5;assert.equal(f.factory.getSprite(module,f.info,null),null);
 createNativeActorDeletion(f.world).invoke(actor,t,0,1);f.world.freeNativePetConstruction(f.info);assert.deepEqual(f.frames.map(x=>x.length),[8,4]);assert.equal(f.heap.diagnostics().heapAllocations,0);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('Skateboard construction unwinds the moved head after native base failure',()=>{const f=fixture(),module=inventory.find(x=>x.container===D.container),raw=f.world.allocateNativePetConstruction(D.size);let actor;f.world.constructNativeScriptSprite=a=>{actor=a;assert.equal(new DataView(f.frames[0].buffer).getUint32(0,true),1);throw Object.assign(Error('native base'),{nativeCode:9});};assert.throws(()=>createNativeFamilyRoomToyConstruction(f.world).construct(raw,module),/native base/);assert.equal(actor.execution.field3c90.field4,actor.execution.field3c90);assert.equal(f.heap.stackDiagnostics().frames,0);f.world.freeNativePetConstruction(raw);f.world.freeNativePetConstruction(f.info);assert.equal(f.heap.diagnostics().heapAllocations,0);});
test('Skateboard initialization routes its own resources and registering properties slots',async()=>{const {initializeNativeBehaviorRegistryStorage,getNativeGoalRegistry,getNativeActionRegistry,releaseNativeBehaviorRegistries}=await import('../web/native-behavior-registry.js');const f=fixture(),module=inventory.find(x=>x.container===D.container),actor=f.factory.getSprite(module,f.info,null),t=actor.execution.field0;f.world.global663324=[module];f.world.loadNativeLegacySkateboardString=()=>{throw Object.assign(Error('resources reached'),{nativeCode:3});};assert.throws(()=>createNativeFamilyRoomToyInitialization(f.world).invoke(actor,t,0x2e0),/resources reached/);assert.equal(f.heap.stackDiagnostics().frames,0);
 initializeNativeBehaviorRegistryStorage(f.world);f.world.getNativeLegacySkateboardBehaviorStackBytes=n=>new Uint8Array(n);createNativeFamilyRoomToyInitialization(f.world).invoke(actor,t,0x2e4,1,null);assert.equal(createNativeToyUpdateVirtuals(f.world)(actor,t,0x18c,2),78);assert.equal(getNativeActionRegistry(f.world).field0[actor.execution.field3c6c].field10,0x7001);assert.equal(getNativeGoalRegistry(f.world).field0.at(-1).field28,0x7001);releaseNativeBehaviorRegistries(f.world);createNativeActorDeletion(f.world).invoke(actor,t,0,1);f.world.freeNativePetConstruction(f.info);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('original Skateboard and Away films load with module tables and play every direction group',()=>{const result=spawnSync('.venv/Scripts/python.exe',['-c',String.raw`
import base64,json
from pathlib import Path
from petz.assets import PeFile
from tools.assets.source import game_file
from petz.legacy_filmstrip import legacy_filmstrip_sprite
p=PeFile(game_file('Resource/Toyz/Skateboard.toy'));out={}
for r in p.resources:
 if r.kind=='FLH':out['SPR:'+r.name]=base64.b64encode(legacy_filmstrip_sprite(p.get('FLH',r.name),p.get('FLM',r.name))).decode()
print(json.dumps(out))
`],{encoding:'utf8',maxBuffer:8*1024*1024});assert.equal(result.status,0,result.stderr);const resources=Object.fromEntries(Object.entries(JSON.parse(result.stdout)).map(([k,v])=>[k,new Uint8Array(Buffer.from(v,'base64'))]));
 const h=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),module=inventory.find(r=>r.container===D.container),exits=[],world={...h.hostServices,getShlGlobals:()=>({flag2d:1,flag18:0,field38:'',field518:module,field528:[],field52c:0,field51c:[],field520:0}),registerNativeExitHandler:fn=>exits.push(fn),getNativeFilmstripStackBytes:n=>new Uint8Array(n),getNativeFilmstripCacheDestructionStackBytes:n=>new Uint8Array(n),getRawMemoryErrorState:()=>({code:0,parameter:'',previousCode:0}),updateInitGasGuage(){},findResource(owner,name,type){const bytes=resources[String(type).toUpperCase()+':'+String(name).toUpperCase()];assert.ok(bytes,`${type}:${name}`);return{bytes};},sizeofResource:(_m,r)=>r.bytes.length,loadResource:(_m,r)=>r,lockResource:r=>r.bytes,freeResource(){}};initializeNativeFilmstripCacheLifetime(world,h);
 const loading=createNativeFilmstripLoading(world),playback=createNativeFilmstripPlayback(world),frames=createNativeFilmstripFrames(world),tables=nativeLegacySkateboardFilmTables(module);assert.equal(isNativeKitchenFilmTable(tables.root),true);
 const load=path=>{const raw=world.allocateNativePetConstruction(0x150);h.bytes(raw).fill(0);const film=loading.construct(raw,null);film.field0=tables.root;film.field8=tables.member;assert.equal(loading.load(film,path),true);return film;};
 const main=load('\\Art\\Sprites\\Toyz\\Skateboard_X1\\Skateboard_X1.spr'),away=load('\\Art\\Sprites\\Toyz\\Skateboard_X1\\Skateboard_X1_Away.spr');assert.equal(frames.count(away,frames.find(away,'AwayA')),5);
 const groups={DroppedLeft:12,GrabbedLeft:1,RestingLeft:1,MoveL:11,DroppedRight:12,GrabbedRight:1,RestingRight:1,MoveR:11};let total=0;
 for(const[name,n]of Object.entries(groups)){assert.equal(frames.count(main,frames.find(main,name)),n,name);playback.reset(main,0);playback.selectNamed(main,name);let steps=0;while(playback.step(main,{field0:0,field4:0,field8:1024,fieldc:768})){const r=frames.rectangle(main,{},main.field112);assert.ok(r.field8>r.field0&&r.fieldc>r.field4);assert.ok(++steps<100);}total+=steps;}
 assert.ok(total>=40);console.log(JSON.stringify({groups,playbackSteps:total}));});
