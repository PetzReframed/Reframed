import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';import {createBrowserShellBitmapPlatform} from '../../web/petz/browser-shell-bitmap-platform.js';import {createNativeShellMenuBitmap} from '../../web/petz/native-shell-menu-bitmap.js';import {createNativeShellMediaResources} from '../../web/petz/native-shell-media-resources.js';import {createNativeResourceModuleRegistry,registerNativeResourceModules,retainNativeResourceModule} from '../../web/petz/native-texture-resources.js';
import test from 'node:test';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';import path from 'node:path';

const bitmapId=0x41a;
const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');

function registerModule(registry,container,bytes,resources=[]){
 const [module]=registerNativeResourceModules(registry,[{
  module:{container,size:bytes.length,sha256:sha256(bytes)},resources,
 }]);
 return retainNativeResourceModule(registry,module);
}

function shellBitmaps(media,registry){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const surface=createBrowserSurfacePlatform(heap),window={};
 surface.bindWindow(window,{canvas:{width:800,height:600},createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}});
 surface.setDesktopWindow(window);
 const bitmaps=createBrowserShellBitmapPlatform(heap,surface,media,registry.hostServices);
 const state={code:0,previousCode:0,parameter:''},reports=[];
 const world={...heap.hostServices,...surface.hostServices,...bitmaps.hostServices,getSystemMetrics:id=>({71:13,72:13})[id],getNativeShellMenuBitmapStackBytes:n=>new Uint8Array(n),getRawMemoryErrorState:()=>state,reportRawMemoryDiagnostic:(...a)=>reports.push(a),getLastError:()=>0};
 function finish(){
  assert.equal(surface.diagnostics().ownedBitmaps,0);
  assert.equal(heap.stackDiagnostics().frames,0);
  assert.equal(registry.diagnostics().outstandingLoads,0);
  assert.equal(media.diagnostics().outstandingLoads,0);
  surface.unbindWindow(window);
 }
 return{heap,surface,state,reports,world,finish};
}

function authoredDib(width,height,bits,paletteSize){
 const stride=Math.ceil(width*bits/32)*4;
 const bytes=new Uint8Array(40+paletteSize*4+stride*height),header=new DataView(bytes.buffer);
 header.setUint32(0,40,true);
 header.setInt32(4,width,true);
 header.setInt32(8,height,true);
 header.setUint16(12,1,true);
 header.setUint16(14,bits,true);
 return{bytes,header};
}

function checkAuthoredBitmap(dib,width,height,checkPixels){
 const registry=createNativeResourceModuleRegistry(),exeRegistry=createNativeResourceModuleRegistry();
 const exe=registerModule(exeRegistry,'Authored.exe',Uint8Array.of(0));
 const module=registerModule(registry,'Catz/Authored.cat',dib,[{
  metadata:{type:'2',name:String(bitmapId),offset:0,size:dib.length,sha256:sha256(dib),language:'1033',conversion:null},bytes:dib,
 }]);
 const {surface,world,finish}=shellBitmaps({module:exe,hostServices:exeRegistry.hostServices,diagnostics:exeRegistry.diagnostics},registry);
 assert.equal(world.loadBitmapA(exe,bitmapId),null);
 const bitmap=world.loadBitmapA(module,bitmapId);
 const info=surface.describeBitmap(bitmap);
 assert.deepEqual([info.width,info.height,info.bitsPerPixel],[width,height,24]);
 assert.equal(surface.diagnostics().ownedBitmaps,1);
 assert.deepEqual(registry.diagnostics(),{loads:1,releases:1,outstandingLoads:0});
 checkPixels(surface.bitmapPixels(bitmap));
 assert.equal(world.deleteObject(bitmap),true);
 assert.throws(()=>surface.bitmapPixels(bitmap),/live owned bitmap/);
 finish();
}

test('authored shell bitmap: BI_RGB4 decodes packed nibbles and releases its owners',()=>{
 const {bytes,header}=authoredDib(2,2,4,2);
 header.setUint32(32,2,true);
 bytes.set([0,0,255,0],44);
 bytes[48]=0x10;
 bytes[52]=0x01;
 checkAuthoredBitmap(bytes,2,2,pixels=>{
  assert.deepEqual([...pixels.subarray(0,6)],[0,0,255,0,0,0]);
  assert.deepEqual([...pixels.subarray(8,14)],[0,0,0,0,0,255]);
 });
});

test('authored shell bitmap: BI_RGB8 decodes palette indices and releases its owners',()=>{
 const {bytes}=authoredDib(3,1,8,256);
 bytes.set([0,255,0,0],40+7*4);
 bytes.set([255,0,0,0],40+200*4);
 bytes.set([7,200,0],40+1024);
 checkAuthoredBitmap(bytes,3,1,pixels=>{
  assert.deepEqual([...pixels.subarray(0,9)],[0,255,0,255,0,0,0,0,0]);
 });
});

// PetzIcons 4d6950 asks a special breed's own module (Bunny.cat, Pig.dog: LoadInfo flags 0x19)
// for LoadAnIcon(module,0x41a) 4d6bf0. LoadBitmapA of a module other than the EXE is answered
// by that module's resources: a module without RT_BITMAP 0x41a (here Tabby.cat) reaches the original
// NULL (code 5, line 0xf0, caught inside 4d6bf0) is reached instead of an EXE-owner failure.
test('shell LoadBitmapA serves a breed module from its own resources and keeps the EXE media',async t=>{
 if(!process.env.PETZ_GAME_DIR)return t.skip('PETZ_GAME_DIR required');
 const run=spawnSync('.venv/Scripts/python.exe',['-c',"import os,json;from pathlib import Path;from server.petz.assets import AssetStore;from server.petz.native_shell_media_resources import native_shell_media_sources;print(json.dumps(native_shell_media_sources(AssetStore(Path(os.environ['PETZ_GAME_DIR'])))))"],{encoding:'utf8'});assert.equal(run.status,0,run.stderr);
 const exe={},media=await createNativeShellMediaResources({payload:JSON.parse(run.stdout),module:exe}),registry=createNativeResourceModuleRegistry();
 // Pig.dog and Bunny.cat answer the port-drawn 16x16 icon (native-pig-bunny-icons.js).
 const module=name=>registerModule(registry,name,readFileSync(path.join(process.env.PETZ_GAME_DIR,'Resource',...name.split('/'))));
 const tabby=module('Catz/Tabby.cat'),portBunny=module('Catz/Bunny.cat');
 const {heap,surface,state,reports,world,finish}=shellBitmaps(media,registry);
 assert.equal(world.loadBitmapA(tabby,0x41a),null);
 const port=world.loadBitmapA(portBunny,0x41a);assert.equal(surface.describeBitmap(port).width,16);assert.deepEqual([...surface.bitmapPixels(port)].slice(0,3),[255,255,255]);world.deleteObject(port);
 assert.equal(createNativeShellMenuBitmap(world,heap).load(tabby,0x41a,0),null);
 assert.deepEqual(reports,[[0x63ac58,0x649f48,0xf0,5]]);assert.deepEqual(state,{code:0,previousCode:5,parameter:String(0x41a)});
 const icon=createNativeShellMenuBitmap(world,heap).load(exe,504,0);assert.equal(surface.describeBitmap(icon).width,13);world.deleteObject(icon);
 finish();
});
