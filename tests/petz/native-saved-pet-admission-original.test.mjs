import test from 'node:test';import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';import {readFileSync,existsSync} from 'node:fs';import {fileURLToPath} from 'node:url';import {createHash} from 'node:crypto';
import {runNativeStartupFixture} from './native-startup-fixture.js';
import {createNativeStartupResourcesFromPayload} from '../../web/petz/native-texture-resources.js';
import {createNativeSharedWorldRouting} from '../../web/petz/native-shared-world-routing.js';
import {createNativeBreedModulePlatform} from '../../web/petz/native-breed-module-platform.js';
import {createNativeResourceLibrary} from '../../web/petz/native-resource-library.js';
import {createNativeBreedLoadInfo} from '../../web/petz/native-breed-load-info.js';
import {createNativePetRegistryLoading} from '../../web/petz/native-pet-registry-loading.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '../../web/petz/native-pet-save-input.js';
import {nativePetSaveOutputHostServices} from '../../web/petz/native-pet-save-output.js';
import {createNativeLnzSaveStreamPlatform} from '../../web/petz/native-lnz-save-stream-platform.js';
import {openSync,closeSync} from 'node:fs';
import {fixturePetPath,fixturePetBytes,fixturePetStat} from './native-fixture-pets.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {createBrowserPalettePlatform,installBrowserPalettePlatform} from '../../web/shared/browser-palette-platform.js';
import {createNativePaletteGlobals,createNativePaletteState,NATIVE_PALETTE_SOURCE} from '../../web/petz/native-palette-state.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
import {createBrowserCursorPlatform} from '../../web/petz/browser-cursor-platform.js';
import {createNativePetDestruction} from '../../web/petz/native-pet-destruction.js';
import {constructNativeWorldRenderer} from '../../web/petz/native-world-renderer-construction.js';
import {createBrowserOptionPlatform} from '../../web/petz/browser-option-platform.js';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
import {createNativeModuleUnloading} from '../../web/petz/native-module-unloading.js';


test('original Pouncer roster info initializes an actual verified B+W actor without replacing saved identity',async context=>{
 const root=fileURLToPath(new URL('../..',import.meta.url)),python=process.env.PETZ_TEST_PYTHON??`${root}/.venv/${process.platform==='win32'?'Scripts/python.exe':'bin/python'}`,game=process.env.PETZ_GAME_DIR;
 if(!game){context.skip('Set PETZ_GAME_DIR for original evidence');return;}
 if(!existsSync(python)||!existsSync(`${root}/resources/petz/index.json`)||!existsSync(fixturePetPath('Pouncer'))){context.skip('Imported originals, Pouncer and project Python required');return;}
 const result=spawnSync(python,['-c',"import json;from dataclasses import asdict;from server.petz.import_assets import load_project_assets;from server.petz.scp import ScriptLibrary;from server.petz.native_texture_resources import native_startup_resource_packet;from server.petz.native_state_name_resources import native_state_name_sources;from server.petz.native_palette_resources import native_palette_sources;s=load_project_assets();print(json.dumps(dict(palette=native_palette_sources(s),startup=native_startup_resource_packet(s,'cat-767cdc04a0d124a6'),pouncer=native_startup_resource_packet(s,'cat-808277b01299e279'),names=native_state_name_sources(s),commands=[asdict(v) for v in ScriptLibrary(s).specs()],adoption=None)))"],{cwd:root,encoding:'utf8',maxBuffer:80*1024*1024});assert.equal(result.status,0,result.stderr);
 const source=JSON.parse(result.stdout),original=fixturePetBytes('Pouncer');
 await runNativeStartupFixture({source,assert,digest:b=>createHash('sha256').update(b).digest('hex')},true,false,async({world,heap,provider,shell,petRegistry,names,actor:alley})=>{
  const bw=await createNativeStartupResourcesFromPayload({payload:source.pouncer,breedId:source.pouncer.breedId,moduleRegistry:provider.moduleRegistry});
  // Download-owned Small libraries contain the breed only; shared texture
  // lookup must also see the actual species/common resource modules.
  world.freeNativePetConstruction(shell.field51c);shell.field51c=heap.pointerWords(world.allocateNativePetConstruction(8));shell.field51c[0]=bw.modules[1];shell.field51c[1]=bw.modules[2];shell.field520=2;shell.field524=2;
  const routing=createNativeSharedWorldRouting(world,heap,{moduleRegistry:provider.moduleRegistry});await routing.registerStartupProvider(provider);const {factory}=await routing.registerStartupProvider(bw);routing.registerExistingActor(alley);routing.registerResourceProvider(names);routing.install();
  const platform=createNativeBreedModulePlatform({moduleRegistry:provider.moduleRegistry,resourceRoot:'C:\\Petz5\\Resource',breeds:[{provider:bw,factory}],world});Object.assign(world,platform.hostServices);
  const moduleQueue={shutdownFlags:0},exitHandlers=[];world.getNativeResourceLibraryModuleQueue=()=>moduleQueue;world.registerNativeExitHandler=f=>exitHandlers.push(f);const unloading=createNativeModuleUnloading(world);unloading.initialize();
  const breedWorld=Object.assign(Object.create(world),bw.hostServices),catalog={field0:null,field4:0,field8:0};
  createNativeBreedLoadInfo(world,heap).getLoadInfo(catalog,0,'\\Resource\\Catz\\B+W Shorthair.cat',createNativeResourceLibrary(breedWorld).clone(bw.library));
  world.global66a598=catalog.field0;world.global66a59c=catalog.field4;world.global66a5a0=catalog.field8;
  shell.field278=2;world.getShell=()=>shell;world.getNativePetSaveStackBytes=n=>new Uint8Array(n).fill(0xa5);world.nextMilliseconds=()=>123;
  Object.assign(world,nativePetSaveInputHostServices,nativePetSaveOutputHostServices,createNativeLnzSaveStreamPlatform(world).hostServices);
  const publications=[],surface=createBrowserSurfacePlatform(heap),window={},canvas={width:640,height:480};surface.bindWindow(window,{canvas,createImageData:(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),putImageData(image,x,y){publications.push({image,x,y});}});surface.setDesktopWindow(window);
  Object.assign(world,surface.hostServices,createNativePaletteGlobals());installBrowserPalettePlatform(world,createBrowserPalettePlatform({surface,systemColors:Array.from({length:20},(_,i)=>i*0x0a0a0a)}));
  Object.assign(world,createBrowserCursorPlatform({style:{}}).hostServices);
  const executable=readFileSync(`${game}/Petz 5.exe`),palette=executable.subarray(8233768,8235398);assert.equal(createHash('sha256').update(palette).digest('hex'),NATIVE_PALETTE_SOURCE.bitmapSha256);world.getNativeApplicationPaletteSource=()=>new Uint8Array(palette);createNativePaletteState(world,world).ensurePalette();
  const text=b=>typeof b==='string'?b:String.fromCharCode(...b.subarray(0,b.indexOf(0))),write=(out,value)=>out.set(Uint8Array.from(value+'\0',c=>c.charCodeAt(0))),opened=new Set();let cwd='C:\\Petz5';const directory=cwd+'\\Adopted Petz\\',search={};let searching=false;
  world.getCurrentDirectoryA=(_n,out)=>{write(out,cwd);return cwd.length;};world.setCurrentDirectoryA=path=>{const next=text(path);assert.ok(next==='C:\\Petz5'||next===directory);cwd=next;return 1;};
  world.findFirstFileA=(pattern,out)=>{assert.equal(text(pattern),'*.pet');assert.equal(cwd,directory);searching=true;out.fill(0);write(out.subarray(44),'Pouncer.pet');return search;};world.findNextFileA=h=>{assert.equal(h,search);return 0;};world.findClose=h=>{assert.equal(h,search);searching=false;return 1;};
  world.getNativeModulePathBuffer=()=>new Uint8Array(1024);world.getNativePetSaveFileOpenProtection=()=>420;
  world.constructNativePetSaveFileInput=(path,mode,protection,base)=>{assert.equal(text(path),directory+'Pouncer.pet');assert.deepEqual([mode,protection,base],[0xa1,420,1]);const fd=openSync(fixturePetPath('Pouncer'),'r');opened.add(fd);const input=createNativePetSaveInput(new Uint8Array(readFileSync(fd)));return new Proxy(input,{get(target,name){return name==='fileDescriptor'?fd:target[name];}});};
  world.destroyNativePetSaveFileInput=input=>{assert.ok(opened.delete(input.fileDescriptor));closeSync(input.fileDescriptor);};world.nativePetSaveFstat=(fd,out)=>{assert.ok(opened.has(fd));const stat=fixturePetStat('Pouncer'),d=new DataView(out.buffer,out.byteOffset,out.byteLength);d.setInt32(28,Math.floor(stat.mtimeMs/1000),true);d.setInt32(32,Math.floor(stat.ctimeMs/1000),true);return 0;};
  createNativePetRegistryLoading(world,petRegistry).load();assert.equal(opened.size,0);assert.equal(searching,false);assert.equal(cwd,'C:\\Petz5');
  const info=petRegistry.infoRows()[0].fieldc,header=petRegistry.descriptorRows()[0];assert.equal(text(header.field2),'Pouncer');assert.equal(text(info.field5bbb4.field8),'Pouncer');
  const genome=info.field5bb88,ancestry=info.field5bbb4,relationships=info.field5bb7c,attitudes=info.field5bb80,guid=heap.bytes(ancestry,0x1c,16).slice();
  world.getNativeWorldAdmissionStackBytes=n=>new Uint8Array(n).fill(0xa5);
  world.reportNativeLnzTextureLoadFailure=(_flags,_message,path)=>{throw Error('Saved texture missing: '+String.fromCharCode(...path.subarray(0,path.indexOf(0))));};
  // Saved roster selection is enabled outside the Adoption Center (mode zero).
  const admit=()=>{
   shell.field274=1;shell.field368=1;shell.field348=header.field0;shell.field34a=0;shell.field370=80;
   createNativeWorldUpdate(shell,world).updateAdmission();
   assert.equal(shell.field348,0);assert.ok(shell.field370>=40&&shell.field370<=180);
  };
  admit();
  const registry=world.global66a810,actors=heap.pointerWords(registry.field4c).slice(0,registry.field50),loaded=actors.find(a=>a?.execution?.field0===factory.tables.root&&a.execution.field4b64===info);
  assert.ok(loaded);assert.equal(loaded.execution.flag490e,1);assert.equal(info.field5bb88,genome);assert.equal(info.field5bbb4,ancestry);assert.equal(info.field5bb7c,relationships);assert.equal(info.field5bb80,attitudes);assert.deepEqual(heap.bytes(ancestry,0x1c,16),guid);
  world.global668e30=constructNativeWorldRenderer(world.allocateNativePetConstruction(0xbc),world);world.getNativeRegionAddStackBytes=n=>new Uint8Array(n);world.getNativeHostSaveStackBytes=n=>new Uint8Array(n);
  const stored=new Map();Object.assign(world,createBrowserOptionPlatform({namespace:'saved-admission',storage:{getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,v)}}).hostServices);world.global6658d0=createNativeOptionStorage(world).initialize(heap.registerStaticStorage(new Uint8Array(0x3000)));
  createNativePetDestruction(world).deletePet(loaded,1);unloading.flush();
  assert.throws(()=>heap.bytes(loaded),/freed/);assert.equal(petRegistry.infoRows()[0].fieldc,info);assert.equal(info.field1408.field4,petRegistry.infoRows()[0]);assert.equal(info.field5bb7c,relationships);assert.deepEqual(heap.bytes(ancestry,0x1c,16),guid);assert.equal(platform.diagnostics().outstandingModules,0);assert.equal(heap.stackDiagnostics().frames,0);
  const beforeFailure=heap.diagnostics(),allocate=world.allocateNativePetConstruction,exportSprite=world.invokeNativeDownloadExport,signal=Object.assign(Error('GlobalPetStateMachine allocation fault'),{nativeCode:31});let armed=false,failedActor=null;
  world.global6696c0=31;world.global6696c4=0;
  world.invokeNativeDownloadExport=(...args)=>{const actor=exportSprite(...args);failedActor=actor;armed=true;return actor;};
  world.allocateNativePetConstruction=n=>{if(armed&&n===0x54){armed=false;throw signal;}return allocate(n);};
  admit();
  world.allocateNativePetConstruction=allocate;world.invokeNativeDownloadExport=exportSprite;unloading.flush();
  assert.ok(failedActor);assert.throws(()=>heap.bytes(failedActor),/freed/);assert.equal(world.global6696c0,0);assert.equal(world.global6696c4,31);assert.deepEqual(heap.diagnostics(),beforeFailure);
  assert.equal(petRegistry.infoRows()[0].fieldc,info);assert.equal(info.field5bb7c,relationships);assert.deepEqual(heap.bytes(ancestry,0x1c,16),guid);assert.equal(heap.stackDiagnostics().frames,0);assert.equal(platform.diagnostics().outstandingModules,0);
  admit();
  const retry=heap.pointerWords(registry.field4c).slice(0,registry.field50).find(a=>a?.execution?.field0===factory.tables.root&&a.execution.field4b64===info);assert.ok(retry);assert.equal(info.field5bb7c,relationships);
  createNativePetDestruction(world).deletePet(retry,1);unloading.flush();assert.equal(platform.diagnostics().outstandingModules,0);assert.equal(heap.stackDiagnostics().frames,0);
  assert.deepEqual(fixturePetBytes('Pouncer'),original);
 });
});
