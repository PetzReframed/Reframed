import {createNativeFamilyRoomToyFactory} from '../web/native-family-room-toy-factory.js';
import {createNativeBreedLoadInfo,nativeLoadInfoRows} from '../web/native-breed-load-info.js';
import {createNativeAdoptionStarterToyInitialization} from '../web/native-adoption-starter-toy-initialization.js';
import {createNativeOptionStorage} from '../web/native-option-storage.js';
import test from 'node:test';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';
import {runAlley} from './native-lnz-heap.test.mjs';
import {createNativeFamilyRoomToyResourcesFromPayload} from '../web/native-family-room-toy-resources.js';
import {createNativeFamilyRoomToyConstruction} from '../web/native-family-room-toy-construction.js';
import {createNativeToyResourceInitialization,nativePillowFilmstripTables} from '../web/native-toy-resource-initialization.js';
import {createBorrowedNativeResourceLibrary} from '../web/native-resource-library.js';
import {createNativePictureFrameBitmap} from '../web/native-picture-frame-bitmap.js';
import {createNativeTextureBitmap} from '../web/native-texture-bitmap.js';
import {createNativeFamilyRoomToyPhases} from '../web/native-family-room-toy-phases.js';
import {createNativeAlpoDrawPoint} from '../web/native-alpo-draw-point.js';
import {createNativeFamilyRoomPictureFrame} from '../web/native-family-room-picture-frame.js';
const r=spawnSync('.venv/Scripts/python.exe',['-c','import json;from petz.import_assets import load_project_assets;from petz.native_family_room_toy_resources import native_family_room_toy_resource_packet;print(json.dumps(native_family_room_toy_resource_packet(load_project_assets())))'],{encoding:'utf8',maxBuffer:24*1024*1024});assert.equal(r.status,0,r.stderr);const payload=JSON.parse(r.stdout);
test('original PictureFrame completes descriptor assets settings and fallback bitmap through InitToy',async context=>{
 await runAlley(context,'active',true,async({world,heap,provider,libraries})=>{
  const resources=await createNativeFamilyRoomToyResourcesFromPayload({payload,moduleRegistry:provider.moduleRegistry}),automatic=[];world.getNativeStarterToyAssetsScratch=(_actor,n)=>{const raw=heap.registerStackStorage(new Uint8Array(n).fill(0xa5));automatic.push(raw);return raw;};world.getNativePictureFrameStackBytes=(_actor,n)=>new Uint8Array(n).fill(0xa5);world.getNativePictureFrameBitmapStackBytes=(_actor,n)=>new Uint8Array(n).fill(0xa5);
  const query=(name,size)=>{const code=`import ctypes,json,sys
from ctypes import wintypes as w
a=ctypes.windll.advapi32;h=w.HKEY();opened=a.RegOpenKeyExA(w.HKEY(0x80000002),br'Software\\StudioMythos\\Petz 5\\4.00.00',0,0xf003f|0x200,ctypes.byref(h));data=(ctypes.c_ubyte*int(sys.argv[2]))();size=w.DWORD(len(data));status=a.RegQueryValueExA(h,sys.argv[1].encode('mbcs'),None,None,data,ctypes.byref(size)) if opened==0 else opened;closed=a.RegCloseKey(h) if opened==0 else None;print(json.dumps(dict(open=opened,status=status,closed=closed,size=size.value,bytes=list(data))))`;const r=spawnSync('.venv/Scripts/python.exe',['-c',code,name,String(size)],{encoding:'utf8'});assert.equal(r.status,0,r.stderr);return JSON.parse(r.stdout);};
  const open=query('',1);world.regOpenKeyExA=(_key,_path,_reserved,_access,out)=>{assert.deepEqual([_key,_path,_reserved,_access],[0x80000002,'Software\\StudioMythos\\Petz 5\\4.00.00',0,0xf003f]);if(open.open===0)out.field0=open;return open.open;};world.regQueryValueExA=(handle,name,_reserved,_type,out,size)=>{assert.equal(handle,open);const r=query(name,size[0]);if(r.status===0)out.set(r.bytes);size[0]=r.size;return r.status;};world.regCloseKey=handle=>{assert.equal(handle,open);return open.closed;};
  world.global6658d0=createNativeOptionStorage(world).initialize(heap.registerStaticStorage(new Uint8Array(0x3000)));

  const module=resources.modules[1],library=libraries.clone(createBorrowedNativeResourceLibrary([module,resources.modules.at(-1)])),vector={field0:null,field4:0,field8:0};
  assert.equal(createNativeBreedLoadInfo(world,heap).parse(vector,2,'\\Resource\\Toyz\\Yellow Picture Frame.toy',library),true);
  const row=nativeLoadInfoRows(vector.field0)[0],actor=createNativeFamilyRoomToyFactory(world,heap).getSprite(module,row,library);
  createNativeAdoptionStarterToyInitialization(world).initialize(actor,1,0);
  const s=actor.execution;for(const film of [s.field3c24,s.field3c60])assert.equal(film.field110,1);assert.equal(s.field3d7c.fieldc,2);assert.equal(s.field3d7c.field11c.field8,24);assert.equal(s.field3ecc.fieldc,2);assert.ok(s.field3ecc.field11c.fieldc.some(x=>x!==0));assert.equal(resources.diagnostics().outstandingLoads,0);
  const bitmap=createNativePictureFrameBitmap(world),output=createNativeTextureBitmap(world).construct(world.allocateNativePetConstruction(0x150),null);bitmap.createBitmap(output,640,480,24);const destination=bitmap.surface(output);
  const renderWorld=Object.create(world);renderWorld.getNativePictureFrameDrawStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);
  for(const[name,slot]of [['getNativeTextureRectangle',0xc],['getNativeTextureOrigin',0x14],['getNativeTextureStride',0x10],['getNativeTextureBitDepth',0x1c],['lockNativeTexturePixels',4],['unlockNativeTexturePixels',8]])renderWorld[name]=(receiver,...args)=>bitmap.surfaceVirtual(receiver,receiver.field0,slot,...args);
  createNativeAlpoDrawPoint(actor,world).setDrawPoint({field0:0,field4:0},320,240);createNativeFamilyRoomPictureFrame(world).updateGeometry(actor,1);
  const bounds={field0:s.field140,field4:s.field144,field8:s.field148,fieldc:s.field14c},clip={field0:0,field4:0,field8:640,fieldc:480};
  createNativeFamilyRoomToyPhases(renderWorld).invoke(actor,s.field0,0x74,clip,bounds,destination,0);
  assert.ok(output.field11c.fieldc.some(x=>x!==0));assert.equal(resources.diagnostics().outstandingLoads,0);
  const picture=s.field3ecc.field11c,w=picture.field4,h=picture.field0,left=s.field3c68,top=s.field3c6c;assert.ok(w>0&&h>0&&left>=0&&top>=0&&left+w<=640&&top+h<=480);
  for(let y=0;y<h;y++)assert.deepEqual(output.field11c.fieldc.subarray(((480-top-1-y)*640+left)*3,((480-top-1-y)*640+left+w)*3),picture.fieldc.subarray(y*w*3,(y+1)*w*3));
  createNativeTextureBitmap(world).destroy(output,1);
  for(const raw of automatic.reverse())heap.releaseStackStorage(raw);assert.equal(heap.stackDiagnostics().frames,0);
 });
});
