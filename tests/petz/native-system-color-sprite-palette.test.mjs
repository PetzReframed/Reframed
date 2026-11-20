import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {createBrowserPalettePlatform,installBrowserPalettePlatform,WINDOWS_SYSTEM_COLORS} from '../../web/shared/browser-palette-platform.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativePaletteState,createNativePaletteGlobals} from '../../web/petz/native-palette-state.js';
import {createNativeTextureSpritePixels} from '../../web/petz/native-texture-sprite-pixels.js';
import {createNativeTextureDibDrawing} from '../../web/petz/native-texture-dib-drawing.js';

// XAbstractDraw::CreatePetzPalette (450320) on a truecolor display writes
// GetSysColor(0..19) into palette entries 8, 9, 229-243, 246, 247 and 255,
// then COLOR_HIGHLIGHT into 243 and COLOR_MENU into 231. Sprite runs (43a970)
// and 8-bit bitmaps (439e90) read those entries. The art uses index 9
// (COLOR_BACKGROUND) on the balloons and 36 other toy, garment and scene-prop
// sprites. The reference values are GetSysColor as measured on Windows 11.
const MEASURED_WINDOWS=[0xc8c8c8,0x984e00,0xd1b499,0xdbcdbf,0xf0f0f0,0xffffff,0x646464,0,0,0,0xb4b4b4,0xfcf7f4,0xababab,0xd77800,0xffffff,0xf0f0f0,0xa0a0a0,0x6d6d6d,0,0];
// What the page used before: Edge's CSS system colors, which Chromium maps to
// modern values (Background, Scrollbar, captions, Menu and AppWorkspace white).
const EDGE_CSS=[0xffffff,0xffffff,0xffffff,0xffffff,0xffffff,0xffffff,0,0,0,0,0,0,0xffffff,0xd77800,0xffffff,0xf0f0f0,0xf0f0f0,0x6d6d6d,0,0x808080];
const SYSTEM=[8,9,229,230,231,232,233,234,235,236,237,238,239,240,241,242,243,246,247,255];
const game=process.env.PETZ_GAME_DIR,root=new URL('../..',import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1');
const python=process.env.PETZ_TEST_PYTHON??`${root}/.venv/${process.platform==='win32'?'Scripts/python.exe':'bin/python'}`;

function resources(){
 const script=String.raw`
import json,os
from pathlib import Path
from server.petz.assets import PeFile
game=Path(os.environ['PETZ_GAME_DIR']);r=game/'Resource'
files=[*sorted(r.glob('Toyz/*.toy')),*sorted(r.glob('Clothes/*.clo')),*sorted(r.glob('Area/*.env')),*sorted(r.glob('Dogz/*.dog')),*sorted(r.glob('Catz/*.cat')),*sorted(r.glob('*.dll')),game/'Petz 5.exe']
out=[]
for f in files:
 for x in PeFile(f).resources:
  if x.kind in('SPR','BMP'):out.append({'file':str(f),'module':str(f.relative_to(game)).replace(os.sep,'/'),'kind':x.kind,'name':x.name,'offset':x.offset,'size':x.size})
print(json.dumps(out))`;
 const run=spawnSync(python,['-c',script],{encoding:'utf8',cwd:root,env:{...process.env,PYTHONPATH:root},maxBuffer:64*1024*1024});
 assert.equal(run.status,0,run.stderr);return JSON.parse(run.stdout);
}
function applicationPalette(source,colors){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),surface=createBrowserSurfacePlatform(heap),world={...heap.hostServices,...surface.hostServices},window={},shell={field298:0},globals=createNativePaletteGlobals();
 surface.bindWindow(window,{canvas:{width:10,height:10},createImageData(){},putImageData(){}});surface.setDesktopWindow(window);
 installBrowserPalettePlatform(world,createBrowserPalettePlatform({surface,systemColors:colors}));
 Object.assign(world,{getShlGlobals:()=>shell,getNativeApplicationPaletteSource:(path,mode)=>{assert.equal(path,'\\Art\\palette.bmp');assert.equal(mode,'rb');return source;}});
 assert.equal(createNativePaletteState(world,globals).ensurePalette(),null);assert.equal(shell.field298,24);
 return globals.global662cd8.slice(0,1024);
}
// The reference rule, written from 450320: RGBQUAD bytes (blue, green, red, 0).
function referencePalette(source,colors){
 const p=new Uint8Array(source.subarray(54,1078)),color=(i,c)=>p.set([(c>>>16)&255,(c>>>8)&255,c&255],i*4);
 color(0,0);color(255,0xffffff);SYSTEM.forEach((index,i)=>color(index,colors[i]));color(243,colors[13]);color(231,colors[4]);return p;
}
const views=(pixels,width,height,palette)=>({lock:()=>pixels,unlock:()=>{},stride:()=>width*3,bitDepth:()=>24,origin:(_s,o)=>Object.assign(o,{field0:0,field4:0}),rectangle:(_s,o)=>Object.assign(o,{field0:0,field4:0,field8:width,fieldc:height}),palette:()=>palette});
const FILL=[23,17,13];
function sequences(bytes){
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.length),count=d.getUint32(0,true),base=4+count*4,out=[];
 for(let i=0;i<count;i++){
  const start=base+d.getUint32(4+i*4,true),length=bytes[start],name=String.fromCharCode(...bytes.subarray(start+1,start+1+length));
  const flags=d.getUint32(start+length+2,true),frames=d.getUint32(start+length+6,true),records=start+length+10;
  out.push({name,flags,frames,descriptors:bytes.subarray(records,records+frames*24),payload:bytes.subarray(records+frames*24+4)});
 }
 return out;
}
// Indices of one frame, row-major from the top; null is a skipped pixel.
function frameIndices(payload,descriptor,mode){
 const width=descriptor.getUint16(10,true),height=descriptor.getUint16(8,true),start=descriptor.getUint32(12,true),length=new DataView(payload.buffer,payload.byteOffset+start,4).getUint32(0,true);
 const out=new Array(width*height).fill(null);let at=start+4,written=0;
 while(at<start+length){
  const control=payload[at++],count=(control&127)||128;
  assert.ok(written%width+count<=width,'a run stays within its row');
  if(mode===1){if(!(control&128))for(let i=0;i<count;i++)out[written+i]=payload[at++];}
  else if(control&128){const index=payload[at++];if(index!==253)out.fill(index,written,written+count);}
  else for(let i=0;i<count;i++){const index=payload[at++];if(index!==253)out[written+i]=index;}
  written+=count;
 }
 assert.equal(written,width*height,'runs fill their frame');return{width,height,indices:out};
}
function packedBitmap(bytes){
 const at=bytes[0]===0x42&&bytes[1]===0x4d?14:0,d=new DataView(bytes.buffer,bytes.byteOffset+at,bytes.length-at);
 if(d.getUint16(14,true)!==8||d.getUint32(16,true)!==0)return null;
 const width=d.getInt32(4,true),height=Math.abs(d.getInt32(8,true)),colors=d.getUint32(32,true)||256,start=at+d.getUint32(0,true)+colors*4,stride=(width+3)&~3,pixels=new Uint8Array(width*height);
 for(let y=0;y<height;y++)pixels.set(bytes.subarray(start+y*stride,start+y*stride+width),y*width);return{width,height,pixels};
}

test('the page palette is 450320 with Windows GetSysColor, not Edge CSS colors',{skip:!game},()=>{
 const exe=readFileSync(`${game}/Petz 5.exe`),palette=resources().find(r=>r.module==='Petz 5.exe'&&r.kind==='BMP'&&r.name==='PALETTE'),source=exe.subarray(palette.offset,palette.offset+palette.size);
 assert.deepEqual([...WINDOWS_SYSTEM_COLORS],MEASURED_WINDOWS);
 const reference=referencePalette(source,MEASURED_WINDOWS);
 assert.deepEqual(applicationPalette(source,WINDOWS_SYSTEM_COLORS),reference);
 const before=applicationPalette(source,EDGE_CSS),differ=[];for(let i=0;i<256;i++)if(before[i*4]!==reference[i*4]||before[i*4+1]!==reference[i*4+1]||before[i*4+2]!==reference[i*4+2])differ.push(i);
 assert.deepEqual(differ,[8,9,229,230,231,233,237,238,239,255]);
 assert.deepEqual([...before.subarray(36,39)],[255,255,255]);assert.deepEqual([...reference.subarray(36,39)],[152,78,0]); //index 9: white before, COLOR_BACKGROUND (0,78,152) in the original
});

test('every original sprite frame and 8-bit bitmap is drawn with the original palette rule',{skip:!game},()=>{
 const list=resources(),files=new Map(),bytes=r=>{if(!files.has(r.file))files.set(r.file,readFileSync(r.file));return files.get(r.file).subarray(r.offset,r.offset+r.size);};
 const palette=list.find(r=>r.module==='Petz 5.exe'&&r.kind==='BMP'&&r.name==='PALETTE'),source=bytes(palette);
 const reference=referencePalette(source,MEASURED_WINDOWS),live=applicationPalette(source,WINDOWS_SYSTEM_COLORS),before=applicationPalette(source,EDGE_CSS);
 const changed=new Set();for(let i=0;i<256;i++)if(before[i*4]!==reference[i*4]||before[i*4+1]!==reference[i*4+1]||before[i*4+2]!==reference[i*4+2])changed.add(i);
 const affected={},totals={frames:0,pixels:0,bitmaps:0,bitmapPixels:0};
 const note=(r,index)=>{if(!changed.has(index))return;const key=`${r.module} ${r.kind}:${r.name}`;affected[key]??={};affected[key][index]=(affected[key][index]??0)+1;};
 for(const r of list){
  if(r.kind==='SPR'){
   let all;try{all=sequences(bytes(r));}catch{continue;}
   for(const s of all){
    if(s.flags!==8||s.frames>4096)continue; //flags 32 sequences are modes 2/3: direct BGR, no palette
    const sprite={field8:s.payload,field18:s.descriptors,field1c:s.frames};
    for(let frame=0;frame<s.frames;frame++){
     const descriptor=new DataView(s.descriptors.buffer,s.descriptors.byteOffset+frame*24,24),mode=descriptor.getUint32(20,true);
     if(mode!==1&&mode!==4)continue;
     const {width,height,indices}=frameIndices(s.payload,descriptor,mode);if(!width||!height)continue;
     const w=width+2,h=height+2,pixels=new Uint8Array(w*h*3);for(let i=0;i<pixels.length;i+=3)pixels.set(FILL,i);
     assert.equal(createNativeTextureSpritePixels({},views(pixels,w,h,live)).blit(sprite,frame,{},{field0:1,field4:1,field8:width+1,fieldc:height+1},null),true);
     for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const index=indices[y*width+x],at=((height-y)*w+x+1)*3,want=index===null?FILL:reference.subarray(index*4,index*4+3);
      if(pixels[at]!==want[0]||pixels[at+1]!==want[1]||pixels[at+2]!==want[2])assert.fail(`${r.module} ${r.name} ${s.name}[${frame}] (${x},${y}) index ${index}: ${[...pixels.subarray(at,at+3)]} != ${[...want]}`);
      if(index!==null)note(r,index);
     }
     totals.frames++;totals.pixels+=width*height;
    }
   }
  }else{
   const bitmap=packedBitmap(bytes(r));if(!bitmap)continue;
   const {width,height}=bitmap,pixels=new Uint8Array(width*height*3);for(let i=0;i<pixels.length;i+=3)pixels.set(FILL,i);
   const dib={field4:width,field0:height,field8:8,fieldc:bitmap.pixels,field20:1};
   assert.equal(createNativeTextureDibDrawing({getNativeBitmapDibPalette:()=>live},views(pixels,width,height,live)).blitDib(dib,{},null,null),true);
   for(let i=0;i<width*height;i++){
    const index=bitmap.pixels[i],want=index===250?FILL:reference.subarray(index*4,index*4+3);
    if(pixels[i*3]!==want[0]||pixels[i*3+1]!==want[1]||pixels[i*3+2]!==want[2])assert.fail(`${r.module} ${r.name} pixel ${i} index ${index}`);
    if(index!==250)note(r,index);
   }
   totals.bitmaps++;totals.bitmapPixels+=width*height;
  }
 }
 // Items whose pixels were wrong before (Edge CSS system colors) and now follow the rule.
 const sprites=Object.keys(affected).filter(k=>k.includes(' SPR:')),bitmaps=Object.keys(affected).filter(k=>k.includes(' BMP:'));
 const count=keys=>keys.reduce((n,k)=>n+Object.values(affected[k]).reduce((a,b)=>a+b,0),0);
 if(process.env.PETZ_PALETTE_AUDIT)console.log(JSON.stringify({totals,affected},null,1));
 assert.ok(sprites.every(k=>Object.keys(affected[k]).join()==='9'),'sprites differ only at COLOR_BACKGROUND');
 assert.deepEqual([...new Set(sprites.map(k=>k.split(' SPR:')[0]))].length,37);
 assert.equal(count(sprites),53129);
 for(const balloon of ['Red','Green','Blue'])assert.ok(sprites.some(k=>k.startsWith(`Resource/Toyz/${balloon} Balloon.toy SPR:`)),balloon);
 assert.equal(bitmaps.length>0,true);
 console.log(JSON.stringify({totals,affectedSprites:sprites.length,affectedSpritePixels:count(sprites),affectedBitmaps:bitmaps.length,affectedBitmapPixels:count(bitmaps)}));
});
