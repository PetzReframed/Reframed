// Compare capture and publication with the same narrow, overlapping paint clips.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {performance} from 'node:perf_hooks';
import {fileURLToPath} from 'node:url';
import {createBrowserFrameMotionCapture as current} from '../../web/petz/browser-frame-motion.js';
import {nativeWasmKernelsLoaded} from '../../web/petz/native-wasm-kernels.js';

assert.ok(await nativeWasmKernelsLoaded, 'the comparison needs the native pixel kernels');
const file='web/petz/browser-frame-motion.js',root=new URL('../../',import.meta.url);
const revision=process.argv[2]??'HEAD';
const source=execFileSync('git',['show',revision+':'+file],{cwd:fileURLToPath(root),encoding:'utf8'});
const imported=source.replace(/from '([^']+)'/g,(_,path)=>'from '+JSON.stringify(new URL(path,new URL(file,root)).href));
const {createBrowserFrameMotionCapture:previous}=await import('data:text/javascript;base64,'+Buffer.from(imported).toString('base64'));

function capture(make,w,h,topDown){
 const width=142,height=94,stride=width*3+2;
 const pixels=new Uint8Array(stride*height),canvas={},bitmap={},actors=Array.from({length:124},()=>({}));
 const info={width,height,topDown,stride,bitsPerPixel:24};
 const surface={describeBitmap:()=>info,bitmapForSurface:()=>bitmap,bitmapPixels:()=>pixels,bitmapOriginForSurface:()=>({x:0,y:0})};
 const motion=make({surface});
 motion.display(canvas,{source:bitmap,sourceX:0,sourceY:0,x:0,y:0});
 return tick=>{
  for(const [i,actor] of actors.entries()){
   // Include coincident clips, static foreground occluders and unchanged clips.
   const j=i%31===0?i-1:i,shift=i%7===0?0:tick%4;
   const left=4+Math.abs(j*13)%110+shift,top=5+Math.abs(j*3)%58+shift;
   const rect={field0:left,field4:top,field8:left+w,fieldc:top+h};
   motion.before(actor,bitmap,rect);
   for(let y=0;y<h;y++)for(let x=0;x<w;x++)if((x+y+i+tick)%4!==0){
    const offset=(topDown?top+y:height-1-top-y)*stride+(left+x)*3;
    pixels[offset]=(tick*11+i)&255;
    pixels[offset+1]=(tick+i*3)&255;
   }
   motion.after(actor,bitmap,rect,rect);
  }
  return motion.take(canvas);
 };
}
const median=a=>a.slice().sort((x,y)=>x-y)[a.length>>1];
for(const [w,h] of [[1,5],[1,8],[2,6],[7,9]]){
 const times=[[],[]],ratios=[];
 for(let r=0;r<9;r++){
  const frames=[];
  for(const n of r%2?[1,0]:[0,1]){
   const sample=capture([previous,current][n],w,h,r%3!==1);
   for(let t=0;t<4;t++)sample(t);
   const start=performance.now();
   for(let t=4;t<36;t++)frames[n]=sample(t);
   times[n].push((performance.now()-start)/32);
  }
  assert.ok(frames[0]?.layers.length>60);
  assert.deepEqual(frames[0],frames[1]);
  if(r>=2)ratios.push(times[1][r]/times[0][r]);
 }
 console.log(JSON.stringify({w,h,actors:124,baselineMs:median(times[0].slice(2)),candidateMs:median(times[1].slice(2)),pairedRatio:median(ratios)}));
}
