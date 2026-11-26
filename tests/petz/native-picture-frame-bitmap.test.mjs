import {spawnSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createNativeTextureDib} from '../../web/petz/native-texture-dib.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserRuntimeFilesystem} from '../../web/petz/browser-runtime-filesystem.js';
import {createNativeFamilyRoomPictureFrame} from '../../web/petz/native-family-room-picture-frame.js';
import {createNativePhotoDialog} from '../../web/petz/native-photo-dialog.js';
import {createNativePictureFrameBitmap} from '../../web/petz/native-picture-frame-bitmap.js';
import {createNativeTextureBitmap} from '../../web/petz/native-texture-bitmap.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,global66a094:null,global66a810:{field4c:null,field50:0},getShlGlobals:()=>({flag2d:1}),getNativePictureFrameBitmapStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),global663388:Uint8Array.from({length:256},(_,i)=>i),global662cd8:new Uint8Array(1024)},actor=createNativeFamilyRoomPictureFrame(world).construct(world.allocateNativePetConstruction(0x402c),NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY[1]);return{heap,world,actor,api:createNativePictureFrameBitmap(world)};}
const rect=(l,t,r,b)=>({field0:l,field4:t,field8:r,fieldc:b});
test('build retains dimensions across allocation and dispatches live actor root with actual embedded destination',()=>{const f=fixture(),s=f.actor.execution;s.field3c68=3;s.field3c6c=7;s.field3c70=23;s.field3c74=19;const changed={};f.world.createNativePictureFrameBitmap436560=(bitmap,w,h,bits)=>{assert.deepEqual([w,h,bits],[20,12,24]);f.api.createBitmap(bitmap,w,h,bits);s.field3c70=999;s.field0=changed;};f.world.invokeNativePictureFrameBitmapVirtual=(actor,table,slot,surface,bounds)=>{assert.equal(actor,f.actor);assert.equal(table,changed);assert.equal(slot,0x2f4);assert.deepEqual([bounds.field0,bounds.field4,bounds.field8,bounds.fieldc],[0,0,20,12]);assert.equal(f.heap.bytes(surface).byteOffset-f.heap.bytes(actor).byteOffset,0x3ed4);};f.api.build(f.actor);assert.equal(s.field3ecc.field11c.fieldc.length,720);assert.equal(s.field3ecc.field112,0);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('draw centers original rectangle, reloads destination table and uses native six-pixel fit inset',()=>{const f=fixture(),s=f.actor.execution;f.api.createBitmap(s.field3d7c,100,50,24);const destination={field0:{}},first=destination.field0,changed={},fills=[];f.world.invokeNativePictureFrameSurfaceVirtual=(r,t,slot,...a)=>{if(slot===0xc){Object.assign(a[0],rect(0,0,100,50));return a[0];}assert.equal(r,destination);assert.equal(slot,0x18);fills.push([t,{...a[0]},a[1]]);destination.field0=changed;};f.world.drawScaledNativePictureFrameBitmap436820=(bitmap,d,r,color,flip)=>{assert.equal(bitmap.byteOffset,s.field3d7c.byteOffset);assert.equal(d,destination);assert.deepEqual([r.field0,r.field4,r.field8,r.fieldc],[6,6,34,24]);assert.deepEqual([color,flip],[-1,1]);};f.api.draw(f.actor,destination,rect(0,0,40,30));assert.equal(fills[0][0],first);assert.equal(fills[1][0],changed);assert.equal(fills[0][2],40);assert.equal(fills[1][2],96);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('actual24-bit bitmap scaling paints owned pixels and restores source row order',()=>{const f=fixture(),s=f.actor.execution;f.api.createBitmap(s.field3d7c,24,12,24);const input=s.field3d7c.field11c.fieldc;for(let y=0;y<12;y++)for(let x=0;x<24;x++)input.set([x,y,99],(y*24+x)*3);const before=input.slice();s.field3c68=0;s.field3c6c=0;s.field3c70=20;s.field3c74=20;f.api.build(f.actor);assert.deepEqual(input,before);const pixels=s.field3ecc.field11c.fieldc;let colored=0;for(let i=2;i<pixels.length;i+=3)if(pixels[i]===99)colored++;assert.equal(colored,32);assert.equal(f.heap.stackDiagnostics().frames,0);});

test('unscaled picture draws through original435540 into the owned bitmap surface',()=>{const f=fixture(),s=f.actor.execution;f.api.createBitmap(s.field3d7c,4,4,24);s.field3d7c.field11c.fieldc.fill(101);s.field3c68=0;s.field3c6c=0;s.field3c70=20;s.field3c74=20;f.api.build(f.actor);assert.ok(s.field3ecc.field11c.fieldc.some(n=>n===101));assert.equal(f.heap.stackDiagnostics().frames,0);});

test('a saved camera bitmap keeps its padded rows and orientation when scaled into a Picture Frame',()=>{
 const {heap,world,actor,api}=fixture(),frame=actor.execution;
 const path='C:\\Petz\\PetzPix\\petz0.bmp',filename=new TextEncoder().encode(path+'\0');
 const fs=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz\\PetzPix'],currentDirectory:'C:\\Petz'});
 Object.assign(world,fs.hostServices,{getNativeRuntimeMemory:()=>heap,getShlGlobals:()=>({flag2d:1,flag18:1}),updateInitGasGuage(){}});

 const width=21,height=14,stride=64;
 const color=(x,y)=>Uint8Array.of(5+x*7,11+y*12,73+x+y);
 const photo=world.globalAlloc(0x42,40+height*stride),raw=world.globalLock(photo);
 const header=new DataView(raw.buffer,raw.byteOffset,40);
 raw.fill(0);
 header.setUint32(0,40,true);
 header.setInt32(4,width,true);
 header.setInt32(8,height,true);
 header.setUint16(12,1,true);
 header.setUint16(14,24,true);
 header.setUint32(20,height*stride,true);
 for(let y=0;y<height;y++){
  const row=40+(height-1-y)*stride;
  for(let x=0;x<width;x++)raw.set(color(x,y),row+x*3);
  raw[row+width*3]=0xef;
 }
 world.globalUnlock(photo);
 assert.equal(createNativePhotoDialog(world).writeDib(filename,photo),1);
 world.globalFree(photo);

 assert.equal(createNativeTextureBitmap(world).load(frame.field3d7c,filename,0,1,1),true);
 const dib=frame.field3d7c.field11c;
 assert.deepEqual([dib.field4,dib.field0,dib.field8,dib.fieldc.length],[width,height,24,width*height*3]);
 const source=dib.fieldc.slice();
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const offset=(y*width+x)*3;
  assert.deepEqual(source.subarray(offset,offset+3),color(x,height-1-y),`loaded pixel ${x},${y}`);
 }
 const background=Uint8Array.of(1,2,3),border=Uint8Array.of(4,5,6);
 world.global662cd8.set(background,40*4);
 world.global662cd8.set(border,96*4);
 Object.assign(frame,{field3c68:0,field3c6c:0,field3c70:18,field3c74:16});
 api.build(actor);

 // The 3:2 source fits in 6 by 4 pixels inside the frame's six-pixel inset.
 const output=frame.field3ecc.field11c.fieldc;
 for(let y=0;y<16;y++)for(let x=0;x<18;x++){
  const inPhoto=x>=6&&x<12&&y>=6&&y<10,inBorder=x>=3&&x<15&&y>=3&&y<13;
  const expected=inPhoto?color(Math.floor((x-6)*width/6),Math.floor((y-6)*height/4)):inBorder?border:background;
  const offset=(y*18+x)*3;
  assert.deepEqual(output.subarray(offset,offset+3),expected,`frame pixel ${x},${y}`);
 }
 assert.deepEqual(dib.fieldc,source);
 assert.equal(fs.diagnostics().openFiles,0);
 assert.deepEqual([heap.stackDiagnostics().frames,heap.diagnostics().globalAllocations,heap.diagnostics().globalLocks],[0,0,0]);
});

test('original PICTURE BMP converts through native loader and paints independently checked scaled pixels',context=>{
 const root=new URL('../..',import.meta.url),projectPython=new URL('.venv/Scripts/python.exe',root);
 const python=process.env.PETZ_TEST_PYTHON??(existsSync(projectPython)?fileURLToPath(projectPython):null);
 if(!python){context.skip('Set PETZ_TEST_PYTHON for the original Picture Frame bitmap comparison');return;}
 const result=spawnSync(python,['-c',"from server.petz.import_assets import load_project_assets;from server.petz.native_family_room_toy_resources import native_family_room_toy_resource_packet;p=native_family_room_toy_resource_packet(load_project_assets());print(next(r['encoded'] for m in p['modules'] for r in m['resources'] if r['type']=='BMP' and r['name']=='PICTURE'))"],{cwd:root,encoding:'utf8'});assert.equal(result.status,0,result.error?.message??result.stderr);const source=Uint8Array.from(Buffer.from(result.stdout.trim(),'base64')),f=fixture(),s=f.actor.execution;
 assert.equal(createNativeTextureDib(f.world).load(s.field3d7c.field11c,source,1,1),true);s.field3d7c.fieldc=2;assert.equal(s.field3d7c.field11c.field8,24);const before=s.field3d7c.field11c.fieldc.slice();s.field3c68=0;s.field3c6c=0;s.field3c70=50;s.field3c74=40;f.api.build(f.actor);const output=s.field3ecc.field11c.fieldc;
 for(let y=0;y<26;y++)for(let x=0;x<38;x++){const from=((69-Math.floor(y*70/26))*100+Math.floor(x*100/38))*3,to=((7+y)*50+6+x)*3;assert.deepEqual(output.subarray(to,to+3),before.subarray(from,from+3));}
 assert.deepEqual(s.field3d7c.field11c.fieldc,before);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('indexed DIB scaling remaps original transparency key and retains owned destination bytes',()=>{const f=fixture(),s=f.actor.execution;f.api.createBitmap(s.field3d7c,4,4,8);f.api.createBitmap(s.field3ecc,8,8,8);s.field3ecc.field11c.fieldc.fill(33);f.world.global663388[244]=7;const input=s.field3d7c.field11c.fieldc;for(let i=0;i<16;i++)input[i]=i;f.api.scaled(s.field3d7c,f.api.surface(s.field3ecc),rect(0,0,4,4),255,0);const output=s.field3ecc.field11c.fieldc;for(let y=0;y<4;y++)for(let x=0;x<4;x++){const n=y*4+x;assert.equal(output[(4+y)*8+x],n===7?33:n);}assert.equal(f.heap.stackDiagnostics().frames,0);});

test('corrected24-bit fill covers full width and clips horizontal bytes without touching margins',()=>{const f=fixture(),s=f.actor.execution;f.api.createBitmap(s.field3ecc,7,5,24);const bitmap=s.field3ecc,pixels=bitmap.field11c.fieldc,view=f.api.surface(bitmap);f.world.global662cd8.set([11,22,33,0],40*4);f.api.fill(view,rect(0,0,7,5),40);for(let i=0;i<pixels.length;i+=3)assert.deepEqual(pixels.subarray(i,i+3),Uint8Array.of(11,22,33));pixels.fill(77);f.api.fill(view,rect(2,1,5,4),40);for(let y=0;y<5;y++)for(let x=0;x<7;x++){const expected=x>=2&&x<5&&y>=1&&y<4?[11,22,33]:[77,77,77];assert.deepEqual([...pixels.subarray((y*7+x)*3,(y*7+x+1)*3)],expected);}assert.equal(f.heap.stackDiagnostics().frames,0);});
test('corrected non-DWORD destination stride preserves scaling margins and guard storage',()=>{const f=fixture(),s=f.actor.execution;f.api.createBitmap(s.field3d7c,3,2,24);f.api.createBitmap(s.field3ecc,7,5,24);const input=s.field3d7c.field11c.fieldc;for(let y=0;y<2;y++)for(let x=0;x<3;x++)input.set([x+10,y+20,90],(y*3+x)*3);const output=s.field3ecc.field11c.fieldc;output.fill(66);f.api.scaled(s.field3d7c,f.api.surface(s.field3ecc),rect(1,1,7,5),-1,0);for(let y=0;y<5;y++)for(let x=0;x<7;x++){const inside=x>=1&&y<4,expected=inside?[Math.floor((x-1)/2)+10,Math.floor(y/2)+20,90]:[66,66,66];assert.deepEqual([...output.subarray((y*7+x)*3,(y*7+x+1)*3)],expected);}assert.equal(output.length,105);assert.equal(f.heap.stackDiagnostics().frames,0);});
