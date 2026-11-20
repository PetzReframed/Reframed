import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeAdoptionAreaInitialization} from '../../web/petz/native-adoption-area-initialization.js';
import {createNativeBreedLoadInfo,nativeLoadInfoRows} from '../../web/petz/native-breed-load-info.js';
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
import {createNativeAreaStorage} from '../../web/petz/native-area-construction.js';
import {nativeStarterToyKind} from '../../web/petz/native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from '../../web/petz/native-adoption-ball-construction.js';
import {nativeStackStorage} from '../../web/petz/native-stack-storage.js';

for(const mode of [0,1,2])test(`original Adoption Area mode${mode} completes native OnceOnly and admits its original starter toys`,context=>runAlley(context,true,true,async({world,heap,provider,libraries,shell,adoption,names})=>{
 const root=fileURLToPath(new URL('../..',import.meta.url));
 const packet=spawnSync(`${root}/.venv/Scripts/python.exe`,['-c','import json;from server.petz.import_assets import load_project_assets;from server.petz.native_toy_resources import native_toy_resource_packet;print(json.dumps(native_toy_resource_packet(load_project_assets())))'],{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024});assert.equal(packet.status,0,packet.stderr);
 const toys=await createNativeToyResourcesFromPayload({payload:JSON.parse(packet.stdout),moduleRegistry:provider.moduleRegistry});
 world.global66a348=null;world.global66a34c=0;world.global66a350=0;
 const factory=createNativeStarterToyFactory(world,heap),platform=createNativeStarterToyModulePlatform({provider:toys,factory,resourceRoot:Buffer.from(shell.field38.subarray(0,shell.field38.indexOf(0))).toString('latin1')+'\\Resource'});
 Object.assign(world,platform.hostServices,factory.hostServices);
 const automatic=[];const scratch=(_actor,size)=>{const raw=heap.registerStackStorage(new Uint8Array(size).fill(0xa5));automatic.push(raw);return raw;};
 world.getNativeStarterToyAssetsScratch=scratch;world.getNativeEdibleInitializationScratch=scratch;
 // EXE loader-zero g_CClo; Salon.env alone publishes the Clothes Closet sprite.
 world.global66ab98=null;
 const registry=createNativeDownloadRegistry(world,heap);
 for(const module of toys.modules.slice(0,4)){
  const path=`\\Resource\\${module.container.replaceAll('/','\\')}`;registry.getToyLoadInfo(module,path,libraries.clone(createBorrowedNativeResourceLibrary([module])));
 }
 world.getNativeAreaSurfaceMapScratch=n=>scratch(null,n);world.getNativeAdoptionAreaScratch=scratch;world.getNativeHostToyInitializationScratch=scratch;
 world.getNativeAdoptionInitializationScratch=scratch;world.getNativeDoorInitializationScratch=scratch;
 world.getNativeDownloadAreaLoadingScratch=scratch;world.getNativeDownloadAreaInitializationScratch=scratch;world.getNativeAreaInitializationScratch=scratch;
 const rectBytes=heap.registerStaticStorage(new Uint8Array(20));world.global66a0c8=createNativeHeapRecordViews(heap,rectBytes).record(0,20);
 const metrics=spawnSync(`${root}/.venv/Scripts/python.exe`,['-c','import ctypes,json;print(json.dumps({i:ctypes.windll.user32.GetSystemMetrics(i) for i in [32,33,15,4]}))'],{encoding:'utf8'});assert.equal(metrics.status,0,metrics.stderr);const platformMetrics=JSON.parse(metrics.stdout);world.getNativeAreaSystemMetric=index=>platformMetrics[index];
 const savedRectangles=new Map();world.loadNativeAreaSavedRectangle=(_registry,name,out)=>{const row=savedRectangles.get(name);if(!row)return false;for(const field of ['field0','field4','field8','fieldc','flag10','flag11'])out[field]=row[field];return true;};
 const vector={field0:null,field4:0,field8:0},parser=createNativeBreedLoadInfo(world,heap),path='\\Resource\\Area\\Adoption Center.env';
 parser.getLoadInfo(vector,4,path,libraries.clone(adoption.library));assert.equal(vector.field4,1);
 // runAlley pins this shared generator state after original pet and Adpt startup.
 let rngState=2491596360;const draws=[],lnzDraws=[],seeds=[];
 const next=world.nextRandom,nextLnz=world.nextNativeLnzSectionRandom,seedLnz=world.seedNativeLnzSectionRandom;
 const sampleFrom=(next,output,args)=>{const sample=next.apply(world,args);rngState=(Math.imul(rngState,214013)+2531011)>>>0;assert.equal(sample,(rngState>>>16)&32767);output.push(sample);return sample;};
 world.nextRandom=(...args)=>sampleFrom(next,draws,args);
 world.nextNativeLnzSectionRandom=(...args)=>sampleFrom(nextLnz,lnzDraws,args);
 world.seedNativeLnzSectionRandom=seed=>{rngState=seed>>>0;seeds.push(seed);return seedLnz.call(world,seed);};
 const member=createNativeAdoptionAreaInitialization(world).getSprite(adoption.modules[0],nativeLoadInfoRows(vector.field0)[0],libraries.clone(adoption.library));
 world.nextRandom=next;world.nextNativeLnzSectionRandom=nextLnz;world.seedNativeLnzSectionRandom=seedLnz;
 // Integration checkpoints for the recovered constructor/property consumers,
 // with every emitted value checked against the independent MSVCRT recurrence.
 const expectedRng=[
  {general:170,lnz:27,seeds:[14338,14337,10],rngState:2761073084},
  {general:171,lnz:27,seeds:[14338,14337,10],rngState:3935873423},
  {general:340,lnz:54,seeds:[14338,14337,10,9363,9362,10],rngState:3935873423},
 ][mode];
 assert.deepEqual({general:draws.length,lnz:lnzDraws.length,seeds,rngState},expectedRng);
 assert.ok(member);
 const area=createNativeAreaStorage(heap,heap.owner(member),'adoption');
 assert.equal(area.fieldae8,member);assert.equal(area.field0.module,adoption.modules[0]);
 assert.equal(shell.field278,mode);
 assert.equal(area.flagc6c,Number(((draws.at(-1)>>2)%100)<25));assert.equal(area.fieldc70,(shell.field368+2400)|0);
 const children=Array.from(heap.pointerWords(area.field110)).slice(0,area.field114).filter(Boolean);
 const selected=mode===0?['milk','yarn']:mode===1?['bone','star']:['milk','yarn','bone','star'];
 const actual=children.filter(child=>nativeStarterToyKind(child.execution.field0)||nativeAdoptionBallKind(child.execution.field0));
 assert.deepEqual(actual.map(child=>nativeStarterToyKind(child.execution.field0)||nativeAdoptionBallKind(child.execution.field0)),selected);
 assert.equal(children.length,selected.length+1);assert.ok(children.includes(world.global66aacc));
 assert.equal(world.global66aacc.execution.field3b64,area);
 for(const toy of actual){
  const s=toy.execution,kind=nativeStarterToyKind(s.field0)||nativeAdoptionBallKind(s.field0),index=['milk','yarn','bone','star'].indexOf(kind);
  assert.equal(s.field0.module,toys.modules[index]);assert.equal(s.field3b64,area);assert.equal(s.field3b58.fieldc,area);
  assert.equal(s.field3b58.field4.field8,s.field3b58);assert.equal(s.field3b58.field8.field4,s.field3b58);
  assert.equal(s.field3c60.field110,1);
  if(kind==='milk'||kind==='bone'){assert.ok(s.field3080);assert.ok(s.field3c9c);assert.ok(s.field339c>0);}
  else{
   assert.equal(s.field3c24.field110,1);
   const queue=nativeStackStorage(s.field3c24.field114);assert.ok(queue.field90>0);assert.equal(queue.field98,0);
   if(kind==='yarn')for(let i=0;i<20;i++)assert.equal(s[`field${(0x3c74+i*4).toString(16)}`],0);
  }
 }
 assert.equal(platform.diagnostics().outstandingModules,selected.length);
 assert.equal(toys.diagnostics().outstandingLoads,0);assert.equal(names.diagnostics().outstandingLoads,0);assert.equal(adoption.diagnostics().outstandingLoads,0);
 automatic.reverse().forEach(raw=>heap.releaseStackStorage(raw));
},mode));
