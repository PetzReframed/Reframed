// Replays published clip geometry with synthetic BGR pixels through before/after/take.
// node tests/petz/bench_motion_capture_rows.mjs path/to/worker-motion-volume.json
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {nativeWasmKernelsLoaded} from '../../web/petz/native-wasm-kernels.js';
import {createBrowserBitmapDescription} from '../../web/petz/browser-bitmap-description.js';

const motion=new URL('../../web/petz/browser-frame-motion.js',import.meta.url);
export async function variants(countRows=false){
 assert.ok(await nativeWasmKernelsLoaded);
 const source=(await readFile(motion,'utf8')).replace(/from '([.][^']+)'/g,(_,p)=>"from '"+new URL(p,motion).href+"'");
 const flag='const keep=wasm===nativeWasmKernels&&isBrowserBitmapDescription(info)?p:null;';
 const signal='?saved.views:null;';
 assert.ok(source.includes(flag)&&source.includes(signal));
 const counted=countRows?source.replace(signal,signal+'if(views)globalThis.motionTestRows+=views.length;'):source;
 return Promise.all([counted.replace(flag,'const keep=null;'),counted].map(async s=>
  (await import('data:text/javascript;base64,'+Buffer.from(s).toString('base64'))).createBrowserFrameMotionCapture));
}
export function fixture(create,width,height,topDown,change=null,wrapInfo=info=>info){
 const stride=(width*3+3)&~3,size=stride*height,bitmap={},canvas={},actors=[];
 const descriptor=wrapInfo(createBrowserBitmapDescription(width,height,24,stride,topDown,'dib',0));
 let info=descriptor,pixels=new Uint8Array(new ArrayBuffer(size+16),3,size);
 const origin={x:0,y:0},scratch=new Uint8Array(16);
 const capture=create({surface:{describeBitmap:()=>info,bitmapForSurface:()=>bitmap,bitmapPixels:()=>pixels,
  bitmapOriginForSurface:()=>origin}});
 capture.display(canvas,{source:bitmap,sourceX:0,sourceY:0,x:0,y:0});
 return (layers,tick)=>{
  let ms=0;
  for(const {rect:[left,top,right,bottom],z} of layers){
   const actor=actors[z]??={},rect={field0:left,field4:top,field8:right,fieldc:bottom};
   const bounds={...rect,field0:left+(tick%2),field8:right+(tick%2)};
   const start=performance.now();
   capture.before(actor,bitmap,rect,scratch)?.();
   ms+=performance.now()-start;
   if(change)({info,pixels}=change(info,pixels,size));
   for(let y=Math.max(0,top);y<Math.min(bottom,height);y++){
    const at=(topDown?y:height-1-y)*stride;
    for(let x=Math.max(left,0)+(y-top)%3;x<Math.min(right,width);x+=3)pixels[at+x*3]=1+((tick+z)%254);
   }
   const end=performance.now();
   capture.after(actor,bitmap,rect,bounds);
   ms+=performance.now()-end;
  }
  return {ms,patch:capture.take(canvas)};
 };
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const {patches}=JSON.parse(await readFile(process.argv[2],'utf8'));
 assert.ok(patches.length>0&&patches.length<=24);
 const rects=patches.flatMap(p=>[p.viewport,...p.layers.map(l=>l.rect)]);
 const left=Math.min(...rects.map(r=>r[0])),top=Math.min(...rects.map(r=>r[1]));
 const w=Math.max(...rects.map(r=>r[2]))-left,h=Math.max(...rects.map(r=>r[3]))-top;
 const frames=patches.map(({layers})=>layers.map(({rect:[x,y,r,b],z})=>({z,rect:[x-left,y-top,r-left,b-top]})));
 const versions=await variants();
 for(const topDown of [true,false]){
 const timings=[[],[]];
 for(let round=0;round<14;round++){
  const runs=versions.map(v=>fixture(v,w,h,topDown)),times=[0,0];
  for(let tick=0;tick<frames.length;tick++){
   const results=[];
   for(const i of (round%2?[1,0]:[0,1])){
    const {patch,ms}=runs[i](frames[tick],tick);
    results[i]=patch;times[i]+=ms;
   }
   assert.deepEqual(results[1],results[0]);
  }
  if(round>=4)times.forEach((t,i)=>timings[i].push(t));
 }
 const median=a=>{const s=[...a].sort((a,b)=>a-b),mid=s.length/2;return (s[mid-1]+s[mid])/2;};
 globalThis.motionTestRows=0;
 const [,counted]=await variants(true),counter=fixture(counted,w,h,topDown);
 frames.forEach((layers,tick)=>counter(layers,tick));
 console.log({topDown,frames:frames.length,avoidedRowViews:globalThis.motionTestRows,baselineMedianMs:median(timings[0]),
  reuseMedianMs:median(timings[1]),pairedMedianDeltaMs:median(timings[1].map((n,i)=>n-timings[0][i])),samplesMs:timings});
 }
}
