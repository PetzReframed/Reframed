import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';import {createBrowserShellBitmapPlatform} from '../../web/petz/browser-shell-bitmap-platform.js';import {createNativeShellMenuBitmap} from '../../web/petz/native-shell-menu-bitmap.js';import {createNativeShellMediaResources} from '../../web/petz/native-shell-media-resources.js';import {createNativeResourceModuleRegistry,registerNativeResourceModules,retainNativeResourceModule} from '../../web/petz/native-texture-resources.js';
import test from 'node:test';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';import path from 'node:path';
// PetzIcons 4d6950 asks a special breed's own module (Bunny.cat, Pig.dog: LoadInfo flags 0x19)
// for LoadAnIcon(module,0x41a) 4d6bf0. LoadBitmapA of a module other than the EXE is answered
// by that module's resources: a module without RT_BITMAP 0x41a (here Tabby.cat) reaches the original
// NULL (code 5, line 0xf0, caught inside 4d6bf0) is reached instead of an EXE-owner failure.
test('shell LoadBitmapA serves a breed module from its own resources and keeps the EXE media',async t=>{
 if(!process.env.PETZ_GAME_DIR)return t.skip('PETZ_GAME_DIR required');
 const run=spawnSync('.venv/Scripts/python.exe',['-c',"import os,json;from pathlib import Path;from server.petz.assets import AssetStore;from server.petz.native_shell_media_resources import native_shell_media_sources;print(json.dumps(native_shell_media_sources(AssetStore(Path(os.environ['PETZ_GAME_DIR'])))))"],{encoding:'utf8'});assert.equal(run.status,0,run.stderr);
 const exe={},media=await createNativeShellMediaResources({payload:JSON.parse(run.stdout),module:exe}),registry=createNativeResourceModuleRegistry();
 // Pig.dog and Bunny.cat answer the port-drawn 16x16 icon (native-pig-bunny-icons.js).
 const module=name=>{const file=readFileSync(path.join(process.env.PETZ_GAME_DIR,'Resource',...name.split('/')));const [m]=registerNativeResourceModules(registry,[{module:{container:name,size:file.length,sha256:createHash('sha256').update(file).digest('hex')},resources:[]}]);retainNativeResourceModule(registry,m);return m;};
 const bunny=module('Catz/Tabby.cat'),portBunny=module('Catz/Bunny.cat');
 // A module that does carry a BI_RGB4 RT_BITMAP 0x41a: 2x2, palette black/red, rows bottom-up.
 const dib=new Uint8Array(40+2*4+8),v=new DataView(dib.buffer);v.setUint32(0,40,true);v.setInt32(4,2,true);v.setInt32(8,2,true);v.setUint16(12,1,true);v.setUint16(14,4,true);v.setUint32(32,2,true);dib.set([0,0,255,0],44);dib[48]=0x10;dib[52]=0x01;
 const [other]=registerNativeResourceModules(registry,[{module:{container:'Catz/Other.cat',size:1,sha256:'0'.repeat(64)},resources:[{metadata:{type:'2',name:'1050',offset:0,size:dib.length,sha256:createHash('sha256').update(dib).digest('hex'),language:'1033',conversion:null},bytes:dib}]}]);retainNativeResourceModule(registry,other);
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),surface=createBrowserSurfacePlatform(heap),window={};surface.bindWindow(window,{canvas:{width:800,height:600},createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}});surface.setDesktopWindow(window);
 const bitmaps=createBrowserShellBitmapPlatform(heap,surface,media,registry.hostServices),state={code:0,previousCode:0,parameter:''},reports=[];
 const world={...heap.hostServices,...surface.hostServices,...bitmaps.hostServices,getSystemMetrics:id=>({71:13,72:13})[id],getNativeShellMenuBitmapStackBytes:n=>new Uint8Array(n),getRawMemoryErrorState:()=>state,reportRawMemoryDiagnostic:(...a)=>reports.push(a),getLastError:()=>0};
 assert.equal(bitmaps.hostServices.loadBitmapA(bunny,0x41a),null);
 const port=bitmaps.hostServices.loadBitmapA(portBunny,0x41a);assert.equal(surface.describeBitmap(port).width,16);assert.deepEqual([...surface.bitmapPixels(port)].slice(0,3),[255,255,255]);world.deleteObject(port);
 assert.equal(createNativeShellMenuBitmap(world,heap).load(bunny,0x41a,0),null);
 assert.deepEqual(reports,[[0x63ac58,0x649f48,0xf0,5]]);assert.deepEqual(state,{code:0,previousCode:5,parameter:String(0x41a)});
 const own=bitmaps.hostServices.loadBitmapA(other,0x41a);assert.deepEqual([...surface.bitmapPixels(own)].slice(0,6),[0,0,255,0,0,0]);assert.deepEqual([...surface.bitmapPixels(own)].slice(8,14),[0,0,0,0,0,255]);world.deleteObject(own);
 // BI_RGB8, as Petz 4's restored Pig/Bunny bitmap 1050 (19x18, 256 colours): 3x1, palette 0 black, 7 green, 200 blue.
 const dib8=new Uint8Array(40+256*4+4),v8=new DataView(dib8.buffer);v8.setUint32(0,40,true);v8.setInt32(4,3,true);v8.setInt32(8,1,true);v8.setUint16(12,1,true);v8.setUint16(14,8,true);dib8.set([0,255,0,0],40+7*4);dib8.set([255,0,0,0],40+200*4);dib8.set([7,200,0],40+1024);
 const [eight]=registerNativeResourceModules(registry,[{module:{container:'Catz/Eight.cat',size:1,sha256:'1'.repeat(64)},resources:[{metadata:{type:'2',name:'1050',offset:0,size:dib8.length,sha256:createHash('sha256').update(dib8).digest('hex'),language:'1033',conversion:null},bytes:dib8}]}]);retainNativeResourceModule(registry,eight);
 const own8=bitmaps.hostServices.loadBitmapA(eight,0x41a);assert.deepEqual([...surface.bitmapPixels(own8)].slice(0,9),[0,255,0,255,0,0,0,0,0]);world.deleteObject(own8);
 const icon=createNativeShellMenuBitmap(world,heap).load(exe,504,0);assert.equal(surface.describeBitmap(icon).width,13);world.deleteObject(icon);
 assert.equal(surface.diagnostics().ownedBitmaps,0);assert.equal(heap.stackDiagnostics().frames,0);assert.equal(registry.diagnostics().outstandingLoads,0);assert.equal(media.diagnostics().outstandingLoads,0);surface.unbindWindow(window);
});
