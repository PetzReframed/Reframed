import test from 'node:test';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';import {fileURLToPath} from 'node:url';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeFilmstripLoading,initializeNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeCaseResourcesFromPayload} from '../../web/petz/native-case-resources.js';
import {createBrowserReadonlyFilePlatform} from '../../web/petz/browser-readonly-file-platform.js';
import {createNativeCaseSkinLoading} from '../../web/petz/native-case-skin-loading.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';
const root=fileURLToPath(new URL('../..',import.meta.url)),r=spawnSync(`${root}/.venv/Scripts/python.exe`,['-c','import json;from server.petz.import_assets import load_project_assets;from server.petz.native_case_resources import native_case_resource_packet;from server.petz.native_palette_resources import native_palette_sources;a=load_project_assets();print(json.dumps(dict(case=native_case_resource_packet(a),palette=native_palette_sources(a))))'],{cwd:root,encoding:'utf8',maxBuffer:5*1024*1024});assert.equal(r.status,0,r.stderr);const packets=JSON.parse(r.stdout);
async function setup(){const resources=await createNativeCaseResourcesFromPayload({payload:packets.case}),bmp=resources.getFileBytes('Skinz/Default.bmp'),files=createBrowserReadonlyFilePlatform({files:[{path:'C:\\Petz\\Skinz\\Default.bmp',bytes:bmp}]}),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),palette=Buffer.from(packets.palette.resources.find(x=>x.kind==='BMP').encoded,'base64').subarray(54,1078);let progress=0;const world={...heap.hostServices,...files.hostServices,getShlGlobals:()=>({flag18:1,field38:'C:\\Petz'}),updateInitGasGuage(){progress++;},getNativeBitmapDibPalette:()=>palette,getNativeCaseSkinLoadingStackBytes:n=>new Uint8Array(n),getNativeCaseSkinFrameStackBytes:n=>new Uint8Array(n)};initializeNativeFilmstripCache(world,heap);const strip=createNativeFilmstripLoading(world).construct(world.allocateNativePetConstruction(0x150),null);return{heap,world,strip,files,bmp,progress:()=>progress,api:createNativeCaseSkinLoading(world)};}

import {createNativeCaseConstruction} from '../../web/petz/native-case-construction.js';
import {createNativeCaseGeometry} from '../../web/petz/native-case-geometry.js';
import {createNativeCaseDrawing} from '../../web/petz/native-case-drawing.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
for(const size of [0,1])test('actual skin leaves no old blue strip below the joined bottom border; size '+size,async()=>{
  const f=await setup();f.api.load(f.strip,'\\Skinz\\default.bmp');
  const w=f.world,width=400,height=300,pixels=new Uint8Array(width*height*3),surface={};
  Object.assign(w,{nextRandom:()=>0,getNativeCaseGeometryStackBytes:n=>new Uint8Array(n),getNativeCaseDrawingStackBytes:(_a,n)=>new Uint8Array(n),getNativeTextureOrigin:(_s,o)=>Object.assign(o,{field0:0,field4:0}),getNativeTextureRectangle:(_s,o)=>Object.assign(o,{field0:0,field4:0,field8:width,fieldc:height}),getNativeTextureStride:()=>width*3,getNativeTextureBitDepth:()=>24,lockNativeTexturePixels:()=>pixels,unlockNativeTexturePixels(){},castNativeTextureSpriteSurface:s=>s,global6626a8:null,getPaletteEntries(){},translateNativeCaseLabel47b0a0(){},measureNativeCaseText4405d0:(_s,o)=>Object.assign(o,{field0:0,field4:0,field8:1,fieldc:1}),drawNativeCaseText440040(){}});
  const a=createNativeCaseConstruction(w).construct(w.allocateNativePetConstruction(0x43bc)),s=a.execution,v=createNativeHeapRecordViews(f.heap,a),frames=createNativeFilmstripFrames(w);
  s.field3c24=f.strip;s.field3c60=size;f.strip.field112=frames.find(f.strip,size?'SizeBA':'SizeAA');
  const source=frames.rectangle(f.strip,{},f.strip.field112),bounds=v.record(0x140,16);
  Object.assign(bounds,{field0:20,field4:20,field8:20+source.field8-source.field0,fieldc:20+source.fieldc-source.field4});
  s.field3dc4=null;s.field3678=null;s.field3e10=0;s.field3e00=0;s.field3dcc=0;s.field3430.flag8=0;s.flag43a8=0;
  createNativeCaseGeometry(w).update(a,1);
  for(let i=0;i<10;i++)s['flag'+(0x3e30+i).toString(16)]=[0,1,2,3,5,6].includes(i)?1:0;
  createNativeCaseDrawing(w).draw(a,bounds,bounds,surface,0);
  const bottom=v.record(0x3c84,16).fieldc,read=(x,y)=>Array.from(pixels.subarray(((height-1-y)*width+x)*3,((height-1-y)*width+x)*3+3));
  const yellow=read(70,134);
  for(let y=bottom;y<bottom+4;y++)for(let x=30;x<138;x++)assert.deepEqual(read(x,y),yellow,'old row strip or unintended paint below border at '+x+','+y);
  const full=pixels.slice();
  createNativeCaseDrawing(w).draw(a,{field0:31,field4:70,field8:35,fieldc:74},bounds,surface,0);
  assert.deepEqual(pixels,full,'partial native body repaint restores identical joined grid and leaves lower body unchanged');
  // The normal body bakes its blue panel from row 44; the open body from row 45. Nothing of it may show over the block.
  const top=v.record(0x3ca4,16).field4,left=v.record(0x3ca4,16).field0,right=v.record(0x3cc4,16).field8,edge=read(left,top);
  for(let x=left;x<right;x++){assert.deepEqual(read(x,top),edge,'joined top border at '+x);for(let y=top-4;y<top;y++){const[blue,,red]=read(x,y);assert.ok(red>blue+60,'old panel row above border at '+x+','+y);}}
  assert.equal(top-bounds.field4,44);
  // Occupied selector rows are two joined cells: icon and editable pet label.
  // Exercise the real skin/raster path, not a hand-built grid input.
  w.invokeNativeCaseButtonTargetVirtual=()=>0;
  for(let i=0;i<2;i++){
   const pet=w.allocateNativePetConstruction(0x3800);pet.field4b64={flag5bbb0:i};
   f.heap.bytes(pet,0x3696,5).set([80,101,116,48+i,0]);f.heap.writePointer(a,0x3da4+i*16,pet);
  }
  createNativeCaseGeometry(w).update(a,1);
  createNativeCaseDrawing(w).draw(a,bounds,bounds,surface,0);
  for(let i=0;i<2;i++){
   const row=v.record(0x3c74+i*16,16),icon=v.record(0x3c74+(i+8)*16,16);
   assert.equal(icon.field8,row.field0,'icon and label cells meet');
   for(let y=row.field4;y<row.fieldc;y++)assert.deepEqual(read(row.field0,y),edge,'continuous icon/name divider '+size+' row '+i+' y '+y);
   for(let x=icon.field0;x<row.field8;x++)assert.deepEqual(read(x,row.field4),edge,'joined selector top '+x);
  }
  const occupied=pixels.slice();
  createNativeCaseDrawing(w).draw(a,{field0:left+20,field4:top+25,field8:left+24,fieldc:top+28},bounds,surface,0);
  assert.deepEqual(pixels,occupied,'dirty subrect retains complete occupied selector borders');
});
