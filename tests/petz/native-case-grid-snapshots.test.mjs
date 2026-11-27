// Historical scalar paint oracle retained from native-case-drawing.js before
// guarded rectangle snapshots. This is deliberately independent of the fast path.
// Original complete-module SHA256: bfa62824a7b98071de649c5e918ed524513d7ff2eb34416d191a14481c0c3839
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeCaseConnectedGrid as candidate} from '../../web/petz/native-case-drawing.js';
import {createNativeTextureDrawing} from '../../web/petz/native-texture-drawing.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
function baseline(world){
 const textures=createNativeTextureDrawing(world);
 function paint(destination,clip,cells,fill,edge){
  if(!cells.length)return;
  const origin=textures.origin(destination,{}),bounds=textures.rectangle(destination,{}),stride=textures.stride(destination);
  if(textures.bitDepth(destination)!==24)throw Error('Case connected grid requires a native 24-bit surface.');
  const width=bounds.field8-bounds.field0,height=bounds.fieldc-bounds.field4,pixels=textures.lock(destination);
  const put=(x,y,color)=>{if(x<clip.field0||x>=clip.field8||y<clip.field4||y>=clip.fieldc)return;const col=x+origin.field0,row=height-y-origin.field4-1;if(col<0||col>=width||row<0||row>=height)return;const at=row*stride+col*3;pixels[at]=color[0];pixels[at+1]=color[1];pixels[at+2]=color[2];};
  try{
   // Remove both old edge pixels, including rounded corners and the short
   // normal frame's bottom gap. Each shared boundary is then drawn once.
   for(const c of cells)for(let y=c.field4;y<c.fieldc;y++)for(let x=c.field0;x<c.field8;x++)if(x<c.field0+2||x>=c.field8-2||y<c.field4+2||y>=c.fieldc-2)put(x,y,fill);
   for(const c of cells){for(let x=c.field0;x<c.field8;x++)put(x,c.field4,edge);for(let y=c.field4;y<c.fieldc;y++)put(c.field0,y,edge);}
   const left=Math.min(...cells.map(c=>c.field0)),top=Math.min(...cells.map(c=>c.field4)),right=Math.max(...cells.map(c=>c.field8)),bottom=Math.max(...cells.map(c=>c.fieldc));
   for(let x=left;x<right;x++)put(x,bottom-1,edge);
   for(let y=top;y<bottom;y++)put(right-1,y,edge);
  }finally{textures.unlock(destination);}
 }
 return {paint};
}
function fixture(spec,mode){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=n=>heap.hostServices.allocateNativePetConstruction(n),pixels=alloc(32*24*3);pixels.set(Uint8Array.from({length:pixels.length},(_,i)=>(i*31+spec.seed)&255));
 const native=(v)=>{const b=alloc(16),r=createNativeHeapRecordViews(heap,b).record(0,16);Object.assign(r,v);return r;};
 const rect=a=>Object.fromEntries(['field0','field4','field8','fieldc'].map((k,i)=>[k,a[i]]));
 const clip=mode==='alias'?Object.assign(createNativeHeapRecordViews(heap,pixels).record(0,16),rect(spec.clip)):mode==='plain'?rect(spec.clip):native(rect(spec.clip)),cells=spec.cells.map(a=>mode==='plain'?rect(a):native(rect(a))),origin=mode==='plain'?{field0:spec.origin[0],field4:spec.origin[1]}:native({field0:spec.origin[0],field4:spec.origin[1]});
 const log=[],fill=[1,2,3],edge=[4,5,6];
 const world={getNativeTextureOrigin:()=>origin,getNativeTextureRectangle:()=>rect([0,0,32,24]),getNativeTextureStride:()=>mode==='stride'?{valueOf(){log.push('stride-read');clip.field0=1;return 96;}}:96,getNativeTextureBitDepth:()=>24,lockNativeTexturePixels:()=>{log.push('lock');if(mode==='lock-mutate')clip.field0=12;return pixels;},unlockNativeTexturePixels:()=>{log.push('unlock');if(mode==='unlock-error')throw Error('unlock failure');}};
 if(mode==='getter'){let n=0;Object.defineProperty(clip,'field0',{get(){log.push('clip-read');return ++n%2;}});}
 if(mode==='shared-getter'){cells[1]=cells[0];let n=0;Object.defineProperty(clip,'field0',{get(){log.push('shared-read');cells[0].field8=10+(++n%2);return 0;}});}
 if(mode==='color'){Object.defineProperty(fill,0,{get(){log.push('color-read');return 7;}});}
 if(mode==='freed')heap.hostServices.freeNativePetConstruction(clip.backing);
 return{world,pixels,clip,cells,fill,edge,log};
}
function compare(spec,mode='native'){
 const outcomes=[baseline,candidate].map(factory=>{const f=fixture(spec,mode);let error=null;try{factory(f.world).paint({},f.clip,f.cells,f.fill,f.edge);}catch(e){error=e.message;}return{pixels:Array.from(f.pixels),log:f.log,error};});assert.deepEqual(outcomes[1],outcomes[0],JSON.stringify({spec,mode}));return outcomes[0];
}
test('seeded canonical heap and plain rectangles preserve every pixel and unlock',()=>{
 let seed=0x5eed;const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
 for(let i=0;i<250;i++){const cells=Array.from({length:1+rand(8)},()=>{const x=rand(45)-10,y=rand(35)-8;return[x,y,x+rand(25),y+rand(24)];}),spec={seed,origin:[rand(11)-5,rand(11)-5],clip:[rand(15)-5,rand(12)-4,15+rand(25),12+rand(20)],cells};compare(spec);compare(spec,'plain');}
});
test('foreign getters/colors fallback preserve read order and errors',()=>{const spec={seed:1,origin:[-2,3],clip:[0,0,32,24],cells:[[1,1,12,14],[3,3,6,5],[4,2,4,6]]};for(const mode of ['getter','color','freed','lock-mutate','unlock-error','stride','shared-getter'])compare(spec,mode);});


test('pixel-backed clip retains scalar read/write behavior',()=>{compare({seed:2,origin:[0,0],clip:[0,0,32,24],cells:[[0,0,32,24]]},'alias');});

test('Case grid border paint snapshots fields without generating property-entry arrays',()=>{
 const spec={seed:3,origin:[0,0],clip:[0,0,32,24],cells:[[0,0,32,24],[1,1,2,20],[2,4,4,22],[4,2,7,18]]};
 const expected=compare(spec,'plain'),f=fixture(spec,'plain'),grid=candidate(f.world);
 const bounds=f.world.getNativeTextureRectangle();f.world.getNativeTextureRectangle=()=>bounds;
 const fromEntries=Object.fromEntries;let calls=0;
 try{
  Object.fromEntries=function(entries){calls++;return fromEntries(entries);};
  grid.paint({},f.clip,f.cells,f.fill,f.edge);
 }finally{Object.fromEntries=fromEntries;}
 assert.equal(calls,0);assert.deepEqual([...f.pixels],expected.pixels);
 compare({...spec,cells:[[1.5,1.5,17.25,15.75],[8,4.5,22,20.5]]},'plain');
});
