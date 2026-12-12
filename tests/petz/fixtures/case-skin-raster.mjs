import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createNativeRuntimeMemory} from '../../../web/shared/native-runtime-memory.js';
import {createNativeFilmstripLoading,initializeNativeFilmstripCache} from '../../../web/petz/native-filmstrip-loading.js';
import {createNativeCaseResourcesFromPayload} from '../../../web/petz/native-case-resources.js';
import {createBrowserReadonlyFilePlatform} from '../../../web/petz/browser-readonly-file-platform.js';
import {createNativeCaseSkinLoading} from '../../../web/petz/native-case-skin-loading.js';

function authoredRaster(){
 const width=800,height=600,bmp=Buffer.alloc(54+width*height*3),palette=Buffer.alloc(1024);
 bmp.write('BM');bmp.writeUInt32LE(bmp.length,2);bmp.writeUInt32LE(54,10);bmp.writeUInt32LE(40,14);
 bmp.writeInt32LE(width,18);bmp.writeInt32LE(height,22);bmp.writeUInt16LE(1,26);bmp.writeUInt16LE(24,28);
 palette.set([255,0,255],253*4);
 const ochre=[20,160,232],blue=[180,70,12],edge=[210,200,180];
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const inSmall=x>=47&&x<132&&y>=368&&y<438;
  const inLarge=x>=296&&x<381&&y>=109&&y<178;
  let color=ochre;
  if(inSmall||inLarge){
   const dx=x-(inSmall?47:296),dy=y-(inSmall?368:109);
   color=dx%22===0||dy%23===0?edge:blue;
  }else if(x>=600){
   // The small door and buttons include ordinary colors, black and palette key 253.
   color=(x+y)%7===0?[0,0,0]:(x+2*y)%11===0?[255,0,255]:[x&255,y&255,(x+y)&255];
  }
  bmp.set(color,54+((height-1-y)*width+x)*3);
 }
 return {bmp:new Uint8Array(bmp.buffer,bmp.byteOffset,bmp.byteLength),palette};
}

async function retailRaster(){
 const root=fileURLToPath(new URL('../../..',import.meta.url));
 const python=process.env.PETZ_TEST_PYTHON || (process.platform==='win32'?`${root}/.venv/Scripts/python.exe`:'python3');
 const script='import json;from server.petz.import_assets import load_project_assets;from server.petz.native_case_resources import native_case_resource_packet;from server.petz.native_palette_resources import native_palette_sources;a=load_project_assets();print(json.dumps(dict(case=native_case_resource_packet(a),palette=native_palette_sources(a))))';
 const result=spawnSync(python,['-c',script],{cwd:root,encoding:'utf8',maxBuffer:5*1024*1024});
 assert.equal(result.status,0,result.error?.message || result.stderr);
 const packets=JSON.parse(result.stdout),resources=await createNativeCaseResourcesFromPayload({payload:packets.case});
 return {bmp:resources.getFileBytes('Skinz/Default.bmp'),palette:Buffer.from(packets.palette.resources.find(x=>x.kind==='BMP').encoded,'base64').subarray(54,1078)};
}

let raster;
export function caseSkinRaster(){
 return raster??=process.env.PETZ_VERIFY_RETAIL==='1'?retailRaster():authoredRaster();
}
export async function setupCaseSkin(raster=caseSkinRaster(),path='C:\\Petz\\Skinz\\Default.bmp'){
 const {bmp,palette}=await raster,heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const files=createBrowserReadonlyFilePlatform({files:[{path,bytes:bmp}]});
 let progress=0;
 const world={...heap.hostServices,...files.hostServices,getShlGlobals:()=>({flag18:1,field38:'C:\\Petz'}),
  updateInitGasGuage(){progress++;},getNativeBitmapDibPalette:()=>palette,
  getNativeCaseSkinLoadingStackBytes:n=>new Uint8Array(n),getNativeCaseSkinFrameStackBytes:n=>new Uint8Array(n)};
 initializeNativeFilmstripCache(world,heap);
 const strip=createNativeFilmstripLoading(world).construct(world.allocateNativePetConstruction(0x150),null);
 return {heap,world,strip,files,bmp,progress:()=>progress,api:createNativeCaseSkinLoading(world)};
}
