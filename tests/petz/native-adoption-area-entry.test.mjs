import {createNativeAreaSavedState} from '../../web/petz/native-area-saved-state.js';
import {createNativeHartConstruction} from '../../web/petz/native-hart-construction.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
import {nativeOberonSceneReferences} from '../../web/petz/native-oberon-construction.js';
import {nativeWeatherParticleKind} from '../../web/petz/native-weather-particles.js';
import {nativeWeatherSpriteKind} from '../../web/petz/native-weather-sprite-construction.js';
import {nativeAdoptionBackgroundKind} from '../../web/petz/native-adoption-background-construction.js';
import {createBrowserWindowPlatform} from '../../web/petz/browser-window-platform.js';
import {createNativeWorldFramePublication} from '../../web/petz/native-world-frame-publication.js';
import {nativeWorldFrameOutputVector} from '../../web/petz/native-world-frame-output.js';
import {createBrowserSystemTime} from '../../web/shared/browser-system-time.js';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
import {createNativeWorldRendererSurfaces} from '../../web/petz/native-world-renderer-surfaces.js';
import {createNativeDisplaySurface} from '../../web/petz/native-display-surface.js';
import {constructNativeWorldRenderer} from '../../web/petz/native-world-renderer-construction.js';
import {createNativeLoadStringA} from '../../web/petz/native-load-string.js';
import {createNativeResourceDataModulePlatform} from '../../web/petz/native-resource-data-module-platform.js';
import {createNativeModuleUnloading} from '../../web/petz/native-module-unloading.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {createBrowserPalettePlatform,installBrowserPalettePlatform} from '../../web/shared/browser-palette-platform.js';
import {loadNativePaletteResources} from '../../web/petz/native-palette-resources.js';
import {createNativePaletteGlobals,createNativePaletteState,installNativePaletteServices} from '../../web/petz/native-palette-state.js';
import {createNativeAdoptionAreaLifecycle} from '../../web/petz/native-adoption-area-lifecycle.js';
import {createNativeAreaRegistration} from '../../web/petz/native-area-registration.js';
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

for(const transition of [false,true])for(const mode of [0])test(transition?'original Adoption Area transition retains actual saved pet ownership and initializes its scene':`original Adoption Area mode${mode} enters with original bitmaps, backgrounds and 320 weather particles`,context=>runAdoptionAreaEntry(context,transition,mode));

export function runAdoptionAreaEntry(context,transition=false,mode=0,afterEnter){return runAlley(context,true,true,async({world,heap,provider,libraries,shell,adoption,names,actor:petActor})=>{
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
 {
 const root=fileURLToPath(new URL('../..',import.meta.url)),result=spawnSync(`${root}/.venv/Scripts/python.exe`,['-c',"import ctypes,json;from server.petz.import_assets import load_project_assets;from server.petz.native_palette_resources import native_palette_sources;print(json.dumps({'packet':native_palette_sources(load_project_assets()),'colors':[ctypes.windll.user32.GetSysColor(i) for i in range(20)]}))"],{cwd:root,encoding:'utf8'});assert.equal(result.status,0,result.stderr);const data=JSON.parse(result.stdout),resources=await loadNativePaletteResources({fetchImpl:async()=>({ok:true,json:async()=>data.packet})}),surface=createBrowserSurfacePlatform(heap),window={};surface.bindWindow(window,{canvas:{width:640,height:480},createImageData:(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),putImageData:()=>{throw Error('thumbnail never presents');}});surface.setDesktopWindow(window);
 Object.assign(world,surface.hostServices,resources.hostServices,createNativePaletteGlobals());world.global662cb0=heap.registerStaticStorage(new Uint8Array(1064));world.global662cd8=heap.bytes(world.global662cb0,0x28,1024); /*theirIdealBitmap 662cb0: the header, then the palette 662cd8, as browser-native-application.js*/installBrowserPalettePlatform(world,createBrowserPalettePlatform({surface,systemColors:data.colors}));const palette=createNativePaletteState(world,world);installNativePaletteServices(world,palette);palette.ensurePalette();palette.initializeTables();
 world.global668e30=constructNativeWorldRenderer(world.allocateNativePetConstruction(0xbc),world);world.global6626b0=world.getDC(window);shell.field540=window;const windows=createBrowserWindowPlatform(heap);windows.bindWindow(window,{element:{style:{}},rect:{left:0,top:0,right:640,bottom:480},viewport:()=>({left:0,top:0,right:640,bottom:480}),repaint:()=>createNativeWorldFramePublication(world).publish(world.global668e30,nativeWorldFrameOutputVector(world.global66a810))});Object.assign(world,windows.hostServices);world.getNativeAreaWindowStackBytes=n=>new Uint8Array(n).fill(0xa5);world.global663500=createNativeWorldRendererSurfaces(world).constructSurface(world.allocateNativePetConstruction(0xac));createNativeDisplaySurface(world).initialize(world.global663500);
 const vector={field0:null,field4:0,field8:0};createNativeBreedLoadInfo(world,heap).getLoadInfo(vector,0,`\\Resource\\${provider.modules[0].container.replaceAll('/','\\')}`,libraries.clone(provider.library));world.global66a598=vector.field0;world.global66a59c=vector.field4;
 const base=Buffer.from(shell.field38.subarray(0,shell.field38.indexOf(0))).toString('latin1'),platform=createNativeResourceDataModulePlatform({provider,modules:[provider.modules[0]],resourceRoot:`${base}\\Resource`});Object.assign(world,platform.hostServices);
 const views=createNativeHeapRecordViews(heap,heap.registerStaticStorage(new Uint8Array(12)));views.pointers.add(0);const queue=views.record(0,12);world.getNativeResourceLibraryModuleQueue=()=>queue;const exits=[];world.registerNativeExitHandler=cb=>{exits.push(cb);return 0;};const unloading=createNativeModuleUnloading(world);unloading.initialize();
 world.getNativeThumbnailBitmapStackBytes=n=>new Uint8Array(n).fill(0xa5);world.getNativeAdoptionThumbnailStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);
 world.getNativeWorldSceneOrderScratch=n=>new Uint8Array(n).fill(0xa5);world.getNativeWorldFrameOutputStackBytes=n=>new Uint8Array(n).fill(0xa5);world.getNativeBackgroundLoadInfoStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);world.getNativeWeatherMakerInitializationScratch=(_a,n)=>new Uint8Array(n).fill(0xa5);world.getNativeWeatherParticleLoadInfoStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);
 world.loadStringA=createNativeLoadStringA(world).loadStringA;
 Object.assign(world,createBrowserSystemTime().hostServices);
 const queryCode="import ctypes,json;from ctypes import wintypes as w;a=ctypes.windll.advapi32;h=w.HKEY();path=r'Software\\StudioMythos\\Petz 5\\4.00.00';opened=a.RegOpenKeyExA(w.HKEY(0x80000002),path.encode(),0,0xf003f|0x200,ctypes.byref(h));data=(ctypes.c_ubyte*4)();size=w.DWORD(4);queried=a.RegQueryValueExA(h,b'Day-Night Mode',None,None,data,ctypes.byref(size)) if opened==0 else None;closed=a.RegCloseKey(h) if opened==0 else None;print(json.dumps({'open':opened,'query':queried,'close':closed,'bytes':list(data),'size':size.value}))";
 const registryResult=spawnSync(`${root}/.venv/Scripts/python.exe`,['-c',queryCode],{cwd:root,encoding:'utf8'});assert.equal(registryResult.status,0,registryResult.stderr);const snapshot=JSON.parse(registryResult.stdout);
 world.regOpenKeyExA=(key,path,reserved,access,out)=>{assert.deepEqual([key,path,reserved,access],[0x80000002,'Software\\StudioMythos\\Petz 5\\4.00.00',0,0xf003f]);if(snapshot.open===0)out.field0=snapshot;return snapshot.open;};
 world.regQueryValueExA=(handle,name,reserved,type,out,size)=>{assert.equal(handle,snapshot);assert.equal(name,'Day-Night Mode');assert.equal(size[0],4);if(snapshot.query===0)out.set(snapshot.bytes.slice(0,snapshot.size));size[0]=snapshot.size;return snapshot.query;};world.regCloseKey=handle=>{assert.equal(handle,snapshot);return snapshot.close;};
 const options=createNativeOptionStorage(world);world.global6658d0=options.initialize(heap.registerStaticStorage(new Uint8Array(0x3000)));Object.assign(world,options.hostServices);


 world.invokeUnknownNativeAdoptionAreaLifecycle=(receiver,table,slot,...args)=>{throw new Error(`ACTIVATION SLOT ${slot.toString(16)} TABLE ${table?.address?.toString(16)??table?.rva?.toString(16)} MODULE ${table?.module?.container}`);};
 Object.assign(world,createNativeAdoptionAreaLifecycle(world).hostServices);
 world.assignWorldSceneReference=(reference,scene)=>createNativeAreaRegistration(world).assign(reference,scene);
 if(transition){
  world.getNativeHartStackBytes=(_actor,size)=>new Uint8Array(size).fill(0xa5);
  const saved=createNativeAreaSavedState(world,heap.registerStaticStorage(new Uint8Array(0x40)));saved.bind();saved.initializePets();saved.initializeObjects();
  const hart=createNativeHartConstruction(world).createGlobal(),previous=world.global66a810.field4.fieldc;
  world.assignWorldSceneReference(world.global66a810.field14,area);
  assert.equal(createNativeWorldUpdate(shell,world).transitionOrPause(),true);
  assert.equal(world.global66a810.field24.fieldc,previous);assert.equal(world.global66ac48,hart);
  assert.equal(saved.pets.field4,1);const retained=nativeOberonSceneReferences(saved.pets.field0)[0];
  assert.equal(retained.fieldc,petActor);assert.equal(retained.field4.field8,retained);assert.equal(retained.field8.field4,retained);
 }else{
  // RealGoTo can also be tested independently after caller scene publication.
  world.assignWorldSceneReference(world.global66a810.field14,area);
  world.assignWorldSceneReference(world.global66a810.field4,area);
  createNativeAdoptionAreaLifecycle(world).enter(area);
 }
 assert.equal(world.global66a138,0);assert.equal(shell.field274,0);
 assert.equal(world.global66a810.field4.fieldc,area);
 assert.ok(area.field698);assert.ok(area.field69c);assert.ok(area.field690);
 assert.ok(world.global668e30.field4);assert.equal(world.global668e30.flag10,1);
 const weather=area.field9b8;assert.ok(weather);
 const activeChildren=Array.from(heap.pointerWords(area.field110)).slice(0,area.field114).filter(Boolean);
 const particles=[];
 for(const [maker,kind,count] of [[weather.field0,'snow',64],[weather.field4,'rain',256]]){
  assert.equal(nativeWeatherSpriteKind(maker.execution.field0),kind);
  assert.equal(maker.execution.field3c64,count);assert.equal(maker.execution.field3c78,count);
  const members=Array.from(heap.pointerWords(maker.execution.field3c60)).slice(0,count);
  assert.equal(new Set(members).size,count);
  for(const particle of members){
   const state=particle.execution;assert.equal(nativeWeatherParticleKind(state.field0),kind);
   assert.equal(state.field3b64,area);assert.equal(state.field3b58.fieldc,area);
   assert.equal(state.field3b58.field4.field8,state.field3b58);assert.equal(state.field3b58.field8.field4,state.field3b58);
   assert.ok(activeChildren.includes(particle));assert.ok(state.field3c24);
  }
  particles.push(...members);
 }
 assert.equal(new Set(particles).size,320);
 const background=heap.readPointer(area,0xc74);assert.equal(nativeAdoptionBackgroundKind(background.execution.field0),'background');
 const post=background.execution.field3c6c;assert.equal(nativeAdoptionBackgroundKind(post.execution.field0),'post');
 assert.equal(post.execution.field3c74,background);
 for(const child of [background,post,world.global66a338]){assert.equal(child.execution.field3b64,area);assert.ok(activeChildren.includes(child));}
 assert.equal(toys.diagnostics().outstandingLoads,0);assert.equal(names.diagnostics().outstandingLoads,0);
 assert.equal(adoption.diagnostics().outstandingLoads,0);assert.equal(provider.diagnostics().outstandingLoads,0);
 }
 if(afterEnter)await afterEnter({world,heap,provider,libraries,shell,adoption,area});
 automatic.reverse().forEach(raw=>heap.releaseStackStorage(raw));
},mode);}
