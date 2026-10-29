import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {runAdoptionAreaEntry} from './native-adoption-area-entry.test.mjs';
import {createNativeFamilyRoomToyResourcesFromPayload} from '../web/native-family-room-toy-resources.js';
import {createNativeFamilyRoomToyFactory} from '../web/native-family-room-toy-factory.js';
import {createNativeFamilyRoomToyModulePlatform} from '../web/native-starter-toy-module-platform.js';
import {createNativeDownloadRegistry} from '../web/native-download-registry.js';
import {createBorrowedNativeResourceLibrary} from '../web/native-resource-library.js';
import {createNativeAdoptionAreaUpdate} from '../web/native-adoption-area-update.js';
import {nativeFamilyRoomToyKind} from '../web/native-family-room-toy-construction.js';
import {createNativeFilmstripPlayback} from '../web/native-filmstrip-playback.js';
import {createNativeSceneMembership} from '../web/native-scene-membership.js';
import {createNativeActorDeletion} from '../web/native-actor-deletion.js';
import {createNativeWorldUpdate} from '../web/native-world-update.js';
import {createNativeFamilyRoomToyPhases} from '../web/native-family-room-toy-phases.js';
import {createNativeDownloadLoading} from '../web/native-download-loading.js';
import {nativeStackStorage} from '../web/native-stack-storage.js';

test('original Adoption timed butterfly admits real selector1 resource after controlled timer gate',context=>runAdoptionAreaEntry(context,false,0,async({world,heap,provider,libraries,shell,area})=>{
 const root=fileURLToPath(new URL('..',import.meta.url)),packet=spawnSync(`${root}/.venv/Scripts/python.exe`,['-c','import json;from petz.import_assets import load_project_assets;from petz.native_family_room_toy_resources import native_family_room_toy_resource_packet;print(json.dumps(native_family_room_toy_resource_packet(load_project_assets())))'],{cwd:root,encoding:'utf8',maxBuffer:32*1024*1024});assert.equal(packet.status,0,packet.stderr);
 const toys=await createNativeFamilyRoomToyResourcesFromPayload({payload:JSON.parse(packet.stdout),moduleRegistry:provider.moduleRegistry}),factory=createNativeFamilyRoomToyFactory(world,heap),resourceRoot=Buffer.from(shell.field38.subarray(0,shell.field38.indexOf(0))).toString('latin1')+'\\Resource',platform=createNativeFamilyRoomToyModulePlatform({provider:toys,factory,resourceRoot});
 for(const name of['loadLibraryA','loadLibraryExA']){const prior=world[name];world[name]=(path,...args)=>platform.handlesPath(path)?platform.hostServices[name](path,...args):prior.call(world,path,...args);}
 for(const name of['freeLibrary','getProcAddress','invokeNativeDownloadExport']){const prior=world[name];world[name]=(module,...args)=>platform.owns(module)?platform.hostServices[name](module,...args):prior.call(world,module,...args);}
 world.castNativeHostToyDownload=factory.castDownload;
 const registry=createNativeDownloadRegistry(world,heap),module=toys.modules.find(m=>m.container==='Toyz/Flowers.toy');factory.invokeExport(module,factory.getProcAddress(module,'GetLoadInfo'),registry.toyVector,2,'\\Resource\\Toyz\\Flowers.toy',libraries.clone(createBorrowedNativeResourceLibrary([module])));
 for(const match of readFileSync(new URL('../web/browser-native-application.js',import.meta.url),'utf8').matchAll(/for\(const name of \[([^\]]*)\]\)world\['getNative'\+name\+'StackBytes'\]/g))for(const name of match[1].matchAll(/'([^']+)'/g))world['getNative'+name[1]+'StackBytes']??=(...args)=>new Uint8Array(args.at(-1)).fill(0xa5);
 // The original room has entered normally. Only this timed component's clock
 // and five caller RNG draws are controlled; factory/film/property RNG is real.
 const random=world.nextRandom,oldTick=shell.field368;world.runNativeAdoptionBaseAreaUpdate=()=>{};shell.field368=20;area.fieldc70=0;area.flagc6c=0;
 let callerDraw=0;const controlled=[400,0,4,0,84];world.nextRandom=()=>{callerDraw++;assert.ok(controlled.length);return controlled.shift();};
 world.loadNativeAdoptionFlowerToy=(...args)=>{world.nextRandom=random;return createNativeDownloadLoading(world,heap).load(...args);};
 const before=area.field114,baseline=heap.stackDiagnostics();createNativeAdoptionAreaUpdate(world).run(area);world.nextRandom=random;shell.field368=oldTick;delete world.runNativeAdoptionBaseAreaUpdate;delete world.loadNativeAdoptionFlowerToy;
 const children=Array.from(heap.pointerWords(area.field110)).slice(0,area.field114),butterflies=children.filter(a=>nativeFamilyRoomToyKind(a?.execution?.field0)==='bfly');assert.equal(butterflies.length,1);assert.equal(area.field114,before+1);
 const butterfly=butterflies[0],s=butterfly.execution;assert.equal(s.field3b58.fieldc,area);assert.equal(s.field3acc,3);assert.equal(s.field3c84.fieldc,null);assert.ok(s.field3c24);assert.ok(nativeStackStorage(s.field3c24.field114).field90>0);assert.equal(s.field3b6c,20000);assert.equal(area.fieldc70,2420);assert.equal(toys.diagnostics().outstandingLoads,0);assert.deepEqual(heap.stackDiagnostics(),baseline);
 world.getCursorSprite??=()=>world.global66a338;
 const rect={field0:0,field4:0,field8:0,fieldc:0};assert.equal(createNativeFilmstripPlayback(world).step(s.field3c24,rect),true);assert.ok(rect.field8>rect.field0&&rect.fieldc>rect.field4);const lifetime=s.field3c7c;for(let i=0;i<20;i++){shell.field368++;createNativeFamilyRoomToyPhases(world,createNativeWorldUpdate(shell,world).updateScenePhase).invokeHost(butterfly,s.field3430.field0,8);}assert.equal(s.field3c7c,lifetime-20);assert.deepEqual(heap.stackDiagnostics(),baseline);const film=s.field3c24;createNativeSceneMembership(world).remove(area,butterfly);createNativeActorDeletion(world).invoke(butterfly,s.field0,0,1);assert.throws(()=>heap.bytes(butterfly),/allocation that has not been freed/);assert.throws(()=>heap.bytes(film),/allocation that has not been freed/);assert.equal(area.field114,before+1);assert.equal(heap.readPointer(area.field110,before*4),null);assert.ok(!Array.from(heap.pointerWords(area.field110)).slice(0,area.field114).includes(butterfly));assert.deepEqual(heap.stackDiagnostics(),baseline);context.diagnostic(JSON.stringify({kind:'bfly',controlledCallerDraws:callerDraw,hostUpdates:20,actorAndFilmFreed:true,frames:heap.stackDiagnostics().frames}));
}));
