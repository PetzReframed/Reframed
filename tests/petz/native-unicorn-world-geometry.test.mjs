import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {runAlley} from './native-lnz-heap.test.mjs';
import {createNativeToyResourcesFromPayload} from '../../web/petz/native-toy-resources.js';
import {createNativeStarterToyModulePlatform} from '../../web/petz/native-starter-toy-module-platform.js';
import {createNativeStarterToyFactory} from '../../web/petz/native-starter-toy-factory.js';
import {createNativeDownloadRegistry} from '../../web/petz/native-download-registry.js';
import {createBorrowedNativeResourceLibrary} from '../../web/petz/native-resource-library.js';
import {createNativeHostToyInitialization} from '../../web/petz/native-host-toy-initialization.js';
import {createNativeAreaConstruction} from '../../web/petz/native-area-construction.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {createNativeToySpawn} from '../../web/petz/native-toy-spawn.js';
import {createNativeModuleUnloading} from '../../web/petz/native-module-unloading.js';
import {createNativeFilmstripPlayback} from '../../web/petz/native-filmstrip-playback.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';
import {nativeStackStorage} from '../../web/petz/native-stack-storage.js';
import {createNativeToySceneMembership} from '../../web/petz/native-toy-scene-membership.js';

test('Unicorn natural Crib removal retains Away and publishes visible world geometry without RNG',context=>runAlley(context,true,true,async({world,heap,provider,libraries,shell})=>{
 const root=fileURLToPath(new URL('../../',import.meta.url));
 const packet=spawnSync(`${root}/.venv/Scripts/python.exe`,['-c','import json;from server.petz.import_assets import load_project_assets;from server.petz.native_toy_resources import native_toy_resource_packet;print(json.dumps(native_toy_resource_packet(load_project_assets())))'],{cwd:root,encoding:'utf8',maxBuffer:32*1024*1024});assert.equal(packet.status,0,packet.stderr);
 const toys=await createNativeToyResourcesFromPayload({payload:JSON.parse(packet.stdout),moduleRegistry:provider.moduleRegistry});
 world.global66a348=null;world.global66a34c=0;world.global66a350=0;
 const factory=createNativeStarterToyFactory(world,heap),platform=createNativeStarterToyModulePlatform({provider:toys,factory,resourceRoot:Buffer.from(shell.field38.subarray(0,shell.field38.indexOf(0))).toString('latin1')+'\\Resource'});
 Object.assign(world,platform.hostServices,factory.hostServices);
 const automatic=[];const scratch=(_actor,size)=>{const raw=heap.registerStackStorage(new Uint8Array(size).fill(0xa5));automatic.push(raw);return raw;};
 world.getNativeStarterToyAssetsScratch=scratch;world.getNativeEdibleInitializationScratch=scratch;
 world.getNativeHostToyInitializationScratch=(_host,size)=>new Uint8Array(size).fill(0xa5);
 const module=toys.modules.find(m=>m.container==='Toyz/Unicorn.toy'),path='\\Resource\\Toyz\\Unicorn.toy';
 createNativeDownloadRegistry(world,heap).getToyLoadInfo(module,path,libraries.clone(createBorrowedNativeResourceLibrary([module])));
 const originalRandom=world.nextRandom;let draws=0;world.nextRandom=function(...args){draws++;return Reflect.apply(originalRandom,this,args);};
 const areas=createNativeAreaConstruction(world),target=areas.construct(world.allocateNativePetConstruction(0xaf4),1);areas.initialize(target);
 let toy;
 try{toy=createNativeHostToyInitialization(world).initialize(target,Buffer.from('Unicorn\0','latin1'),0,{field0:320,field4:400});}
 finally{for(const raw of automatic.reverse())heap.releaseStackStorage(raw);}
 assert.ok(toy);const s=toy.execution;try{
 assert.equal(s.field3b64,target,'actual Host admission owns toy');
 const away=s.field3c60,aq=nativeStackStorage(away.field114),mq=nativeStackStorage(s.field3c24.field114),awayState=[aq.field90,aq.field98,away.field112];
 assert.equal(aq.field90-aq.field98,5,'natural Crib Removed queued all five Away frames');
 const beforeRefresh=draws;createNativeToySceneMembership(world).refresh(toy);
 const rect=[s.field140,s.field144,s.field148,s.field14c],grabRecord=createNativeToyUpdateVirtuals(world)(toy,s.field0,0x228),grab=[grabRecord.field0,grabRecord.field4,grabRecord.field8,grabRecord.fieldc];
 context.diagnostic(JSON.stringify({rect,grab,away:awayState,main:[mq.field90,mq.field98,s.field3c24.field112],draws,beforeRefresh}));
 assert.equal(draws,8,'original InitToy draws retained; no added animation random choice');
 assert.equal(draws,beforeRefresh,'refresh consumes no random draws');
 assert.deepEqual([aq.field90,aq.field98,away.field112],awayState,'world refresh preserves Away film');
 assert.ok(rect[2]>rect[0]&&rect[3]>rect[1],'naturally initialized Unicorn must publish nonempty world geometry');
 assert.ok(grab[2]>grab[0]&&grab[3]>grab[1],'naturally initialized Unicorn must publish nonempty grab geometry'); const playback=createNativeFilmstripPlayback(world),frames=createNativeFilmstripFrames(world),main=s.field3c24;
 playback.reset(main,0);playback.selectNamed(main,'unicornRestBstill');
 const beforeRemoval=draws,awayBefore=aq.field90-aq.field98;
 createNativeToySceneMembership(world).removedBall(toy,target,'unicornGrabstill','unicornRestBstill');
 assert.equal(mq.field90-mq.field98,1);
 assert.equal(mq.words[mq.field98],frames.find(main,'unicornReststill'),'unheld removal deliberately chooses A, ignoring supplied B argument');
 assert.equal(aq.field90-aq.field98,awayBefore+5,'original Away selection still appends its five frames');
 assert.equal(draws,beforeRemoval,'correction does not draw a random pose');
 }finally{
  const queue={field0:world.allocateNativePetConstruction(0),field4:0,field8:0};world.getNativeResourceLibraryModuleQueue=()=>queue;
  createNativeToySpawn(world,heap).toyVirtual(toy,s.field0,0,1);createNativeModuleUnloading(world).flush();
  assert.equal(platform.diagnostics().outstandingModules,0,'Unicorn module retired');
  world.nextRandom=originalRandom;
 }
}));
