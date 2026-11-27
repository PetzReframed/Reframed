import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';import {createBrowserShellBitmapPlatform} from '../../web/petz/browser-shell-bitmap-platform.js';import {createNativeShellMenuBitmap} from '../../web/petz/native-shell-menu-bitmap.js';import {createNativeShellMediaResources} from '../../web/petz/native-shell-media-resources.js';import {createNativeResourceModuleRegistry,registerNativeResourceModules,retainNativeResourceModule} from '../../web/petz/native-texture-resources.js';
import test from 'node:test';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';import path from 'node:path';

const bitmapId=0x41a;
const retail=process.env.PETZ_VERIFY_RETAIL==='1';
const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');

function registerModule(registry,container,bytes,resources=[]){
 const [module]=registerNativeResourceModules(registry,[{
  module:{container,size:bytes.length,sha256:sha256(bytes)},resources,
 }]);
 return retainNativeResourceModule(registry,module);
}

function shellBitmaps(media,registry,makeBitmaps=createBrowserShellBitmapPlatform){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const surface=createBrowserSurfacePlatform(heap),window={};
 surface.bindWindow(window,{canvas:{width:800,height:600},createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}});
 surface.setDesktopWindow(window);
 const bitmaps=makeBitmaps(heap,surface,media,registry.hostServices);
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

function checkAuthoredBitmap(dib,width,height,checkPixels,makeBitmaps){
 const registry=createNativeResourceModuleRegistry(),exeRegistry=createNativeResourceModuleRegistry();
 const exe=registerModule(exeRegistry,'Authored.exe',Uint8Array.of(0));
 const module=registerModule(registry,'Catz/Authored.cat',dib,[{
  metadata:{type:'2',name:String(bitmapId),offset:0,size:dib.length,sha256:sha256(dib),language:'1033',conversion:null},bytes:dib,
 }]);
 const {surface,world,finish}=shellBitmaps({module:exe,hostServices:exeRegistry.hostServices,diagnostics:exeRegistry.diagnostics},registry,makeBitmaps);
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

test('authored shell bitmap converts odd-width padded rows in either source orientation',()=>{
 for(const bits of [4,8])for(const signedHeight of [-2,2]){
  const {bytes,header}=authoredDib(3,2,bits,2);
  header.setInt32(8,signedHeight,true);header.setUint32(32,2,true);
  const black=[1,2,3],white=[5,7,11];
  bytes.set([...black,0,...white,0],40);
  // The final nibble and DWORD padding contain out-of-table values.
  const top=bits===4?[0x10,0x1f,0xff,0xff]:[1,0,1,0xff];
  const bottom=bits===4?[0x01,0x0f,0xff,0xff]:[0,1,0,0xff];
  bytes.set(signedHeight<0?top:bottom,48);bytes.set(signedHeight<0?bottom:top,52);
  checkAuthoredBitmap(bytes,3,2,pixels=>{
   // The 24-bit shell output always starts with the bottom row, at stride 12.
   assert.deepEqual([...pixels.subarray(0,9)],[...black,...white,...black]);
   assert.deepEqual([...pixels.subarray(12,21)],[...white,...black,...white]);
  });
 }
});

test('authored shell bitmap reads every full-palette icon index once and preflights smaller palettes',()=>{
 const source=readFileSync(new URL('../../web/petz/browser-shell-bitmap-platform.js',import.meta.url),'utf8');
 const spot='const value=bytes[row+(bits===8?x:x>>1)];';
 assert.equal(source.split(spot).length,2);
 let reads=0;
 const make=new Function('indexRead',source.replace('export function','function').replace(spot,'indexRead();'+spot)+';return createBrowserShellBitmapPlatform;')(()=>reads++);
 for(const bits of [4,8])for(const count of [1<<bits,2]){
  const width=17,height=16,{bytes,header}=authoredDib(width,height,bits,count);
  header.setUint32(32,count,true);
  bytes.set([17,29,51,0],44);bytes[40+4*count]=bits===4?0x10:1;
  reads=0;
  checkAuthoredBitmap(bytes,width,height,pixels=>{
   assert.deepEqual([...pixels.subarray(0,6)],[17,29,51,0,0,0]);
   assert.equal(reads,width*height*(count===2?2:1));
  },make);
 }
});

// PetzIcons 4d6950 asks a special breed's own module (Bunny.cat, Pig.dog: LoadInfo flags 0x19)
// for LoadAnIcon(module,0x41a) 4d6bf0. LoadBitmapA of a module other than the EXE is answered
// by that module's resources: a module without RT_BITMAP 0x41a (here Tabby.cat) reaches the original
// NULL (code 5, line 0xf0, caught inside 4d6bf0) is reached instead of an EXE-owner failure.
async function installedMenuModules(registry){
 const {python}=await import('./game-files.mjs');
 const run=spawnSync(python,['-c',"import os,json;from pathlib import Path;from server.petz.assets import AssetStore;from server.petz.native_shell_media_resources import native_shell_media_sources;print(json.dumps(native_shell_media_sources(AssetStore(Path(os.environ['PETZ_GAME_DIR'])))))"],{encoding:'utf8'});
 assert.equal(run.status,0,run.error?.message??run.stderr);
 const media=await createNativeShellMediaResources({payload:JSON.parse(run.stdout),module:{}});
 const module=name=>registerModule(registry,name,readFileSync(path.join(process.env.PETZ_GAME_DIR,'Resource',...name.split('/'))));
 return {media,tabby:module('Catz/Tabby.cat'),portBunny:module('Catz/Bunny.cat')};
}

function authoredMenuModules(registry){
 const exeRegistry=createNativeResourceModuleRegistry();
 const {bytes}=authoredDib(2,2,4,16);
 bytes.set([7,51,91,0],44);
 bytes[104]=0x10;
 bytes[108]=0x01;
 const resources=[504,bitmapId].map(id=>({
  metadata:{type:'2',name:String(id),offset:0,size:bytes.length,sha256:sha256(bytes),language:'1033',conversion:null},bytes,
 }));
 const exe=registerModule(exeRegistry,'Authored.exe',bytes,resources);
 const tabby=registerModule(registry,'Catz/Tabby.cat',Uint8Array.of(0));
 // Registration uses the stock module identity to supply the port's own bitmap.
 const [portBunny]=registerNativeResourceModules(registry,[{module:{container:'Catz/Bunny.cat',size:1,
  sha256:'8b41c1f2082bd1412e63945f289c2eca797df7cdf7fcb602faab90c3efdb243a'},resources:[]}]);
 return {media:{module:exe,hostServices:exeRegistry.hostServices,diagnostics:exeRegistry.diagnostics},
  tabby,portBunny:retainNativeResourceModule(registry,portBunny)};
}

test('shell LoadBitmapA serves a breed module from its own resources and keeps the EXE media',async()=>{
 const registry=createNativeResourceModuleRegistry();
 const {media,tabby,portBunny}=retail?await installedMenuModules(registry):authoredMenuModules(registry);
 const {heap,surface,state,reports,world,finish}=shellBitmaps(media,registry);
 assert.equal(world.loadBitmapA(tabby,0x41a),null);
 const port=world.loadBitmapA(portBunny,0x41a);assert.equal(surface.describeBitmap(port).width,16);assert.deepEqual([...surface.bitmapPixels(port)].slice(0,3),[255,255,255]);world.deleteObject(port);
 assert.equal(createNativeShellMenuBitmap(world,heap).load(tabby,0x41a,0),null);
 assert.deepEqual(reports,[[0x63ac58,0x649f48,0xf0,5]]);assert.deepEqual(state,{code:0,previousCode:5,parameter:String(0x41a)});
 const icon=createNativeShellMenuBitmap(world,heap).load(media.module,504,0);
 const info=surface.describeBitmap(icon);
 assert.deepEqual([info.width,info.height],[13,13]);
 if(!retail){
  const pixels=surface.bitmapPixels(icon);
  for(const [row,column,coloured] of [[0,0,true],[0,12,false],[12,0,false],[12,12,true]]){
   const offset=row*info.stride+column*3;
   assert.deepEqual([...pixels.subarray(offset,offset+3)],coloured?[7,51,91]:[0,0,0]);
  }
 }
 world.deleteObject(icon);
 finish();
});
